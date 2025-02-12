import argparse
import os
import pickle
import pprint as pp
import re

import numpy as np
from litellm import embedding


def generate_embedding(text):
    response = embedding(model="text-embedding-3-large", input=[text])
    return np.array(response["data"][0]["embedding"])


def create_vector_store(folder_path: str) -> dict:
    vector_store = {}

    for filename in os.listdir(folder_path):
        print(f"Processing file {filename}")
        if filename.endswith(".md"):
            # Extract document ID from the filename
            match = re.match(r"(.+?)_chunk_\d+\.md", filename)
            if match:
                document_id = match.group(1)
                file_path = os.path.join(folder_path, filename)

                with open(file_path, "r", encoding="utf-8") as file:
                    content = file.read()

                embedding = generate_embedding(content)

                # Initialize document entry if it doesn't exist
                if document_id not in vector_store:
                    vector_store[document_id] = {"metadata": {"filename": document_id}, "chunks": []}

                vector_store[document_id]["chunks"].append(embedding)
        else:
            print(f"WARNING: Skipping file {filename} as it is not a markdown file!")

    chunks = [chunk for value in vector_store.values() for chunk in value["chunks"]]
    num_chunks = len(chunks)
    print("Generated vector store with {} documents and {} chunks".format(len(vector_store), num_chunks))

    pp.pprint(vector_store)
    return vector_store


def main():
    parser = argparse.ArgumentParser(description="Process a folder of markdown files and generate a vector store.")
    parser.add_argument("folder_path", type=str, help="Path to the folder containing markdown files.")
    parser.add_argument("output_file", type=str, help="Path to the output pickle file for the vector store.")

    args = parser.parse_args()

    vector_store = create_vector_store(args.folder_path)

    with open(args.output_file, "wb") as f:
        pickle.dump(vector_store, f)

    print(f"Vector store saved to {args.output_file}")


if __name__ == "__main__":
    main()
