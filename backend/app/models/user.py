from uuid import UUID

from pydantic import BaseModel


class OrganizationUser(BaseModel):
    """User in the same organization."""

    id: UUID
    name: str | None
    email: str


class OrganizationUsersResponse(BaseModel):
    """List of users in the same organization."""

    users: list[OrganizationUser]
