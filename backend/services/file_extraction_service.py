import json
import logging
import os
from io import BytesIO, IOBase
from pathlib import Path
from tempfile import NamedTemporaryFile

from docling.backend.docling_parse_v2_backend import DoclingParseV2DocumentBackend
from docling.datamodel.base_models import FormatToExtensions, InputFormat
from docling.datamodel.pipeline_options import PdfPipelineOptions, TableFormerMode
from docling.document_converter import DocumentConverter, PdfFormatOption, WordFormatOption
from docling.pipeline.simple_pipeline import SimplePipeline
from docling.pipeline.standard_pdf_pipeline import StandardPdfPipeline
from fastapi import HTTPException, UploadFile

from config import settings
from models.tiptap.node import Document
from services.document_parser import DocumentParser
from utils.files import TyceFile

logger = logging.getLogger(__name__)


class FileExtraction:
    def __init__(self):
        local_artifacts_dir = Path(settings.LOCAL_MODEL_ARTIFACTS_PATH)
        artifacts_downloaded = local_artifacts_dir.is_dir() and any(
            item.is_dir() for item in local_artifacts_dir.iterdir()
        )

        if artifacts_downloaded:
            effective_artifacts_path = str(local_artifacts_dir.parent)
            logger.info(f"Using locally downloaded artifacts from: {effective_artifacts_path}")
        else:
            effective_artifacts_path = None
            logger.warning(
                f"Local artifacts not found or incomplete in {local_artifacts_dir}. "
                f"Docling will attempt to download them."
            )

        # assume we are only accepting "digitally-born" documents and no scanned pdfs, therefore no OCR
        do_ocr = False
        pipeline_options = PdfPipelineOptions(
            do_table_structure=True, do_ocr=do_ocr, artifacts_path=effective_artifacts_path
        )
        pipeline_options.table_structure_options.mode = TableFormerMode.FAST  # TableFormerMode.ACCURATE

        self.non_convertible_extensions = ["txt", "md", "html"]
        # some pptx files have a bug when they are not recognized as of docling=2.30.0
        # https://github.com/docling-project/docling/issues/802
        self.allowed_formats = [
            InputFormat.PDF,
            InputFormat.DOCX,
            InputFormat.XLSX,
            InputFormat.PPTX,
        ]
        self.allowed_extensions = [ext for format in self.allowed_formats for ext in FormatToExtensions[format]]

        format_options_config = {
            InputFormat.PDF: PdfFormatOption(
                pipeline_cls=StandardPdfPipeline,
                backend=DoclingParseV2DocumentBackend,
                pipeline_options=pipeline_options,
            ),
            InputFormat.DOCX: WordFormatOption(pipeline_cls=SimplePipeline),
        }

        self.doc_converter = DocumentConverter(
            allowed_formats=self.allowed_formats,
            format_options=format_options_config,
        )
        for format in self.allowed_formats:
            logger.info(f"Initializing pipeline for format: {format}")
            self.doc_converter.initialize_pipeline(format)

    async def convert_file_to_markdown(self, file: UploadFile) -> str:
        """Convert uploaded file to markdown content to be consumed by LLM as input later."""
        file_ext = file.filename.lower().split(".")[-1]

        if file_ext in self.non_convertible_extensions:
            content = await file.read()
            return content.decode("utf-8")

        if file_ext == TyceFile.Document or file_ext == TyceFile.DocumentTemplate:
            tiptap_json = json.load(file.file)
            document = Document.model_validate(tiptap_json)
            return document.get_markdown()

        if file_ext not in self.allowed_extensions:
            raise HTTPException(status_code=400, detail=f"Unsupported file format: {file_ext}")

        with NamedTemporaryFile(suffix=f".{file_ext}", delete=False) as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_file.flush()

            try:
                conv_results = self.doc_converter.convert(Path(temp_file.name))
                if not conv_results:
                    raise HTTPException(status_code=500, detail="Failed to convert document")
                markdown_content = conv_results.document.export_to_markdown()
                return markdown_content
            except Exception as e:
                logger.error(f"Docling conversion failed for {temp_file.name}: {e}", exc_info=True)
                raise  # Re-raise the original exception after logging
            finally:
                os.unlink(temp_file.name)
