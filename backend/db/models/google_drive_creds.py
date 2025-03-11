from sqlalchemy import Identity
from sqlalchemy.orm import Mapped, mapped_column
from db.models.common import Base


class GoogleDriveCreds(Base):
    __tablename__ = "google_drive_creds"

    id: Mapped[int] = mapped_column(Identity(always=True), primary_key=True, nullable=False)
    access_token: Mapped[str] = mapped_column(nullable=False)
    refresh_token: Mapped[str] = mapped_column(nullable=False)
