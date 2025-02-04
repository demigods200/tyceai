import argparse
import os

from langchain_text_splitters import RecursiveCharacterTextSplitter


def split_markdown_files(input_folder, output_folder, chunk_size, chunk_overlap):
    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        length_function=len,
        is_separator_regex=False,
    )

    for filename in os.listdir(input_folder):
        if filename.endswith(".md"):
            file_path = os.path.join(input_folder, filename)
            with open(file_path, "r", encoding="utf-8") as file:
                content = file.read()

            # Split the content into chunks
            chunks = text_splitter.split_text(content)

            # Write each chunk to a separate file in the output folder
            for i, chunk in enumerate(chunks):
                output_file_path = os.path.join(output_folder, f"{filename}_chunk_{i}.md")
                with open(output_file_path, "w", encoding="utf-8") as output_file:
                    output_file.write(chunk)


def main():
    parser = argparse.ArgumentParser(description="Split markdown files into chunks.")
    parser.add_argument("input_folder", type=str, help="The folder containing markdown files to split.")
    parser.add_argument("output_folder", type=str, help="The folder where the split files will be saved.")
    parser.add_argument("--chunk-size", type=int, default=1500, help="The size of each chunk.")
    parser.add_argument("--chunk-overlap", type=int, default=500, help="The overlap size between chunks.")

    args = parser.parse_args()

    os.makedirs(args.output_folder, exist_ok=True)
    split_markdown_files(args.input_folder, args.output_folder, args.chunk_size, args.chunk_overlap)


if __name__ == "__main__":
    main()
