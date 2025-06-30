from bs4 import BeautifulSoup


def cleanup_excel_soup(soup: BeautifulSoup):
    def cleanup_styles(style: str):
        if style.startswith(("border-collapse", "font-size", "height")):
            return False
        if style.endswith("none"):
            return False

    for row in soup.find_all("tr"):
        if row.text.strip():
            should_decompose = True
            for cell in reversed(row.find_all("td")):
                del cell.attrs["id"]
                clean_style = ";".join(filter(cleanup_styles, cell.attrs["style"].split(";")))
                if clean_style:
                    cell.attrs["style"] = clean_style
                else:
                    del cell.attrs["style"]
                if cell.string:
                    cell.string = cell.string.strip()
                if not cell.string and should_decompose:
                    cell.decompose()
                else:
                    should_decompose = False
        else:
            row.decompose()
