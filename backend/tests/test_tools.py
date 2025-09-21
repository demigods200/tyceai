from pydantic_ai import Agent
from pydantic_ai.messages import ModelMessage, ModelResponse, TextPart
from pydantic_ai.models.function import AgentInfo, FunctionModel

from app.agent.tools.edit import edit_tool
from app.agent.tools.search import search_tool


class TestTools:
    def _capture_tool_schema(self, tool_func, is_plain: bool = False):
        """Helper method to capture schema from a tool function."""
        agent = Agent()

        if is_plain:
            agent.tool_plain(docstring_format="google", require_parameter_descriptions=True)(tool_func)
        else:
            agent.tool(docstring_format="google", require_parameter_descriptions=True)(tool_func)

        captured_schema = {}

        def capture_schema(messages: list[ModelMessage], info: AgentInfo) -> ModelResponse:
            tool = info.function_tools[0]
            captured_schema["schema"] = tool.parameters_json_schema
            captured_schema["description"] = tool.description
            return ModelResponse(parts=[TextPart("schema_captured")])

        agent.run_sync("test", model=FunctionModel(capture_schema))
        return captured_schema["schema"]

    def _remove_descriptions(self, obj):
        """Recursively remove 'description' keys from a dict for comparison."""
        if isinstance(obj, dict):
            return {k: self._remove_descriptions(v) for k, v in obj.items() if k != "description"}
        elif isinstance(obj, list):
            return [self._remove_descriptions(item) for item in obj]
        else:
            return obj

    def test_edit_tool_schema_structure(self):
        """Test that edit_tool generates the expected schema structure."""
        schema = self._capture_tool_schema(edit_tool, is_plain=True)

        # Expected schema structure (without descriptions as they can change)
        expected_schema = {
            "additionalProperties": False,
            "properties": {
                "document_id": {"anyOf": [{"type": "string"}, {"type": "null"}]},
                "document_path": {"anyOf": [{"type": "string"}, {"type": "null"}]},
                "edits": {"items": {"$ref": "#/$defs/Edit"}, "type": "array"},
            },
            "required": ["document_id", "document_path", "edits"],
            "type": "object",
        }

        expected_edit_def = {
            "properties": {
                "content": {"type": "string"},
                "node_id": {"type": "string"},
                "operation_type": {"type": "string"},
            },
            "required": ["operation_type", "node_id", "content"],
            "title": "Edit",
            "type": "object",
        }

        # Build complete expected schema with $defs
        expected_full_schema = {**expected_schema, "$defs": {"Edit": expected_edit_def}}

        schema_without_descriptions = self._remove_descriptions(schema)
        assert schema_without_descriptions == expected_full_schema, "Edit tool schema structure doesn't match expected"

    def test_search_tool_schema_structure(self):
        """Test that search_tool generates the expected schema structure."""
        schema = self._capture_tool_schema(search_tool)

        # Expected schema structure (without descriptions as they can change)
        expected_schema = {
            "additionalProperties": False,
            "properties": {
                "max_num_documents": {"type": "integer"},
                "paths": {"type": "string"},
                "query_text": {"type": "string"},
            },
            "required": ["query_text", "max_num_documents", "paths"],
            "type": "object",
        }

        schema_without_descriptions = self._remove_descriptions(schema)
        assert schema_without_descriptions == expected_schema, "Search tool schema structure doesn't match expected"

    async def test_edit_tool_execution(self):
        """Test that edit_tool executes successfully."""
        from app.models.chat import Edit

        edits = [
            Edit(operation_type="insert", node_id="1234abcd", content="<p>Test content</p>"),
            Edit(operation_type="replace", node_id="5678efgh", content="<p>Replacement content</p>"),
        ]

        result = await edit_tool(
            document_id="11111111-1111-1111-1111-111111111111", document_path="/documents/path/doc.tc", edits=edits
        )

        assert result is True
