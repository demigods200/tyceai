from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession


@dataclass
class Dependencies:
    user_id: str
    document_id: str | None
    document_path: str | None
    document_context: str | None
    inline_context: str | None
    db: AsyncSession
