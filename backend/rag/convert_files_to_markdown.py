import argparse
import shutil
from pathlib import Path
from typing import Iterator

from docling.backend.docling_parse_v2_backend import DoclingParseV2DocumentBackend
from docling.datamodel.base_models import InputFormat
from docling.datamodel.document import ConversionResult
from docling.datamodel.pipeline_options import PdfPipelineOptions, TableFormerMode
from docling.document_converter import DocumentConverter, PdfFormatOption, WordFormatOption
from docling.pipeline.simple_pipeline import SimplePipeline
from docling.pipeline.standard_pdf_pipeline import StandardPdfPipeline


def convert_documents(input_paths: list[Path]) -> Iterator[ConversionResult]:
    pipeline_options = PdfPipelineOptions(do_table_structure=True)
    pipeline_options.table_structure_options.mode = TableFormerMode.ACCURATE

    doc_converter = DocumentConverter(
        allowed_formats=[
            InputFormat.PDF,
            InputFormat.DOCX,
            InputFormat.PPTX,
            InputFormat.MD,
            # InputFormat.XLSX
        ],
        format_options={
            InputFormat.PDF: PdfFormatOption(
                pipeline_cls=StandardPdfPipeline,
                backend=DoclingParseV2DocumentBackend,
                pipeline_options=pipeline_options,
            ),
            InputFormat.DOCX: WordFormatOption(pipeline_cls=SimplePipeline),
        },
    )

    docs = doc_converter.convert_all(input_paths)
    return docs


def save_converted_documents(conv_results, output_folder_path, output_format):
    output_path = Path(output_folder_path)
    output_path.mkdir(parents=True, exist_ok=True)

    for res in conv_results:
        if output_format == "markdown":
            output_file = output_path / f"{res.input.file.stem}.md"
            with output_file.open("w") as fp:
                fp.write(res.document.export_to_markdown())
        elif output_format == "json":
            output_file = output_path / f"{res.input.file.stem}.json"
            res.document.save_as_json(output_file)

        print(f"Document {res.input.file.name} converted. Saved {output_format} output to: {output_file}")


def copy_text_files(input_paths, output_folder_path):
    output_path = Path(output_folder_path)
    output_path.mkdir(parents=True, exist_ok=True)

    for file_path in input_paths:
        if file_path.suffix.lower() == ".txt":
            shutil.copy(file_path, output_path)
            print(f"Copied text file {file_path.name} to {output_path}")


def main():
    parser = argparse.ArgumentParser(description="Convert documents to markdown or json using Docling.")
    parser.add_argument("input_folder", help="Path to the input folder containing files.")
    parser.add_argument("output_folder", help="Path to the output folder.")
    parser.add_argument(
        "--format", choices=["markdown", "json"], default="markdown", help="Output format: markdown or json."
    )

    args = parser.parse_args()

    input_folder_path = Path(args.input_folder)
    output_folder_path = args.output_folder
    output_format = args.format

    input_paths = list(input_folder_path.glob("*"))

    supported_conversion_extensions = {".pdf", ".docx", ".pptx", ".md"}
    valid_input_paths = []
    text_files = []

    for file_path in input_paths:
        if file_path.suffix.lower() in supported_conversion_extensions:
            valid_input_paths.append(file_path)
        elif file_path.suffix.lower() == ".txt":
            text_files.append(file_path)
        else:
            print(f"Warning: Unsupported file format {file_path.suffix} for file {file_path.name}. Skipping.")

    conv_results = convert_documents(valid_input_paths)
    save_converted_documents(conv_results, output_folder_path, output_format)
    copy_text_files(text_files, output_folder_path)


if __name__ == "__main__":
    main()
