from pydantic_ai import Agent
from pydantic_ai.messages import ModelMessage, ModelResponse, TextPart
from pydantic_ai.models.function import AgentInfo, FunctionModel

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
