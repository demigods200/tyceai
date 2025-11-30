from typing import Any, Self

from pydantic import BaseModel


def empty_to_none(v: str) -> str | None:
    if v == "":
        return None
    return v


def normalize_number(v: float | int | None) -> float | int | None:
    if v is None:
        return v
    if int(v) == v:
        return int(v)
    return v


class CustomModel(BaseModel):
    def merge_with(self, other: Self, ignore_existing_value: bool = True):
        """
        Merge attrs with other model attrs
        """
        for field in other.model_fields_set:
            value = getattr(other, field)
            if not ignore_existing_value and field not in self.model_fields_set:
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
