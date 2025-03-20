from openai import OpenAI
from openai.types.chat import ChatCompletionMessageParam
from config import settings
from db.session import engine
from sqlalchemy.ext.asyncio import async_sessionmaker
from models.knowledge_base_document import KnowledgeBaseDocumentResponse, SearchKnowledgeBaseRequest
from services.knowledge_base_service import KnowledgeBaseService

search_system_prompt = """
You are a document researcher. Find relevant information from user provided documents using query provided by user.

Mention the file_path in reference for each information.

Strictly use following format to link the references: [1](file_path), [2](file_path)
"""


def format_document(document: KnowledgeBaseDocumentResponse):
    return f"File Path: {document.file_path}\n" + document.content


async def search_knowledge_base(query: str, user_id: str):
    """
    Search for knowledge base

    :param str query: this is query
    :param str user_id: user_id
    """
    print(f"{user_id=}")

    client = OpenAI(api_key=settings.OPENAI_API_KEY)
    service = KnowledgeBaseService()
    session = async_sessionmaker(engine, expire_on_commit=False)()
    result = await service.search_documents(
        query=SearchKnowledgeBaseRequest(query_text=query, n_documents=2), session=session, user_id=""
    )
    await session.close()
    messages: list[ChatCompletionMessageParam] = [
        {
            "role": "system",
            "content": search_system_prompt,
        },
        {
            "role": "user",
            "content": f"""
                query: {query}
                here are the documents: {list(map(format_document, result.documents))}
            """,
        },
    ]
    completion = client.chat.completions.create(model="gpt-4o", messages=messages, stream=True)
    for chunk in completion:
        yield chunk.choices[0].delta.content
