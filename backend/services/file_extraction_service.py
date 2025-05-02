import io
import json
import logging
import os
from io import BytesIO, StringIO
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import List

from docling.datamodel.base_models import FormatToExtensions, InputFormat
from docling.document_converter import DocumentConverter, WordFormatOption
from docling.pipeline.simple_pipeline import SimplePipeline
from fastapi import HTTPException, UploadFile
from pdf2image import convert_from_bytes
from pdf2image.exceptions import PDFInfoNotInstalledError, PDFPageCountError, PDFSyntaxError
from pdfminer.high_level import extract_text_to_fp
from PIL import Image

from models.tiptap.node import Document
from services.document_parser import DocumentParser
from utils.files import TyceFile

logger = logging.getLogger(__name__)


class FileExtraction:
    def __init__(self):
        self.non_convertible_extensions = ["txt", "md", "html"]
        # some pptx files have a bug when they are not recognized as of docling=2.30.0
        # https://github.com/docling-project/docling/issues/802
        self.allowed_formats = [
            InputFormat.DOCX,
            InputFormat.XLSX,
            InputFormat.PPTX,
        ]
        self.allowed_extensions = [ext for format in self.allowed_formats for ext in FormatToExtensions[format]]

        format_options_config = {
            InputFormat.DOCX: WordFormatOption(pipeline_cls=SimplePipeline),
        }

        self.doc_converter = DocumentConverter(
            allowed_formats=self.allowed_formats,
            format_options=format_options_config,
        )
        for format in self.allowed_formats:
            logger.info(f"Initializing pipeline for format: {format}")
            self.doc_converter.initialize_pipeline(format)

    def _convert_pdf_to_images_bytes(
        self, pdf_content: bytes, format: str = "JPEG", quality: int = 85, max_size: tuple[int, int] = (544, 544)
    ) -> List[bytes]:
        """Converts PDF content (bytes) into a list of image bytes."""
        images_bytes: List[bytes] = []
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

    async def extract_text_from_pdf(self, pdf_file: UploadFile) -> str:
        """Extracts text content from PDF bytes using pdfminer."""
        try:
            pdf_content = await pdf_file.read()
            output_string = StringIO()
            extract_text_to_fp(BytesIO(pdf_content), output_string)
            return output_string.getvalue().strip()
        except Exception as e:
            logger.error(f"pdfminer error during PDF text extraction: {e}", exc_info=True)
            return ""

    async def extract_images(self, file: UploadFile) -> list[bytes]:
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
                image_bytes_list = self._convert_pdf_to_images_bytes(file_content, format="JPEG", quality=85)
            except Exception as e:
                logger.error(f"Unexpected error during PDF to image conversion {file.filename}: {e}", exc_info=True)
                raise HTTPException(status_code=500, detail="Internal server error during PDF conversion")
        else:
            logger.debug(f"File type {file_ext} does not support image extraction.")

        return image_bytes_list

    async def extract_markdown(self, file: UploadFile) -> list[str]:
        """
        Extracts Markdown from various file types.

        Args:
            file: The uploaded file object.

        Returns:
            A list containing the extracted text/Markdown string(s).
            Usually a list with a single element, but future-proofed.
        """
        if not file.filename:
            logger.error("File provided to extract_markdown has no filename.")
            return []

        file_ext = Path(file.filename).suffix.lower()
        await file.seek(0)
        file_content = await file.read()

        extracted_markdown_list: list[str] = []
        try:
            if file_ext in self.non_convertible_extensions:
                extracted_markdown_list.append(file_content.decode("utf-8"))

            elif file_ext == f".{TyceFile.Document}" or file_ext == f".{TyceFile.DocumentTemplate}":
                try:
                    tiptap_json = json.loads(file_content.decode("utf-8"))
                    document = Document.model_validate(tiptap_json)
                    markdown_content_str = document.get_markdown()
                    extracted_markdown_list.append(markdown_content_str)
                except (json.JSONDecodeError, UnicodeDecodeError, Exception) as e:
                    logger.error(f"Error converting Tiptap file {file.filename}: {e}", exc_info=True)
                    raise HTTPException(status_code=400, detail="Failed to parse Tiptap file content.")

            elif file_ext.lstrip(".") in self.allowed_extensions:
                # Use a temporary file as Docling works with paths
                with NamedTemporaryFile(suffix=file_ext, delete=False) as temp_file:
                    temp_file.write(file_content)
                    temp_file_path = temp_file.name

                try:
                    conv_results = self.doc_converter.convert(Path(temp_file_path))
                    if not conv_results:
                        logger.error(f"Docling conversion returned empty result for {file.filename}")
                        raise HTTPException(status_code=500, detail="Document conversion failed (empty result)")
                    markdown_content_str = conv_results.document.export_to_markdown()
                    extracted_markdown_list.append(markdown_content_str)
                finally:
                    os.unlink(temp_file_path)

            else:
                logger.warning(f"Unsupported file type for processing: {file.filename} (ext: {file_ext})")

        except HTTPException:
            # Re-raise HTTP exceptions directly
            raise
        except Exception as e:
            # Catch any other unexpected errors
            logger.error(f"Unexpected error extracting markdown from {file.filename}: {e}", exc_info=True)
            raise HTTPException(status_code=500, detail="Internal server error during file extraction")

        return extracted_markdown_list
