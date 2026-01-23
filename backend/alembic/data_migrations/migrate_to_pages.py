import asyncio
import json
from typing import Any

from sqlalchemy import select
from sqlalchemy.sql.operators import endswith_op

from app.db.models import KnowledgeBaseDocumentNew
from app.db.session import get_db_session
from app.utils.s3 import bucket


def migrate(doc: Any):
    page = doc["content"][0]
    if page["type"] != "page":
        return doc
    doc["attrs"] = page["attrs"]
    doc["content"] = page["content"]
    return doc


async def main():
    async with get_db_session() as session:
        stmt = select(KnowledgeBaseDocumentNew).where(endswith_op(KnowledgeBaseDocumentNew.s3_key, ".tc"))
        docs = await session.scalars(stmt)
        for doc in docs:
            if doc.s3_key is None:
                continue
            try:
                obj = bucket.Object(doc.s3_key)
                body = obj.get()["Body"]
                data = json.load(body)
                updated_data = migrate(data)
                bucket.put_object(Key=doc.s3_key, Body=json.dumps(updated_data))
            except bucket.meta.client.exceptions.NoSuchKey:
                pass


if __name__ == "__main__":
    asyncio.run(main())
