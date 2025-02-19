import sys
from pathlib import Path

# Add the backend directory to Python path
sys.path.append(str(Path(__file__).parent.parent))

import asyncio

from db.session import get_db_session
from models.knowledge_base_document import SearchKnowledgeBaseRequest
from services.knowledge_base_service import KnowledgeBaseService


async def test_search():
    knowledge_base_service = KnowledgeBaseService()

    # Test documents with distinct content
    test_documents = {
        "test-ClientA-ProjectX.txt": "OpenAI is a leading AI research company known for developing ChatGPT.",
        "test-ClientB-ProjectY.txt": "Python is a popular programming language used in data science and web development.",
        "test-ClientC-ProjectZ.txt": "PostgreSQL is an open-source relational database with powerful features.",
        "test-ClientD-ProjectW.txt": "Vector search enables semantic similarity matching in document retrieval.",
        "test-ClientE-ProjectV.txt": "Machine learning algorithms can learn patterns from training data.",
    }

    async with get_db_session() as session:
        # Insert test documents
        print("Inserting test documents...")
        for path, content in test_documents.items():
            doc = await knowledge_base_service.ingest_document(session=session, content=content, s3_key=path)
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
