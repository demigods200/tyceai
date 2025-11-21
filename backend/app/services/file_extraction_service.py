import io
import json
import logging
import os
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile

import pandas as pd
from bs4 import BeautifulSoup
from docling.datamodel.base_models import FormatToExtensions, InputFormat
from docling.document_converter import DocumentConverter, WordFormatOption
from fastapi import HTTPException, UploadFile
from langchain.text_splitter import RecursiveCharacterTextSplitter
from xlsx2html import xlsx2html

from app.models.tiptap.node import Document
from app.services.document_parser.parser import DocumentParser
from app.utils.constants import NUM_CHUNK_SENTENCES
from app.utils.files import TyceFile
from app.utils.soup import cleanup_excel_soup

logger = logging.getLogger(__name__)


class FileExtraction:
    def __init__(self, num_chunk_sentences: int = NUM_CHUNK_SENTENCES):
        self.non_convertible_extensions = ["txt", "md", "html"]
        # some pptx files have a bug when they are not recognized as of docling=2.30.0
        # https://github.com/docling-project/docling/issues/802
        self.allowed_formats = [
            InputFormat.DOCX,
            InputFormat.PPTX,
            InputFormat.CSV,
        ]
        self.allowed_extensions = [ext for format in self.allowed_formats for ext in FormatToExtensions[format]]

        format_options_config = {
            InputFormat.DOCX: WordFormatOption(),
        }

        self.doc_converter = DocumentConverter(
            allowed_formats=self.allowed_formats,
            format_options=format_options_config,
        )
        for format in self.allowed_formats:
            self.doc_converter.initialize_pipeline(format)

        self.num_chunk_sentences = num_chunk_sentences
        self.num_chars_per_sentence = 50
        self.chunk_size = self.num_chunk_sentences * self.num_chars_per_sentence
        self.chunk_overlap = self.chunk_size // 4

    async def extract_markdown_from_file(self, file: UploadFile) -> str:
        """
        Extracts Markdown from various file types.

        Args:
            file: The uploaded file object.

        Returns:
            A string containing the extracted text/Markdown string.
        """
        if not file.filename:
            logger.error("File provided to extract_markdown has no filename.")
            return ""

        file_ext = Path(file.filename).suffix.lower()
        await file.seek(0)
        file_content = await file.read()

        document_markdown: str = ""
        try:
            if file_ext in self.non_convertible_extensions:
                document_markdown = file_content.decode("utf-8")

            elif file_ext == f".{TyceFile.Document}":
                try:
                    if file_content:
                        tiptap_json = json.loads(file_content.decode("utf-8"))
                        document = Document.model_validate(tiptap_json)
                        markdown_content_str = document.get_markdown()
                    else:
                        markdown_content_str = ""
                    document_markdown = markdown_content_str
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
                    document_markdown = markdown_content_str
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

        return document_markdown.strip()

    async def extract_html(self, file: UploadFile) -> str:
        """
        Extracts HTML from various file types.

        Args:
            file: The uploaded file object.

        Returns:
            A string containing the extracted HTML content.
        """
        if not file.filename:
            logger.error("File provided to extract_html has no filename.")
            return ""

        file_ext = Path(file.filename).suffix.lower()
        await file.seek(0)
        file_content = await file.read()

        document_html: str = "Couldn't process this document"
        logger.warning(file_ext)
        try:
            if file_ext in self.non_convertible_extensions:
                document_html = file_content.decode("utf-8")

            elif file_ext == f".{TyceFile.Document}":
                try:
                    tiptap_json = json.loads(file_content.decode("utf-8"))
                    document = Document.model_validate(tiptap_json)
                    document_html = document.get_html(with_id=False)
                except (json.JSONDecodeError, UnicodeDecodeError, Exception) as e:
                    logger.error(f"Error converting Tiptap file {file.filename}: {e}", exc_info=True)
                    raise HTTPException(status_code=400, detail="Failed to parse Tyce file content.")

            # Using document parser and tiptap to html conversion to speed up extraction
            elif file_ext == ".docx":
                try:
                    parser = DocumentParser(BytesIO(file_content))
                    document = parser.parse()
                    document_html = document.get_html(with_id=False)
                except (json.JSONDecodeError, UnicodeDecodeError, Exception) as e:
                    logger.error(f"Error converting Tiptap file {file.filename}: {e}", exc_info=True)
                    raise HTTPException(status_code=400, detail="Failed to parse docx file content.")

            elif file_ext in {".xlsx", ".xls"}:
                try:
                    # Try pandas first (more robust, handles edge cases better, but without formatting)
                    excel_file = pd.ExcelFile(io.BytesIO(file_content))
                    html_parts = []

                    for sheet_name in excel_file.sheet_names:
                        df = pd.read_excel(excel_file, sheet_name=sheet_name)
                        if not df.empty:
                            html_parts.append(f"<h2>Sheet: {sheet_name}</h2>")
                            html_parts.append(df.to_html(index=False, na_rep=""))

                    if html_parts:
                        document_html = f"<div>\n{''.join(html_parts)}\n</div>"
                    else:
                        document_html = "<div><p>Empty spreadsheet</p></div>"

                except Exception as pandas_error:
                    # Fallback to xlsx2html if pandas fails
                    logger.warning(
                        f"Pandas conversion failed for {file.filename}, falling back to xlsx2html: {pandas_error}"
                    )
                    try:
                        output = xlsx2html(io.BytesIO(file_content), sheet=-1)
                        _ = output.seek(0)
                        soup = BeautifulSoup(output, features="lxml")
                        cleanup_excel_soup(soup)
                        document_html = str(soup.prettify(formatter=None))
                    except Exception as xlsx2html_error:
                        logger.error(
                            f"Both pandas and xlsx2html failed for {file.filename}: "
                            f"pandas_error={pandas_error}, xlsx2html_error={xlsx2html_error}",
                            exc_info=True,
                        )
                        raise HTTPException(status_code=400, detail="Failed to parse Excel file content.")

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
                    document_html = conv_results.document.export_to_html()
                finally:
                    os.unlink(temp_file_path)

            else:
                logger.warning(f"Unsupported file type for processing: {file.filename} (ext: {file_ext})")

        except HTTPException:
            # Re-raise HTTP exceptions directly
            raise
        except Exception as e:
            # Catch any other unexpected errors
            logger.error(f"Unexpected error extracting HTML from {file.filename}: {e}", exc_info=True)
            raise HTTPException(status_code=500, detail="Internal server error during file extraction")

        return document_html.strip()

    async def split_into_chunks(self, str: str) -> list[str]:
        text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=self.chunk_size, chunk_overlap=self.chunk_overlap, separators=["\n\n", "\n", " ", ""]
        )
        chunks: list[str] = text_splitter.split_text(str)
        return chunks
