import base64
import io
import logging
import tempfile
from io import BytesIO, StringIO
from pathlib import Path
from typing import Tuple

import tiktoken
from fastapi import HTTPException, UploadFile
from pdf2image import convert_from_bytes
from pdf2image.exceptions import PDFInfoNotInstalledError, PDFPageCountError, PDFSyntaxError
from pdfminer.high_level import extract_text_to_fp
from PIL import Image, ImageDraw, ImageFont
from pypdf import PdfReader, PdfWriter

from app.config import settings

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
) -> str:
    """Converts a PIL Image object to a base64 data URI using JPEG, and saves to S3 for inspection if requested."""
    image = Image.open(io.BytesIO(image_bytes))

    image.thumbnail(max_size, Image.Resampling.LANCZOS)  # lanczos for best image quality
    buffered = io.BytesIO()
    if draw_file_path:
        image = draw_file_path_on_image(image, draw_file_path, page_number)

    image.save(buffered, format="JPEG", quality=90)  # 'quality' doesn't affect # of tokens
    img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
    return f"data:image/jpeg;base64,{img_str}"


def convert_pdf_to_images_bytes(
    pdf_content: bytes,
    draw_file_path: str | None = None,
    format: str = "JPEG",
    quality: int = 85,
    max_size: tuple[int, int] = (544, 544),
    **pdf2image_kwargs,
) -> list[bytes]:
    try:
        images_bytes: list[bytes] = []
        with tempfile.TemporaryDirectory() as outdir:
            paths = convert_from_bytes(
                pdf_content,
                output_folder=outdir,
                output_file="page",
                paths_only=True,
                size=max_size,
                poppler_path=settings.poppler_path,
                **pdf2image_kwargs,
            )

            for i, path in enumerate(sorted(paths), 1):
                with Image.open(path) as img:
                    if draw_file_path:
                        img = draw_file_path_on_image(img, draw_file_path, i)
                    with io.BytesIO() as buf:
                        img.save(buf, format=format, quality=quality)
                        images_bytes.append(buf.getvalue())
        return images_bytes
    except (PDFInfoNotInstalledError, PDFPageCountError, PDFSyntaxError) as e:
        raise RuntimeError(f"Error converting PDF to images: {e}")


