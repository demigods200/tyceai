"""Email utility functions."""


def extract_domain(email: str) -> str | None:
    """Extract and normalize domain from email address."""
    if not email or "@" not in email:
        return None
    return email.split("@")[1].lower()
