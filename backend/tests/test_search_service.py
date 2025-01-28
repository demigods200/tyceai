import sys
from pathlib import Path

# Add the backend directory to Python path
sys.path.append(str(Path(__file__).parent.parent))

import asyncio

from db.session import get_db_session
from models.knowledge_base import SearchKnowledgeBaseRequest
from services.knowledge_base_service import KnowledgeBaseService


async def test_search():
    knowledge_base_service = KnowledgeBaseService()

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
            doc = await knowledge_base_service.ingest_document(session=session, content=content)
            print(f"Inserted document: {content[:50]}...")

        # Test different search queries
        test_queries = ["Tell me about ChatGPT and AI", "database features", "machine learning and data science"]

        print("\nTesting search functionality...")
        for query in test_queries:
            print(f"\nSearching for: '{query}'")
            request = SearchKnowledgeBaseRequest(query_text=query, n_documents=3)

            response = await knowledge_base_service.search_documents(session, request)

            print("\nResults:")
            for doc in response.documents:
                print(f"\n{doc['id']}. Score: {doc['score']:.4f}")


if __name__ == "__main__":
    asyncio.run(test_search())
