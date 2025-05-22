from typing import Any, Self

from pydantic import BaseModel, model_validator
from pydantic.json_schema import GenerateJsonSchema, JsonSchemaMode, JsonSchemaValue
from pydantic_core import CoreSchema


def empty_to_none(v: str) -> str | None:
    if v == "":
        return None
    return v


class LLMJSONSchemaGenerator(GenerateJsonSchema):
    """
    For Structured Output, OpenAI converts the pydantic model into json schema before feeding it into function call.

    Structured output doesn't support default, discriminated unions and extra fields.
    This json schema generator omits those properties while generating json schema
    """

    def _remove_unsupported_attrs(self, attrs: JsonSchemaValue):
        if attrs.get("additionalProperties"):
            attrs["additionalProperties"] = False

        for prop_attrs in attrs.get("properties", {}).values():
            prop_attrs.pop("default", None)

            # if field is normal field
            oneOf = prop_attrs.pop("oneOf", None)
            if oneOf:
                prop_attrs["anyOf"] = oneOf

            # if field is array field
            items = prop_attrs.get("items", {})
            if items:
                oneOf = items.pop("oneOf", None)
                if oneOf:
                    items["anyOf"] = oneOf

    def generate(self, schema: CoreSchema, mode: JsonSchemaMode = "validation") -> JsonSchemaValue:
        json_schema = super().generate(schema, mode)
        self._remove_unsupported_attrs(json_schema)
        for attrs in json_schema.get("$defs", {}).values():
            self._remove_unsupported_attrs(attrs)

        return json_schema


class CustomModel(BaseModel):
    # Keep track of parent model so we can traverse back to parent from child
    _parent: "CustomModel | None" = None

    def __init__(self, /, **data: Any) -> None:
        super().__init__(**data)
        """We need to pass _parent explicitly when creating the node manually"""
        self._parent = data.get("_parent")

    # @model_validator(mode="after")
    # def assign_parent(self) -> Self:
    #     """This method assigns _parent to each node during json validation"""
    #     for model in getattr(self, "content", []):
    #         if hasattr(model, "_parent"):
    #             model._parent = self
    #     return self

    @classmethod
    def model_json_schema(cls, *args, **kwargs) -> dict[str, Any]:
        return super().model_json_schema(*args, **kwargs, schema_generator=LLMJSONSchemaGenerator)
