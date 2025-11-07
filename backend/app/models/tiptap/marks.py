from typing import Annotated, Any, Final, Literal, override

from pydantic import BeforeValidator, Field

from app.utils.pydantic import CustomModel, empty_to_none


class Bold(CustomModel):
    type: Literal["bold"] = Field(default="bold")
    # priority indicates which mark to apply first when converting to Markdown/HTML
    _priority: Final = 1

    def get_markdown(self, text: str):
        return f"**{text}**"

    def get_html(self, text: str):
        return f"<b>{text}</b>"

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Italic(CustomModel):
    type: Literal["italic"] = Field(default="italic")
    _priority: Final = 2

    def get_markdown(self, text: str):
        return f"*{text}*"

    def get_html(self, text: str):
        return f"<i>{text}</i>"

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Underline(CustomModel):
    type: Literal["underline"] = Field(default="underline")
    _priority: Final = 3

    def get_markdown(self, text: str):
        # markdown doesn't have specs for underline so we will use html
        return self.get_html(text)

    def get_html(self, text: str):
        return f"<u>{text}</u>"

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Strike(CustomModel):
    type: Literal["strike"] = Field(default="strike")
    _priority: Final = 4

    def get_markdown(self, text: str):
        return f"~~{text}~~"

    def get_html(self, text: str):
        return f"<s>{text}</s>"

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Subscript(CustomModel):
    type: Literal["subscript"] = Field(default="subscript")
    _priority: Final = 5

    def get_markdown(self, text: str):
        return f"~{text}~"

    def get_html(self, text: str):
        return f"<sub>{text}</sub>"

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Superscript(CustomModel):
    type: Literal["superscript"] = Field(default="superscript")
    _priority: Final = 6

    def get_markdown(self, text: str):
        return f"^{text}^"

    def get_html(self, text: str):
        return f"<sup>{text}</sup>"

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Code(CustomModel):
    type: Literal["code"] = Field(default="code")
    _priority: Final = 7

    def get_markdown(self, text: str):
        return f"`{text}`"

    def get_html(self, text: str):
        return f"<pre>{text}</pre>"

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Highlight(CustomModel):
    class Attrs(CustomModel):
        color: str

    type: Literal["highlight"] = Field(default="highlight")
    attrs: Attrs | None = Field(None)
    _priority: Final = 8

    def get_markdown(self, text: str):
        return f"=={text}=="

    def get_html(self, text: str):
        return f"<mark>{text}</mark>"

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Link(CustomModel):
    class Attrs(CustomModel):
        href: str
        target: Literal["_blank"] = Field(default="_blank")

    type: Literal["link"] = Field(default="link")
    attrs: Attrs = Field(default=Attrs(href=""))
    _priority: Final = 10

    def get_markdown(self, text: str):
        return f"({text})[{self.attrs.href}]"

    def get_html(self, text: str):
        return f'<a href="{self.attrs.href}" target="{self.attrs.target}">{text}</a>'

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class TextStyle(CustomModel):
    class Attrs(CustomModel):
        color: str | None = Field(default=None, description="hex code of color")
        fontFamily: str | None = Field(default=None)
        fontSize: Annotated[int | float | None, BeforeValidator(empty_to_none)] = Field(default=None)

        def get_css(self):
            styles: list[str] = []
            if self.color:
                styles.append(f"color: {self.color}")
            if self.fontFamily:
                styles.append(f"font-family: {self.fontFamily}")
            if self.fontSize:
                styles.append(f"font-size: {self.fontSize}pt")
            return "; ".join(styles)

    type: Literal["textStyle"] = Field(default="textStyle")
    attrs: Attrs = Field(default=Attrs())

    _priority: Final = 9

    def get_markdown(self, text: str):
        # no special formatting in markdown
        return text

    def get_html(self, text: str):
        return f'<span style="{self.attrs.get_css()}" >{text}</span>'

    @override
    def __hash__(self):
        """Make this marks hashable so we can remove duplicate marks"""
        return hash(self.type)


class Insertion(CustomModel):
    class Attrs(CustomModel):
        id: str | int
        inline: bool

    _priority: Final = 10

    type: Literal["insertion"] = Field(default="insertion")
    attrs: Attrs

    def get_html(self, text: str):
        return f"<ins>{text}</ins>"

    def get_markdown(self, text: str):
        return f"*{text}*"


class Deletion(CustomModel):
    class Attrs(CustomModel):
        id: str | int
        inline: bool

    _priority: Final = 10

    type: Literal["deletion"] = Field(default="deletion")
    attrs: Attrs

    def get_html(self, text: str):
        return f"<del>{text}</del>"

    def get_markdown(self, text: str):
        return f"~~{text}~~"


class Modification(CustomModel):
    class Attrs(CustomModel):
        type: str
        id: str | int
        previousValue: Any
        newValue: Any

    _priority: Final = 10

    type: Literal["modification"] = Field(default="modification")
    attrs: Attrs

    def get_html(self, text: str):
        return text

    def get_markdown(self, text: str):
        return f"*{text}*"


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
    | Insertion
    | Deletion
    | Modification
)
