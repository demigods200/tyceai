import pytest
from pydantic_ai.messages import ModelRequest, ModelResponse, TextPart, ToolReturnPart, UserPromptPart

from app.agent.processors.remove_old_context import remove_old_document_context


def test_remove_old_document_context_empty_messages():
    """Test that empty message list returns empty list"""
    result = remove_old_document_context([])
    assert result == []


def test_remove_old_document_context_no_document():
    """Test that messages without document context are returned as-is"""
    messages = [
        ModelRequest(parts=[UserPromptPart(content="Hello")]),
        ModelResponse(parts=[TextPart(content="Hi there")], model_name="gpt-4o"),
    ]
    result = remove_old_document_context(messages)
    assert len(result) == 2
    assert result[0].parts[0].content == "Hello"


def test_remove_old_document_context_single_user_message():
    """Test that single message with document is kept"""
    doc_content = "<current_document><p>Some document</p></current_document>"
    messages = [
        ModelRequest(parts=[UserPromptPart(content=f"Edit this: {doc_content}")]),
    ]
    result = remove_old_document_context(messages)
    assert len(result) == 1
    assert doc_content in result[0].parts[0].content


def test_remove_old_document_context_multiple_user_messages():
    """Test that only most recent document context is kept, older ones get placeholder"""
    doc1 = "<current_document><id>doc-123</id><filepath>/path/doc.tc</filepath><html_content><p>Old document</p></html_content></current_document>"
    doc2 = "<current_document><id>doc-123</id><filepath>/path/doc.tc</filepath><html_content><p>New document</p></html_content></current_document>"

    messages = [
        ModelRequest(parts=[UserPromptPart(content=f"First: {doc1}")]),
        ModelResponse(parts=[TextPart(content="Ok")], model_name="gpt-4o"),
        ModelRequest(parts=[UserPromptPart(content=f"Second: {doc2}")]),
    ]

    result = remove_old_document_context(messages)

    # First message should have document replaced with placeholder
    first_content = result[0].parts[0].content
    assert "<p>Old document</p>" not in first_content
    assert "First:" in first_content
    assert "doc-123" in first_content  # metadata preserved
    assert "/path/doc.tc" in first_content  # metadata preserved
    assert "outdated" in first_content.lower()  # placeholder message

    # Last message should keep full document
    assert doc2 in result[2].parts[0].content


def test_remove_old_document_context_tool_returns_not_modified():
    """Test that tool returns are not modified (edit_document_tool now returns valid_node_ids, not HTML)"""
    doc_context = "<current_document><id>doc-123</id><filepath>/docs/test.tc</filepath><html_content><p>Initial</p></html_content></current_document>"
    tool_return_1 = '{"document_id": "doc-123", "edits": [], "valid_node_ids": ["abc123"]}'
    tool_return_2 = '{"document_id": "doc-123", "edits": [], "valid_node_ids": ["def456"]}'

    messages = [
        ModelRequest(parts=[UserPromptPart(content=f"Edit document: {doc_context}")]),
        ModelResponse(
            parts=[ToolReturnPart(tool_name="edit_document_tool", content=tool_return_1, tool_call_id="1")],
            model_name="gpt-4o",
        ),
        ModelRequest(parts=[UserPromptPart(content="Edit again")]),
        ModelResponse(
            parts=[ToolReturnPart(tool_name="edit_document_tool", content=tool_return_2, tool_call_id="2")],
            model_name="gpt-4o",
        ),
    ]

    result = remove_old_document_context(messages)

    # Tool returns should NOT be modified - they are kept as-is
    assert result[1].parts[0].content == tool_return_1
    assert result[3].parts[0].content == tool_return_2

    # But the first user message's CURRENT_DOCUMENT should be replaced with placeholder
    # since second user message doesn't have CURRENT_DOCUMENT, first one is kept
    assert doc_context in result[0].parts[0].content


