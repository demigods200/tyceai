"""Email utility functions."""

# Common public email domains
PUBLIC_EMAIL_DOMAINS = {
    # Google
    "gmail.com",
    "googlemail.com",
    # Microsoft
    "outlook.com",
    "outlook.in",
    "hotmail.com",
    "hotmail.co.uk",
    "hotmail.in",
    "live.com",
    "live.in",
    "msn.com",
    # Yahoo
    "yahoo.com",
    "yahoo.co.in",
    "yahoo.in",
    "yahoo.co.uk",
    "yahoo.ca",
    "yahoo.com.sg",
    # Apple
    "icloud.com",
    "me.com",
    "mac.com",
    # AOL / Verizon
    "aol.com",
    # Proton
    "proton.me",
    "protonmail.com",
    "protonmail.ch",
    "pm.me",
    # Tutanota
    "tutanota.com",
    "tutanota.de",
    "tutamail.com",
    # Zoho (free tier)
    "zoho.com",
    "zohomail.com",
    # Yandex
    "yandex.com",
    "yandex.ru",
    "yandex.ua",
    "yandex.kz",
    # GMX / Mail.com (Europe)
    "gmx.com",
    "gmx.de",
    "mail.com",
    "web.de",
    # Fastmail / Hushmail
    "fastmail.com",
    "hushmail.com",
    # Inbox
    "inbox.com",
    # India
    "rediffmail.com",
    "sify.com",
    "vsnl.com",
    # ISP mailboxes
    "att.net",
    "verizon.net",
    "comcast.net",
    "sbcglobal.net",
    "btinternet.com",
    "virginmedia.com",
    # Burner / disposable (most common)
    "mailinator.com",
    "tempmail.com",
    "10minutemail.com",
    "guerrillamail.com",
    "throwawaymail.com",
    "getnada.com",
    "yopmail.com",
    "dispostable.com",
    "sharklasers.com",
    "fakeinbox.com",
    "trashmail.com",
    "maildrop.cc",
}


def extract_domain(email: str) -> str | None:
    """Extract and normalize domain from email address."""
    if not email or "@" not in email:
        return None
    return email.split("@")[1].lower()


def is_public_email_domain(email: str | None) -> bool:
    """
    Check if an email address uses a public email domain.

    Args:
        email: Email address to check

    Returns:
        True if the email uses a public domain or if email is invalid/missing
    """
    if not email:
        return True
    domain = extract_domain(email)
    return domain in PUBLIC_EMAIL_DOMAINS if domain else True


def validate_team_drive_access(email: str | None, path: str) -> None:
    """
    Validate that a user can upload to team drives.
    Raises HTTPException if user has public email domain and is trying to access team-drives.

    Args:
        email: User's email address
        path: The path being accessed

    Raises:
        HTTPException: 403 if user with public domain tries to access team-drives
    """
    from fastapi import HTTPException

    if path.startswith("team-drives") and is_public_email_domain(email):
        raise HTTPException(
            status_code=403,
            detail="Users with public email domains cannot upload to team drives. Please use a company email address.",
        )