async def extract_images(file: UploadFile, draw_file_path: str | None = None, **kwargs) -> list[bytes]:
    """
    Extracts images from a PDF file.

    Args:
        file: The uploaded file object.
        draw_file_path: The file path to draw on the image.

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
                file_content,
                draw_file_path=draw_file_path,
                format="JPEG",
                quality=85,
                **kwargs,
            )
        except Exception as e:
            logger.error(
                f"Unexpected error during PDF to image conversion {file.filename}: {e}",
                exc_info=True,
            )
            raise HTTPException(status_code=500, detail="Internal server error during PDF conversion")
    else:
        logger.debug(f"File type {file_ext} does not support image extraction.")

    return image_bytes_list


async def extract_images_from_pdf_bytes(pdf_bytes: bytes, draw_file_path: str | None = None, **kwargs) -> list[bytes]:
    upload_file = UploadFile(filename="temp.pdf", file=BytesIO(pdf_bytes))
    return await extract_images(upload_file, draw_file_path, **kwargs)


async def extract_text_from_pdf(pdf_file: UploadFile, page_numbers: list[int] | None = None) -> str:
    """Extracts text content from PDF bytes using pdfminer."""
    # TODO: optimize this, e.g. whole pdf is read for every page...
    try:
        await pdf_file.seek(0)
        pdf_content = await pdf_file.read()
        output_string = StringIO()
        extract_text_to_fp(
            BytesIO(pdf_content),
            output_string,
            output_type="text",
            page_numbers=page_numbers,
        )
        return output_string.getvalue().strip().replace("\x00", "")
    except Exception as e:
        logger.error(f"pdfminer error during PDF text extraction: {e}", exc_info=True)
        return ""


def compress_pdf_bytes(
    pdf_bytes: bytes,
    filename: str,
    compression_level: int = 6,
    compress_images: bool = True,
    image_quality: int = 80,
    min_size_mb: float = 3.0,
) -> Tuple[bytes, bool, str]:
    """
    Compress PDF bytes if the file is larger than min_size_mb.

    Args:
        pdf_bytes: The PDF content as bytes
        filename: The filename for logging purposes
        compression_level: zlib compression level (0-9, where 9 is highest compression)
        compress_images: Whether to compress images in the PDF, this is the main contributing factor to the file size reduction
        image_quality: JPEG quality for image compression (1-100)
        min_size_mb: Minimum file size in MB to trigger compression

    Returns:
        Tuple of (compressed_bytes_or_original, was_compressed, compression_info)
    """
    original_size = len(pdf_bytes)
    original_size_mb = original_size / (1024 * 1024)

    # Skip compression for files smaller than min_size_mb
    if original_size_mb < min_size_mb:
        return (
            pdf_bytes,
            False,
            f"Skipped compression: {original_size_mb:.1f}MB < {min_size_mb}MB",
        )

    try:
        input_stream = BytesIO(pdf_bytes)
        writer = PdfWriter(clone_from=input_stream)

        for page_idx, page in enumerate(writer.pages):
            page.compress_content_streams(level=compression_level)

            if compress_images:
                for img_idx, img in enumerate(page.images):
                    try:
                        if img.name.endswith((".jpg", ".jpeg", ".png", ".jp2")):
                            img.replace(img.image, quality=image_quality)
                        else:  # some other image formats like `.tiff` don't support `quality` parameter
                            img.replace(img.image)
                    except Exception as img_error:
                        # logger.warning(f"Skipped image {img_idx + 1} on page {page_idx + 1} of {filename}: {str(img_error)}")
                        pass

        writer.compress_identical_objects(remove_identicals=True, remove_orphans=True)

        output_stream = BytesIO()
        writer.write(output_stream)
        compressed_bytes = output_stream.getvalue()

        compressed_size = len(compressed_bytes)
        compressed_size_mb = compressed_size / (1024 * 1024)
        reduction_percent = ((original_size - compressed_size) / original_size) * 100

        compression_info = f"Compressed from {original_size_mb:.1f}MB to {compressed_size_mb:.1f}MB ({reduction_percent:.1f}% reduction)"
        return compressed_bytes, True, compression_info

    except Exception as e:
        logger.error(
            f"Failed to compress PDF {filename} ({original_size_mb:.1f}MB): {e}",
            exc_info=True,
        )
        return pdf_bytes, False, f"Compression failed: {str(e)}"


def all_ancestor_dirs(paths: list[str]) -> list[str]:
    """
    Return a flattened list of all ancestor directories of the given paths.
    """
    ancestors = set()
    for s in paths:
        p = Path(s)
        ancestors.add(str(p))
        for anc in p.parents:
            if anc == anc.parent:
                continue
            ancestors.add(str(anc))
    return [dir + "/" for dir in ancestors]


def get_pdf_page_count(data: bytes) -> int:
    """
    Return number of pages in a PDF using pypdf.
    If parsing fails, return 0.
    """
    try:
        fp = BytesIO(data)
        reader = PdfReader(fp)
        return len(reader.pages)
    except Exception:
        return 0


def is_pdf_likely_too_slow(
    data: bytes,
    *,
    target_seconds: float = 20.0,
    hard_page_limit: int = 100,
    hard_mb_limit: float = 20,
) -> bool:
    """
    Very basic heuristic: decide if a PDF is likely to take 'too long'
    based on file size + page count.

    Returns:
        True  -> likely too slow / should not be attached to context
        False -> probably fine
    """

    size_bytes = len(data)
    size_mb = size_bytes / (1024 * 1024)

    page_count = get_pdf_page_count(data)

    # Hard caps: anything absurdly large is automatically "slow".
    if size_mb > hard_mb_limit:
        return True
    if page_count is not None and page_count > hard_page_limit:
        return True

    # Estimated costs based on a bunch of values.
    # TODO: Need real data to run simple SVM/regression to find more optimal values
    base_overhead = 5.0  # fixed cost
    per_page_cost = 0.05  # cost per page
    per_mb_cost = 1  # cost per MB

    if page_count is None:
        estimated_seconds = base_overhead + per_mb_cost * size_mb * 2
    else:
        estimated_seconds = base_overhead + per_page_cost * page_count + per_mb_cost * size_mb
    return estimated_seconds > target_seconds


def is_tc_likely_too_slow(
    content: str,
    token_limit: int = 40000,
) -> bool:
    encoding = tiktoken.get_encoding("cl100k_base")
    return len(encoding.encode(content)) > token_limit
