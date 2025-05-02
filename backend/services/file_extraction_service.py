import io
import json
import logging
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import List

from docling.datamodel.base_models import FormatToExtensions, InputFormat
from docling.document_converter import DocumentConverter, WordFormatOption
from docling.pipeline.simple_pipeline import SimplePipeline
from fastapi import HTTPException, UploadFile
from pdf2image import convert_from_bytes
from pdf2image.exceptions import PDFInfoNotInstalledError, PDFPageCountError, PDFSyntaxError
from PIL import Image

from models.tiptap.node import Document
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
        self, pdf_content: bytes, format: str = "JPEG", quality: int = 85, max_size: tuple[int, int] = (480, 480)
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

    async def extract_file_content(self, file: UploadFile) -> tuple[list[bytes | str], str]:
        """
        Processes an uploaded file based on its type and returns the processed content.

        Args:
            file: The uploaded file object.

        Returns:
            A tuple of:
            (processed_content: list[bytes | str], suggested_file_extension: str)
            Examples:
            - PDF: ([b'...img1_bytes...', b'...img2_bytes...'], '.jpg')
            - DOCX: (['markdown_content_str', ...], '.md')
            - TXT: (['markdown_content_str', ...], '.md')
        """
        if not file.filename:
            logger.error("File provided to process_uploaded_file has no filename.")
            return []

        file_ext = Path(file.filename).suffix.lower()
        processed_content_list: list[bytes | str] = []
        processed_extension: str | None = None
        await file.seek(0)
        file_content = await file.read()
        await file.seek(0)

        try:
            if file_ext == ".pdf":
                logger.info(f"Converting PDF to images: {file.filename}")
                processed_extension = ".jpg"
                image_bytes_list = self._convert_pdf_to_images_bytes(file_content, format="JPEG", quality=85)
                processed_content_list.extend(image_bytes_list)
                logger.info(f"Extracted {len(processed_content_list)} images from PDF {file.filename}")

            elif file_ext in self.non_convertible_extensions:
                logger.info(f"Passing through text-based file content: {file.filename}")
                processed_extension = ".md"
                processed_content_list.append(file_content)

            elif file_ext == f".{TyceFile.Document}" or file_ext == f".{TyceFile.DocumentTemplate}":
                logger.info(f"Converting Tiptap file to Markdown: {file.filename}")
                processed_extension = ".md"
                tiptap_json = json.loads(file_content.decode("utf-8"))
                document = Document.model_validate(tiptap_json)
                markdown_content_str = document.get_markdown()
                processed_content_list.append(markdown_content_str)

            elif file_ext.lstrip(".") in self.allowed_extensions:
                logger.info(f"Converting file with Docling to Markdown: {file.filename}")
                processed_extension = ".md"
                with NamedTemporaryFile(suffix=file_ext, delete=False) as temp_file:
                    temp_file.write(file_content)
                    temp_file_path = temp_file.name

                try:
                    conv_results = self.doc_converter.convert(Path(temp_file_path))
                    if not conv_results:
                        logger.error(f"Docling conversion returned empty result for {file.filename}")
                        raise HTTPException(status_code=500, detail="Document conversion failed (empty result)")
                    markdown_content_str = conv_results.document.export_to_markdown()
                    processed_content_list.append(markdown_content_str)
                finally:
                    os.unlink(temp_file_path)

            else:
                logger.warning(f"Unsupported file type for processing: {file.filename} (ext: {file_ext})")

        except ValueError as e:
            logger.error(f"Conversion error processing {file.filename}: {e}", exc_info=True)
            raise HTTPException(status_code=400, detail=f"Failed to process file: {e}")
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Unexpected error processing {file.filename}: {e}", exc_info=True)
            raise HTTPException(status_code=500, detail="Internal server error during file processing")

        return processed_content_list, processed_extension
