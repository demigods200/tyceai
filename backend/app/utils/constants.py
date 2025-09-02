from app.models.s3 import S3Folder
from app.utils.files import TyceFile

EMBEDDING_DIMENSION = 1536

MAX_PROCESS_WORKERS = 6
INGESTION_MAX_CONCURRENCY = 3

MAX_PDF_ATTACHMENT_PAGES = 96
MAX_COHERE_BATCH_SIZE = 96
AVG_CHARS_PER_PAGE = 1800

# Document constants
NEW_DOCUMENT_ID = "11111111-1111-1111-1111-111111111111"
DEFAULT_DOCUMENT_PATH = f"{S3Folder.DOCUMENTS.value}/New Document.{TyceFile.Document}"
DEFAULT_DOCUMENT_NAME = f"New Document.{TyceFile.Document}"

VALID_PROMO_CODES = {
    "f6s2025": 500,  # credits
    "founderSeries": 1500,  # credits
}
TYCE_CREDIT_GRANT = 2500
MAX_TOOL_CALLS = 5
