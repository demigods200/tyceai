"""Email utility functions."""

from fastapi import HTTPException

from app.models.knowledge_base_document import KBVirtualPath
from app.models.s3 import S3Folder

# TODO: SECURITY - This blocklist approach is a temporary solution
# This list is not exhaustive and will never be complete. There are thousands of public email domain variants
# across different countries and new providers are constantly emerging.
# RECOMMENDATION: Replace with domain verification system where organizations must verify domain ownership
# before enabling shared drive access. This ensures security by default without maintaining blocklists.
# See: Organization table design with domain verification
PUBLIC_EMAIL_DOMAINS = {
    # ============================
    # Google
    # ============================
    "gmail.com",
    "googlemail.com",
    # ============================
    # Microsoft
    # ============================
    "outlook.com",
    "outlook.in",
    "outlook.co.uk",
    "hotmail.com",
    "hotmail.co.uk",
    "hotmail.in",
    "hotmail.fr",
    "hotmail.de",
    "hotmail.es",
    "live.com",
    "live.in",
    "live.co.uk",
    "live.ca",
    "msn.com",
    "passport.com",
    # ============================
    # Yahoo
    # ============================
    "yahoo.com",
    "yahoo.co.in",
    "yahoo.in",
    "yahoo.co.uk",
    "yahoo.ca",
    "yahoo.com.sg",
    "yahoo.com.au",
    "yahoo.co.jp",
    "yahoo.fr",
    "yahoo.de",
    "ymail.com",
    "rocketmail.com",
    # ============================
    # Apple
    # ============================
    "icloud.com",
    "me.com",
    "mac.com",
    # ============================
    # AOL / Verizon
    # ============================
    "aol.com",
    "aim.com",
    "verizon.net",
    # ============================
    # Proton
    # ============================
    "proton.me",
    "protonmail.com",
    "protonmail.ch",
    "pm.me",
    # ============================
    # Tutanota
    # ============================
    "tutanota.com",
    "tutanota.de",
    "tutamail.com",
    "tuta.io",
    "keemail.me",
    # ============================
    # Zoho (free)
    # ============================
    "zoho.com",
    "zohomail.com",
    "mail.zoho.com",
    # ============================
    # Yandex
    # ============================
    "yandex.com",
    "yandex.ru",
    "yandex.ua",
    "yandex.kz",
    "ya.ru",
    # ============================
    # GMX / Mail.com
    # ============================
    "gmx.com",
    "gmx.de",
    "gmx.net",
    "mail.com",
    "email.com",
    "usa.com",
    "consultant.com",
    "engineer.com",
    "europe.com",
    "post.com",
    "asia.com",
    # ============================
    # Fastmail / Hushmail
    # ============================
    "fastmail.com",
    "fastmail.fm",
    "hushmail.com",
    # ============================
    # Inbox / iCloud clones
    # ============================
    "inbox.com",
    "inbox.lv",
    "mail.ru",
    "bk.ru",
    "list.ru",
    "internet.ru",
    # ============================
    # India
    # ============================
    "rediffmail.com",
    "sify.com",
    "vsnl.com",
    "airtelmail.com",
    "jio.com",
    "tatamail.com",
    # ============================
    # ISP Mailboxes
    # ============================
    "att.net",
    "comcast.net",
    "sbcglobal.net",
    "btinternet.com",
    "virginmedia.com",
    "cox.net",
    "shaw.ca",
    "rogers.com",
    "bellsouth.net",
    "charter.net",
    "earthlink.net",
    "optusnet.com.au",
    "telstra.com",
    "telus.net",
    "bigpond.com",
    # ============================
    # Privacy / Forwarding
    # ============================
    "duck.com",
    "duckduckgo.com",
    "simplelogin.co",
    "simplelogin.com",
    "anonaddy.com",
    "anonaddy.me",
    "addy.io",
    "forwardemail.net",
    "protonmail.ch",
    "mailfence.com",
    "countermail.com",
    "posteo.de",
    "mailbox.org",
    "runbox.com",
    "startmail.com",
    # ============================
    # Burner / Disposable
    # ============================
    "mailinator.com",
    "tempmail.com",
    "temp-mail.org",
    "temp-mail.io",
    "10minutemail.com",
    "10minutemail.net",
    "guerrillamail.com",
    "guerrillamail.info",
    "guerrillamail.biz",
    "guerrillamail.de",
    "guerrillamail.net",
    "throwawaymail.com",
    "getnada.com",
    "yopmail.com",
    "yopmail.fr",
    "yopmail.net",
    "dispostable.com",
    "sharklasers.com",
    "fakeinbox.com",
    "trashmail.com",
    "maildrop.cc",
    "mintemail.com",
    "moakt.com",
    "mailnesia.com",
    "tempmailo.com",
    "spambox.us",
    "burnermail.io",
    "emailondeck.com",
    "mytemp.email",
    "tempinbox.com",
    "tempr.email",
    "trashmail.de",
    "wegwerfmail.de",
    "wegwerfmail.net",
    "dropmail.me",
    "mail.tm",
    "mail.gw",
    "temp-mail.de",
    "temp-mail.ru",
    "mailcatch.com",
    "mailpoof.com",
    "mailnull.com",
    # ============================
    # Other free providers
    # ============================
    "lycos.com",
    "excite.com",
    "netscape.net",
    "zoznam.sk",
    "seznam.cz",
    "laposte.net",
    "orange.fr",
    "free.fr",
    "wanadoo.fr",
    "libero.it",
    "alice.it",
    "virgilio.it",
    "tiscali.it",
    "o2.pl",
    "wp.pl",
    "interia.pl",
    "onet.pl",
    "webmail.co.za",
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
    Validate that a user can upload to shared drives (shared-drives).
    Raises HTTPException if user has public email domain and is trying to access shared-drives.

    Args:
        email: User's email address
        path: The path being accessed

    Raises:
        HTTPException: 403 if user with public domain tries to access shared-drives
    """
    if path.startswith(KBVirtualPath.SHARED_DRIVES) and is_public_email_domain(email):
        raise HTTPException(
            status_code=403,
            detail="Users with public email domains cannot upload to shared drives. Please use a company email address.",
        )
