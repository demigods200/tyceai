import pytest
from pydantic_ai.messages import ModelRequest, ModelResponse, TextPart, ToolReturnPart, UserPromptPart

from app.agent.history_processor import remove_old_document_context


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
    """Test that only most recent document context is kept"""
    doc1 = "<current_document><p>Old document</p></current_document>"
    doc2 = "<current_document><p>New document</p></current_document>"

    messages = [
        ModelRequest(parts=[UserPromptPart(content=f"First: {doc1}")]),
        ModelResponse(parts=[TextPart(content="Ok")], model_name="gpt-4o"),
        ModelRequest(parts=[UserPromptPart(content=f"Second: {doc2}")]),
    ]

    result = remove_old_document_context(messages)

    # First message should have document removed
    assert doc1 not in result[0].parts[0].content
    assert "First:" in result[0].parts[0].content

    # Last message should keep document
    assert doc2 in result[2].parts[0].content


def test_remove_old_document_context_tool_returns():
    """Test that old tool returns with full document HTML are replaced with placeholders"""
    doc_context = "<current_document><id>doc-123</id><filepath>/docs/test.tc</filepath><html_content><p>Initial</p></html_content></current_document>"
    old_doc_html = "<html>" + "x" * 2000 + "</html>"
    new_doc_html = "<html>" + "y" * 2000 + "</html>"

    messages = [
        ModelRequest(parts=[UserPromptPart(content=f"Edit document: {doc_context}")]),
        ModelResponse(
            parts=[ToolReturnPart(tool_name="edit_document_tool", content=old_doc_html, tool_call_id="1")],
            model_name="gpt-4o",
        ),
        ModelRequest(parts=[UserPromptPart(content="Edit again")]),
        ModelResponse(
            parts=[ToolReturnPart(tool_name="edit_document_tool", content=new_doc_html, tool_call_id="2")],
            model_name="gpt-4o",
        ),
    ]

    result = remove_old_document_context(messages)

    # Old tool return should be replaced with placeholder containing metadata
    old_content = result[1].parts[0].content
    assert "doc-123" in old_content
    assert "/docs/test.tc" in old_content
    assert "content was removed as it was outdated" in old_content
    assert old_doc_html not in old_content

    # New tool return should keep full HTML
    assert result[3].parts[0].content == new_doc_html


def test_remove_old_document_context_mixed_types():
    """Test with mix of user messages and tool returns with documents"""
    doc1 = "<current_document><id>doc-456</id><filepath>/path/to/doc.tc</filepath><html_content><p>Initial document</p></html_content></current_document>"
    doc_html = "<html>" + "x" * 2000 + "</html>"

    messages = [
        ModelRequest(parts=[UserPromptPart(content=f"Start: {doc1}")]),
        ModelResponse(parts=[TextPart(content="Processing")], model_name="gpt-4o"),
        ModelResponse(
            parts=[ToolReturnPart(tool_name="edit_document_tool", content=doc_html, tool_call_id="1")],
            model_name="gpt-4o",
        ),
    ]

    result = remove_old_document_context(messages)

    # First message should have document removed (because tool return is more recent)
    assert "<html_content>" not in result[0].parts[0].content
    assert "Start:" in result[0].parts[0].content

    # Tool return should keep the document (it's the most recent)
    assert result[2].parts[0].content == doc_html


def test_remove_old_document_context_preserves_other_content():
    """Test that non-document content is preserved in all messages"""
    doc = "<current_document><p>Doc</p></current_document>"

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

    # Only last document should remain
    assert doc not in result[0].parts[0].content
    assert doc in result[2].parts[0].content


def test_remove_old_document_context_case_insensitive():
    """Test that document matching is case-insensitive"""
    doc_lower = "<current_document><p>Doc</p></current_document>"
    doc_upper = "<CURRENT_DOCUMENT><p>Doc</p></CURRENT_DOCUMENT>"

    messages = [
        ModelRequest(parts=[UserPromptPart(content=f"First: {doc_lower}")]),
        ModelRequest(parts=[UserPromptPart(content=f"Second: {doc_upper}")]),
    ]

    result = remove_old_document_context(messages)

    # First message should have document removed
    assert "current_document" not in result[0].parts[0].content.lower()

    # Second message should keep document
    assert "CURRENT_DOCUMENT" in result[1].parts[0].content


def test_remove_old_document_context_only_edit_tool():
    """Test that only edit_document_tool returns are modified, not other tools"""
    doc_context = "<current_document><id>doc-789</id><filepath>/docs/test.tc</filepath><html_content><p>Doc</p></html_content></current_document>"
    search_result = "<search_results>" + "x" * 2000 + "</search_results>"
    edit_doc_html = "<html>" + "y" * 2000 + "</html>"

    messages = [
        ModelRequest(parts=[UserPromptPart(content=f"Start: {doc_context}")]),
        ModelResponse(
            parts=[ToolReturnPart(tool_name="search_tool", content=search_result, tool_call_id="1")],
            model_name="gpt-4o",
        ),
        ModelResponse(
            parts=[ToolReturnPart(tool_name="edit_document_tool", content=edit_doc_html, tool_call_id="2")],
            model_name="gpt-4o",
        ),
    ]

    result = remove_old_document_context(messages)

    # First message should have document removed
    assert "<html_content>" not in result[0].parts[0].content

    # search_tool return should NOT be modified (it's not edit_document_tool)
    assert result[1].parts[0].content == search_result

    # edit_document_tool return should keep document (it's the most recent)
    assert result[2].parts[0].content == edit_doc_html
