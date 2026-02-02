from app.models.s3 import S3Folder
from app.utils.files import TyceFile

EMBEDDING_DIMENSION = 1536

MAX_PROCESS_WORKERS = 6
INGESTION_MODEL_REQUEST_CONCURRENCY_LIMIT = 32

MAX_PDF_ATTACHMENT_PAGES = 96
MAX_COHERE_BATCH_SIZE = 96

PDF_PAGE_BATCH_SIZE = 5

NUM_CHUNK_SENTENCES = 30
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

# Maps to frontend's ID_TARGET_NODES in frontend/app/tiptap/extensions/UniqueID/index.ts
ID_TARGET_TAGS = ["p", "h1", "h2", "h3", "h4", "h5", "h6", "table", "blockquote", "ul", "ol", "li", "tr"]

# prompt related "keywords", when used in prompts should be wrapped in single quotes to signify a keyword
ATTACHED_FOLDERS = "<attached_folders>"
FOLDER_PATH = "<folder_path>"
USER_INSTRUCTIONS = "<user_instructions>"
TOOL_USE_INSTRUCTIONS = "<tool_use_instructions>"
CURRENT_DOCUMENT = "<current_document>"  # opened in active tab
TEMPLATE_DOCUMENT = "Template Document"  # has "static" and "dynamic" parts, styling should stay the same
ATTACHMENT = "Attachment"  # uploaded / attached by the user
CONTEXT_PROMPT = "context_prompt"

MAX_PAGES_PER_READ = 25

TEST_USER_ID = "90ce065f-456e-4fc5-847e-98ffea1364a9"
TEST_USER_EMAIL = "test@tyce.ai"
TEST_USER_FULL_NAME = "Test User"
