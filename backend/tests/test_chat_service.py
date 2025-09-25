from unittest.mock import patch

import pytest

from app.models.chat import KBDocument, UserMessage
from app.services.chat_service import ChatService


@pytest.fixture
def chat_service(mock_supabase_user, mock_session_maker):
    return ChatService(mock_supabase_user, mock_session_maker, "test_credit_used_id")


def test_prepare_user_message_basic_content(chat_service: ChatService):
    chat_request = UserMessage(role="user", content="Hello, world!")
    context = ""

    result = chat_service.prepare_user_message(chat_request, context)

    assert len(result) == 1
    assert result[0] == "<user_instructions>Hello, world!</user_instructions>"


@patch.object(ChatService, "attachments_to_content")
def test_prepare_user_message_complex_content(mock_attachments_to_content, chat_service: ChatService):

    mock_attachments_to_content.return_value = [
        "<attachment><name>test.pdf</name><content>Sample PDF content</content></attachment>"
    ]

    chat_request = UserMessage(
        role="user",
        content="Compare attached document with the current document!",
        attachments=["test.pdf"],
        attachments_processed={"test.pdf": ["test1.jpg", "test2.jpg"]},
        document_id="11111111-1111-1111-1111-111111111111",
        document=KBDocument(virtual_path="random/folder/current_document.tc"),
        inline_context="This is a test inline context",
    )
    context = (
        "<current_document>"
        "<id>11111111-1111-1111-1111-111111111111</id>"
        "<filepath>random/folder/current_document.tc</filepath>"
        "<html_content><p>Sample HTML content</p></html_content>"
        "</current_document>"
    )
    toolset_choice = ["edit"]

    result = chat_service.prepare_user_message(chat_request, context, toolset_choice=toolset_choice)

    assert len(result) == 5
    assert (
        "".join(result)
        == "<user_instructions>Compare attached document with the current document!</user_instructions><current_document><id>11111111-1111-1111-1111-111111111111</id><filepath>random/folder/current_document.tc</filepath><html_content><p>Sample HTML content</p></html_content></current_document><attachment><name>test.pdf</name><content>Sample PDF content</content></attachment><selection_from_document>This is a test inline context</selection_from_document><tool_use_instructions>You MUST use at least 1 call to the 'edit' tool.\nDo NOT stop before making a tool call.</tool_use_instructions>"
    )
