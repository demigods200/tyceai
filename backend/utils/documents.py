import base64
import io
import logging
import uuid
from io import BytesIO, StringIO
from pathlib import Path

from fastapi import HTTPException, UploadFile
from pdf2image import convert_from_bytes
from pdf2image.exceptions import PDFInfoNotInstalledError, PDFPageCountError, PDFSyntaxError
from pdfminer.high_level import extract_text_to_fp
from PIL import Image, ImageDraw, ImageFont

logger = logging.getLogger(__name__)


def draw_file_path_on_image(image: Image.Image, file_path: str, page_number: int) -> Image.Image:
    """Draw an overlay of the file path and page number on the image because LLM needs to understand 1) which document image is from, 2) which page of the document"""
    draw = ImageDraw.Draw(image)
    font_size = 10
    try:
        font = ImageFont.truetype("DejaVuSans-Bold.ttf", font_size)
    except Exception:
        font = ImageFont.load_default()
    file_text = f"filepath: {file_path}"
    page_text = f"page : {page_number}"

    # Get text sizes
    file_bbox = draw.textbbox((0, 0), file_text, font=font)
    file_text_width = file_bbox[2] - file_bbox[0]
    file_text_height = file_bbox[3] - file_bbox[1]

    page_bbox = draw.textbbox((0, 0), page_text, font=font)
    page_text_width = page_bbox[2] - page_bbox[0]
    page_text_height = page_bbox[3] - page_bbox[1]

    text_width = max(file_text_width, page_text_width)
    total_text_height = file_text_height + page_text_height

    img_width, img_height = image.size
    rect_height = total_text_height + 15  # 5px padding top, 5px between lines, 5px bottom
    rect_y0 = img_height - rect_height

    rect_width = min(text_width + 10, img_width)
    draw.rectangle([(0, rect_y0), (rect_width, img_height)], fill="black")

    text_x = 5
    file_text_y = rect_y0 + 5
    page_text_y = file_text_y + file_text_height + 5

    draw.text((text_x, file_text_y), file_text, font=font, fill="white")
    draw.text((text_x, page_text_y), page_text, font=font, fill="white")
    return image


def image_bytes_to_base64_uri(
    image_bytes: bytes,
    draw_file_path: str | None = None,
    page_number: int | None = None,
    max_size: tuple[int, int] = (544, 544),
    user_id: str | None = None,
    s3_client=None,
    s3_bucket: str | None = None,
) -> str:
    """Converts a PIL Image object to a base64 data URI using JPEG, and saves to S3 for inspection if requested."""
    image = Image.open(io.BytesIO(image_bytes))

    image.thumbnail(max_size, Image.Resampling.LANCZOS)  # lanczos for best image quality
    buffered = io.BytesIO()
    if draw_file_path:
        image = draw_file_path_on_image(image, draw_file_path, page_number)

    image.save(buffered, format="JPEG", quality=90)  # 'quality' doesn't affect # of tokens

    # Save to S3 for inspection if user_id and s3_client are provided
    if user_id and s3_client and s3_bucket:
        temp_key = f"{user_id}/temp_overlay_inspect/{uuid.uuid4()}.jpg"
        try:
            s3_client.put_object(Bucket=s3_bucket, Key=temp_key, Body=buffered.getvalue(), ContentType="image/jpeg")
            logger.info(f"Saved overlay-inspected image to s3://{s3_bucket}/{temp_key}")
        except Exception as e:
            logger.error(f"Failed to save overlay-inspected image to S3: {e}")

    img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
    return f"data:image/jpeg;base64,{img_str}"


def convert_pdf_to_images_bytes(
    pdf_content: bytes,
    draw_file_path: str | None = None,
    format: str = "JPEG",
    quality: int = 85,
    max_size: tuple[int, int] = (544, 544),
) -> list[bytes]:
    """Converts PDF content (bytes) into a list of image bytes."""
    images_bytes: list[bytes] = []
    try:
        images = convert_from_bytes(pdf_content)
        logger.info(f"Successfully converted PDF to {len(images)} images.")

        for idx, img in enumerate(images):
            img.thumbnail(max_size, Image.Resampling.LANCZOS)

            if draw_file_path:
                img = draw_file_path_on_image(img, draw_file_path, idx + 1)

            buffered = io.BytesIO()
            img.save(buffered, format=format, quality=quality)
            images_bytes.append(buffered.getvalue())

        return images_bytes

    except (PDFInfoNotInstalledError, PDFPageCountError, PDFSyntaxError) as e:
        logger.error(f"pdf2image error during PDF conversion: {e}", exc_info=True)
        raise ValueError(f"Failed to convert PDF to images: {e}")
    except Exception as e:
        logger.error(f"An unexpected error occurred during PDF conversion: {e}", exc_info=True)
        raise


async def extract_images(file: UploadFile, draw_file_path: str | None = None) -> list[bytes]:
    """
    Extracts images from a PDF file.

    Args:
        file: The uploaded file object.

    Returns:
        A list of image bytes (e.g., JPEGs from PDF pages).
    """
    if not file.filename:
        logger.error("File provided to extract_images has no filename.")
        return []

    file_ext = Path(file.filename).suffix.lower()
    await file.seek(0)
    file_content = await file.read()
    await file.seek(0)

    image_bytes_list: list[bytes] = []

    if file_ext == ".pdf":
        logger.info(f"Converting PDF to images for image extraction: {file.filename}")
        try:
            image_bytes_list = convert_pdf_to_images_bytes(
                file_content, draw_file_path=draw_file_path, format="JPEG", quality=85
            )
        except Exception as e:
            logger.error(f"Unexpected error during PDF to image conversion {file.filename}: {e}", exc_info=True)
            raise HTTPException(status_code=500, detail="Internal server error during PDF conversion")
    else:
        logger.debug(f"File type {file_ext} does not support image extraction.")

    return image_bytes_list


async def extract_images_from_pdf_bytes(pdf_bytes: bytes, draw_file_path: str | None = None) -> list[bytes]:
    upload_file = UploadFile(filename="temp.pdf", file=BytesIO(pdf_bytes))
    return await extract_images(upload_file, draw_file_path)


async def extract_text_from_pdf(pdf_file: UploadFile) -> str:
    """Extracts text content from PDF bytes using pdfminer."""
    try:
        pdf_content = await pdf_file.read()
        output_string = StringIO()
        extract_text_to_fp(BytesIO(pdf_content), output_string)
        return output_string.getvalue().strip()
    except Exception as e:
        logger.error(f"pdfminer error during PDF text extraction: {e}", exc_info=True)
        return ""