def test_remove_old_document_context_mixed_types():
    """Test with mix of user messages and tool returns - only user messages are checked for CURRENT_DOCUMENT"""
    doc1 = "<current_document><id>doc-456</id><filepath>/path/to/doc.tc</filepath><html_content><p>Initial document</p></html_content></current_document>"
    tool_return = '{"document_id": "doc-456", "edits": [], "valid_node_ids": ["abc123"]}'

    messages = [
        ModelRequest(parts=[UserPromptPart(content=f"Start: {doc1}")]),
        ModelResponse(parts=[TextPart(content="Processing")], model_name="gpt-4o"),
        ModelResponse(
            parts=[ToolReturnPart(tool_name="edit_document_tool", content=tool_return, tool_call_id="1")],
            model_name="gpt-4o",
        ),
    ]

    result = remove_old_document_context(messages)

    # First message should KEEP document (it's the only user message with CURRENT_DOCUMENT)
    assert doc1 in result[0].parts[0].content
    assert "Start:" in result[0].parts[0].content

    # Tool return is not modified
    assert result[2].parts[0].content == tool_return


def test_remove_old_document_context_preserves_other_content():
    """Test that non-document content is preserved in all messages"""
    doc = "<current_document><id>doc-1</id><filepath>/doc.tc</filepath><html_content><p>Doc</p></html_content></current_document>"

    messages = [
        ModelRequest(parts=[UserPromptPart(content=f"Instruction 1 {doc}")]),
        ModelResponse(parts=[TextPart(content="Response 1")], model_name="gpt-4o"),
        ModelRequest(parts=[UserPromptPart(content=f"Instruction 2 {doc}")]),
    ]

    result = remove_old_document_context(messages)

    # All instructions should be preserved
    assert "Instruction 1" in result[0].parts[0].content
    assert "Response 1" in result[1].parts[0].content
    assert "Instruction 2" in result[2].parts[0].content

    # First document should be replaced with placeholder (metadata preserved)
    assert "<p>Doc</p>" not in result[0].parts[0].content
    assert "doc-1" in result[0].parts[0].content

    # Only last document should have full content
    assert doc in result[2].parts[0].content


def test_remove_old_document_context_case_insensitive():
    """Test that document matching is case-insensitive"""
    doc_lower = "<current_document><id>doc-1</id><filepath>/doc.tc</filepath><html_content><p>Doc</p></html_content></current_document>"
    doc_upper = "<CURRENT_DOCUMENT><id>doc-1</id><filepath>/doc.tc</filepath><html_content><p>Doc</p></html_content></CURRENT_DOCUMENT>"

    messages = [
        ModelRequest(parts=[UserPromptPart(content=f"First: {doc_lower}")]),
        ModelRequest(parts=[UserPromptPart(content=f"Second: {doc_upper}")]),
    ]

    result = remove_old_document_context(messages)

    # First message should have document replaced with placeholder
    first_content = result[0].parts[0].content
    assert "<p>Doc</p>" not in first_content
    assert "doc-1" in first_content  # metadata preserved
    assert "outdated" in first_content.lower()

    # Second message should keep full document
    assert "CURRENT_DOCUMENT" in result[1].parts[0].content
    assert "<p>Doc</p>" in result[1].parts[0].content


def test_remove_old_document_context_tool_returns_untouched():
    """Test that all tool returns are untouched - we only process user messages"""
    doc_context = "<current_document><id>doc-789</id><filepath>/docs/test.tc</filepath><html_content><p>Doc</p></html_content></current_document>"
    search_result = "<search_results>" + "x" * 2000 + "</search_results>"
    edit_tool_return = '{"document_id": "doc-789", "edits": [], "valid_node_ids": ["abc123"]}'

    messages = [
        ModelRequest(parts=[UserPromptPart(content=f"Start: {doc_context}")]),
        ModelResponse(
            parts=[ToolReturnPart(tool_name="search_tool", content=search_result, tool_call_id="1")],
            model_name="gpt-4o",
        ),
        ModelResponse(
            parts=[ToolReturnPart(tool_name="edit_document_tool", content=edit_tool_return, tool_call_id="2")],
            model_name="gpt-4o",
        ),
    ]

    result = remove_old_document_context(messages)

    # First message should KEEP document (it's the only user message with CURRENT_DOCUMENT)
    assert doc_context in result[0].parts[0].content

    # All tool returns should NOT be modified
    assert result[1].parts[0].content == search_result
    assert result[2].parts[0].content == edit_tool_return
