from app.services.document_parser.registry import ThemeNSElement, theme_element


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
    @property
    def major_font(self):
        return self.majorFont.latin.attrib.get("typeface")

    @property
    def minor_font(self):
        return self.minorFont.latin.attrib.get("typeface")

    def get_theme_font(self, font: str):
        if font == "minorHAnsi":
            return self.minor_font
        if font == "majorHAnsi":
            return self.major_font
        return font


@theme_element
class fmtScheme(ThemeNSElement):
    pass
