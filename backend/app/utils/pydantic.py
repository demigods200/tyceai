from typing import Any, Self

from pydantic import BaseModel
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
    def merge_with(self, other: Self, ignore_existing_value: bool = True):
        """
        Merge attrs with other model attrs
        """
        for field in other.model_fields_set:
            value = getattr(other, field)
            if not ignore_existing_value and getattr(self, field) is not None:
                continue
            if value is not None:
                setattr(self, field, value)
        return self

    @classmethod
    def from_(cls, other: "CustomModel", **kwargs: dict[str, Any]) -> Self:
        """
        Create model from other model if they have same fields
        """
        data = other.model_dump()
        return cls.model_validate(data | kwargs)

    @classmethod
    def model_json_schema(cls, *args, **kwargs) -> dict[str, Any]:
        return super().model_json_schema(*args, **kwargs, schema_generator=LLMJSONSchemaGenerator)
