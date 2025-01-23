import sys
from pathlib import Path

# Add the backend directory to Python path
sys.path.append(str(Path(__file__).parent.parent))

import asyncio

from db.session import get_db_session
from models.chat import SearchKnowledgeBaseRequest
from services.search_service import SearchService


async def test_search():
    search_service = SearchService()

    # Test documents with distinct content
    test_documents = [
        "OpenAI is a leading AI research company known for developing ChatGPT.",
        "Python is a popular programming language used in data science and web development.",
        "PostgreSQL is an open-source relational database with powerful features.",
        "Vector search enables semantic similarity matching in document retrieval.",
        "Machine learning algorithms can learn patterns from training data.",
    ]

    async with get_db_session() as session:
        # Insert test documents
        print("Inserting test documents...")
        for content in test_documents:
            doc = await search_service.ingest_document(session=session, content=content)
            print(f"Inserted document: {content[:50]}...")

        # Test different search queries
        test_queries = ["Tell me about ChatGPT and AI", "database features", "machine learning and data science"]

        print("\nTesting search functionality...")
        for query in test_queries:
            print(f"\nSearching for: '{query}'")
            request = SearchKnowledgeBaseRequest(query_text=query, n_documents=3)

            response = await search_service.search_documents(session, request)

            print("\nResults:")
            for idx, doc in enumerate(response.documents, 1):
                print(f"\n{idx}. Score: {doc['score']:.4f}")
                print(f"Content: {doc['content']}")


if __name__ == "__main__":
    asyncio.run(test_search())
