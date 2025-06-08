import json
import logging
import os
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile

from docling.datamodel.base_models import FormatToExtensions, InputFormat
from docling.document_converter import DocumentConverter, WordFormatOption
from docling.pipeline.simple_pipeline import SimplePipeline
from fastapi import HTTPException, UploadFile

from models.tiptap.node import Document
from services.document_parser.parser import DocumentParser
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
                    if file_content:
                        tiptap_json = json.loads(file_content.decode("utf-8"))
                        document = Document.model_validate(tiptap_json)
                        markdown_content_str = document.get_markdown()
                    else:
                        markdown_content_str = ""
                    extracted_markdown_list.append(markdown_content_str)
                except (json.JSONDecodeError, UnicodeDecodeError, Exception) as e:
                    logger.error(f"Error converting Tiptap file {file.filename}: {e}", exc_info=True)
                    raise HTTPException(status_code=400, detail="Failed to parse Tiptap file content.")

            # Using document parser and tiptap to html conversion to speed up extraction
            elif file_ext == ".docx":
                try:
                    parser = DocumentParser(BytesIO(file_content))
                    document = parser.parse()
                    markdown_str = document.get_markdown()
                    extracted_markdown_list.append(markdown_str)
                except (json.JSONDecodeError, UnicodeDecodeError, Exception) as e:
                    logger.error(f"Error converting Tiptap file {file.filename}: {e}", exc_info=True)
                    raise HTTPException(status_code=400, detail="Failed to parse docx file content.")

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

    async def extract_html(self, file: UploadFile) -> list[str]:
        """
        Extracts HTML from various file types.

        Args:
            file: The uploaded file object.

        Returns:
            A list containing the extracted text/HTML string(s).
            Usually a list with a single element, but future-proofed.
        """
        if not file.filename:
            logger.error("File provided to extract_markdown has no filename.")
            return []

        file_ext = Path(file.filename).suffix.lower()
        await file.seek(0)
        file_content = await file.read()

        extracted_html_list: list[str] = []
        try:
            if file_ext in self.non_convertible_extensions:
                extracted_html_list.append(file_content.decode("utf-8"))

            elif file_ext == f".{TyceFile.Document}" or file_ext == f".{TyceFile.DocumentTemplate}":
                try:
                    tiptap_json = json.loads(file_content.decode("utf-8"))
                    document = Document.model_validate(tiptap_json)
                    html_content_str = document.get_html()
                    extracted_html_list.append(html_content_str)
                except (json.JSONDecodeError, UnicodeDecodeError, Exception) as e:
                    logger.error(f"Error converting Tiptap file {file.filename}: {e}", exc_info=True)
                    raise HTTPException(status_code=400, detail="Failed to parse Tiptap file content.")

            # Using document parser and tiptap to html conversion to speed up extraction
            elif file_ext == ".docx":
                try:
                    parser = DocumentParser(BytesIO(file_content))
                    document = parser.parse()
                    html_content_str = document.get_html()
                    extracted_html_list.append(html_content_str)
                except (json.JSONDecodeError, UnicodeDecodeError, Exception) as e:
                    logger.error(f"Error converting Tiptap file {file.filename}: {e}", exc_info=True)
                    raise HTTPException(status_code=400, detail="Failed to parse docx file content.")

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
                    html_content_str = conv_results.document.export_to_html()
                    extracted_html_list.append(html_content_str)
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

        return extracted_html_list
