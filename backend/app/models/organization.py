from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class OrganizationResponse(BaseModel):
    """Organization details."""

    id: UUID
    name: str
    domain: str
    created_at: datetime


class ListOrganizationsResponse(BaseModel):
    """User's accessible organizations (based on email domain)."""

    organizations: list[OrganizationResponse]
