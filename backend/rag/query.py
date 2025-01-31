import argparse
import pickle

import numpy as np
from litellm import embedding
from sklearn.neighbors import NearestNeighbors


def generate_embedding(text):
    response = embedding(model="text-embedding-3-large", input=[text])
    return np.array(response["data"][0]["embedding"])


def load_vector_store(file_path):
    with open(file_path, "rb") as f:
        return pickle.load(f)


def query_vector_store(query_text, vector_store, n_neighbors):
    query_embedding = generate_embedding(query_text)

    all_embeddings = []
    document_ids = []
    chunk_indices = []

    for doc_id, data in vector_store.items():
        for idx, chunk in enumerate(data["chunks"]):
            all_embeddings.append(chunk)
            document_ids.append(doc_id)
            chunk_indices.append(idx)

    all_embeddings = np.array(all_embeddings)

    nn = NearestNeighbors(n_neighbors=n_neighbors, algorithm="brute", metric="cosine")
    nn.fit(all_embeddings)

    distances, indices = nn.kneighbors([query_embedding])

    # Retrieve the document IDs and chunks for the nearest neighbors
    results = []
    for i, idx in enumerate(indices[0]):
        doc_id = document_ids[idx]
        chunk = vector_store[doc_id]["chunks"][chunk_indices[idx]]
        results.append(
            {
                "document_id": doc_id,
                "chunk": chunk.tolist(),
                "metadata": vector_store[doc_id]["metadata"],
                "cosine_similarity": 1 - float(distances[0][i]),
            }
        )

    return results


def main():
    parser = argparse.ArgumentParser(description="Query the vector store for nearest neighbor chunks.")
    parser.add_argument("query_text", type=str, help="The query text to search for.")
    parser.add_argument(
        "--vector-store-path", type=str, help="Path to the vector store pickle file.", default="vector_store.pkl"
    )
    parser.add_argument("--n-neighbors", type=int, help="Number of nearest neighbor chunks to fetch.", default=3)

    args = parser.parse_args()

    vector_store = load_vector_store(args.vector_store_path)
    results = query_vector_store(args.query_text, vector_store, args.n_neighbors)

    for result in results:
        print(f"Document ID: {result['document_id']}")
        print(f"Metadata: {result['metadata']}")
        print(f"Distance: {result['distance']}")
        print(f"Chunk dimension: {len(result['chunk'])}\n")


if __name__ == "__main__":
    main()
