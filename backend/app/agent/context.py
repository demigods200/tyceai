from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession


@dataclass
class Dependencies:
    user_id: str
    user_name: str | None
    db: AsyncSession
    document_id: str | None
    document_path: str | None
