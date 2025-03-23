from openai import OpenAI
from openai.types.chat import ChatCompletionMessageParam
from config import settings
from sqlalchemy.ext.asyncio import AsyncSession
from models.knowledge_base_document import KnowledgeBaseDocumentResponse, SearchKnowledgeBaseRequest
from services.knowledge_base_service import KnowledgeBaseService

system_prompt = """
You are a document researcher. Find relevant information from user provided documents using query provided by user. Do not mention about documents in the response only add references for documents. Make the response user friendly and easily understandable.

If someone is not asking a query and sending random message, reply that they need to specify proper query to search information

If you don't have any data regarding it, reply that you can't find anything related to their query in projects, please try again with another query.

Mention the file_path in reference for each information.

Strictly use following format to link the references: [^1], [^2]

Increment number for each reference and If the answer has references then add following footnote at the end:

Sources:
[^1]: file_path
[^2]: file_path
""".strip()


def format_document(document: KnowledgeBaseDocumentResponse):
    return f"File Path: {"/".join(document.file_path.split("/")[1:])}\n" + document.content


async def knowledge_base_tool(query: str, user_id: str, session: AsyncSession):
    """
    Search knowledge base for facts, knowledge summary or references

    :param str query: query to search for in knowledge base
    :param str user_id: current user id
    :param AsyncSession session: current database session
    """

    client = OpenAI(api_key=settings.OPENAI_API_KEY)
    service = KnowledgeBaseService()
    result = await service.search_documents(
        query=SearchKnowledgeBaseRequest(query_text=query, n_documents=2), session=session, user_id=user_id
    )
    await session.close()
    messages: list[ChatCompletionMessageParam] = [
        {
            "role": "system",
            "content": system_prompt,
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
