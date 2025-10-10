import asyncio
from io import BytesIO

from sqlalchemy import select

from app.db.models import KnowledgeBaseDocumentNew
from app.db.session import get_db_session
from app.services.document_parser.parser import DocumentParser
from app.utils.s3 import bucket


async def main():
    async with get_db_session() as session:
        stmt = select(KnowledgeBaseDocumentNew).where(KnowledgeBaseDocumentNew.original_file_key is not None)
        docs = await session.scalars(stmt)
        for doc in docs:
            if doc.original_file_key is None or doc.s3_key is None:
                continue
            time_diff = doc.created_at - doc.updated_at
            if abs(time_diff.total_seconds()) > 2:
                continue
            try:
                obj = bucket.Object(doc.original_file_key)
                body = obj.get()["Body"]
                parser = DocumentParser(BytesIO(body.read()))
                document = parser.parse()
                bucket.put_object(Key=doc.s3_key, Body=document.model_dump_json().encode("utf-8"))
            except bucket.meta.client.exceptions.NoSuchKey:
                pass


if __name__ == "__main__":
    asyncio.run(main())
