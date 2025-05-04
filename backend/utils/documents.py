import base64
import io
import logging
from io import BytesIO, StringIO
from pathlib import Path

from fastapi import HTTPException, UploadFile
from pdf2image import convert_from_bytes
from pdf2image.exceptions import PDFInfoNotInstalledError, PDFPageCountError, PDFSyntaxError
from pdfminer.high_level import extract_text_to_fp
from PIL import Image

logger = logging.getLogger(__name__)


def image_bytes_to_base64_uri(image_bytes: bytes, max_size: tuple[int, int] = (544, 544)) -> str:
    """Converts a PIL Image object to a base64 data URI using JPEG.
    (544, 544) was the minimum dimension that gpt-4.1-mini could handle tables well.
    Latency per image for 544x544 image with gpt-4.1-mini was 250ms."""
    image = Image.open(io.BytesIO(image_bytes))
    buffered = io.BytesIO()
    image.thumbnail(max_size, Image.Resampling.LANCZOS)  # lanczos for best image quality
    image.save(buffered, format="JPEG", quality=90)  # 'quality' doesn't affect # of tokens
    img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
    return f"data:image/jpeg;base64,{img_str}"


def convert_pdf_to_images_bytes(
    pdf_content: bytes, format: str = "JPEG", quality: int = 85, max_size: tuple[int, int] = (544, 544)
) -> list[bytes]:
    """Converts PDF content (bytes) into a list of image bytes."""
    images_bytes: list[bytes] = []
    try:
        images = convert_from_bytes(pdf_content)
        logger.info(f"Successfully converted PDF to {len(images)} images.")

        for img in images:
            buffered = io.BytesIO()
            img.thumbnail(max_size, Image.Resampling.LANCZOS)
            img.save(buffered, format=format, quality=quality)
            images_bytes.append(buffered.getvalue())

        return images_bytes

    except (PDFInfoNotInstalledError, PDFPageCountError, PDFSyntaxError) as e:
        logger.error(f"pdf2image error during PDF conversion: {e}", exc_info=True)
        raise ValueError(f"Failed to convert PDF to images: {e}")
    except Exception as e:
        logger.error(f"An unexpected error occurred during PDF conversion: {e}", exc_info=True)
        raise


async def extract_images(file: UploadFile) -> list[bytes]:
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
            image_bytes_list = convert_pdf_to_images_bytes(file_content, format="JPEG", quality=85)
        except Exception as e:
            logger.error(f"Unexpected error during PDF to image conversion {file.filename}: {e}", exc_info=True)
            raise HTTPException(status_code=500, detail="Internal server error during PDF conversion")
    else:
        logger.debug(f"File type {file_ext} does not support image extraction.")

    return image_bytes_list


async def extract_images_from_pdf_bytes(pdf_bytes: bytes) -> list[bytes]:
    upload_file = UploadFile(filename="temp.pdf", file=BytesIO(pdf_bytes))
    return await extract_images(upload_file)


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
