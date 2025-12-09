from app.services.document_parser.registry import ThemeNSElement, namespaces, theme_element


@theme_element
class theme(ThemeNSElement):
    @property
    def color(self):
        assert isinstance(self.themeElements.clrScheme, clrScheme)
        return self.themeElements.clrScheme

    @property
    def font(self):
        assert isinstance(self.themeElements.fontScheme, fontScheme)
        return self.themeElements.fontScheme

    @property
    def format(self):
        assert isinstance(self.themeElements.fmtScheme, fmtScheme)
        return self.themeElements.fmtScheme


@theme_element
class clrScheme(ThemeNSElement):
    pass


@theme_element
class fontScheme(ThemeNSElement):
    def get_major_font(self, script: str | None):
        latin_font = self.minorFont.latin.attrib.get("typeface")
        if latin_font is not None:
            return latin_font

        if script is None:
            return self.majorFont.latin.attrib.get("typeface")

        if match := self.majorFont.xpath(f"a:font[@script='{script}']/@typeface", namespaces=namespaces):
            return match[0]

    def get_minor_font(self, script: str | None):
        latin_font = self.minorFont.latin.attrib.get("typeface")
        if latin_font is not None:
            return latin_font

        if script is None:
            return self.minorFont.latin.attrib.get("typeface")

        if match := self.minorFont.xpath(f"a:font[@script='{script}']/@typeface", namespaces=namespaces):
            return match[0]

    def get_theme_font(self, font: str, script: str | None):
        if font == "minorHAnsi":
            return self.get_minor_font(script)
        if font == "majorHAnsi":
            return self.get_major_font(script)
        return font


@theme_element
class fmtScheme(ThemeNSElement):
    pass
