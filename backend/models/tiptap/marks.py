from typing import Annotated, Literal, override

from pydantic import BeforeValidator, Field
from utils.pydantic import CustomModel, empty_to_none


class Bold(CustomModel):
    type: Literal["bold"] = Field(default="bold")

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Italic(CustomModel):
    type: Literal["italic"] = Field(default="italic")

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Underline(CustomModel):
    type: Literal["underline"] = Field(default="underline")

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Strike(CustomModel):
    type: Literal["strike"] = Field(default="strike")

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Subscript(CustomModel):
    type: Literal["subscript"] = Field(default="subscript")

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Superscript(CustomModel):
    type: Literal["superscript"] = Field(default="superscript")

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Code(CustomModel):
    type: Literal["code"] = Field(default="code")

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Highlight(CustomModel):
    class Attrs(CustomModel):
        color: str

    type: Literal["highlight"] = Field(default="highlight")
    attrs: Attrs | None = Field(None)

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Link(CustomModel):
    class Attrs(CustomModel):
        href: str
        target: Literal["_blank"] = Field(default="_blank")

    type: Literal["link"] = Field(default="link")
    attrs: Attrs | None = Field(default=None)

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class TextStyle(CustomModel):
    class Attrs(CustomModel):
        color: str | None = Field(default=None, description="hex code of color")
        fontFamily: str | None = Field(default=None)
        fontSize: Annotated[int | float | None, BeforeValidator(empty_to_none)] = Field(
            default=None
        )
        leftIndent: float | int = Field(default=0)
        rightIndent: float | int = Field(default=0)
        firstLineIndent: float | int = Field(default=0)
        generated: bool = Field(default=False)
        textAlign: Literal["left", "right", "center", "justify"] | None = Field(
            default=None
        )

    type: Literal["textStyle"] = Field(default="textStyle")
    attrs: Attrs

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


Marks = (
    Bold
    | Italic
    | Underline
    | Strike
    | Subscript
    | Superscript
    | Highlight
    | Link
    | TextStyle
    | Code
)
