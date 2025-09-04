from bs4 import BeautifulSoup
from markdownify import markdownify as md


class CustomHTMLSplitter:
    def __init__(self, min_chunk_size: int = 500):
        self.min_chunk_size = min_chunk_size  # in characters
        # TODO: implement min_chunk_overlap

    def split(self, text: str) -> list[str]:
        """
        Split the HTML content into HTML chunks.
        Only splits by node ids on the "Top level" (i.e. nested tags are not split by).

        Split in the following way:
        - Count by the number of characters inside the html (i.e. tags and attributes are excluded), so you might need to flatter it first to calculate the number of characters
        - If the chunk is smaller than min_chunk_size, don't split
        - If the chunk is larger than min_chunk_size, split by next top level node id

        Args:
            text: HTML content to split

        Returns:
            list[str]: List of chunks in HTML format
        """
        if not text.strip():
            return []

        soup = BeautifulSoup(text, "html.parser")
        chunks = []

        # Find all top-level elements with IDs
        elements_with_ids = []

        # Get the root element - could be body, html, or just the fragments
        root_elements = soup.find_all(recursive=False)
        if not root_elements:
            # If no top-level elements, treat the soup itself as containing the elements
            root_elements = [soup]

        for root in root_elements:
            # Find all direct children with IDs, or the root itself if it has an ID
            if root.get("id"):
                elements_with_ids.append(root)
            else:
                # Find direct children with IDs
                for element in root.find_all(recursive=False):
                    if element.get("id"):
                        elements_with_ids.append(element)

        if not elements_with_ids:
            # If no elements with IDs found, return the entire text as one chunk
            return [text]

        current_chunk_elements = []
        current_chunk_text_length = 0

        for element in elements_with_ids:
            # Calculate text length (excluding HTML tags)
            element_text = element.get_text()
            element_text_length = len(element_text)

            # Check if adding this element would exceed min_chunk_size
            if current_chunk_text_length > self.min_chunk_size:

                # Create chunk from current elements
                if current_chunk_elements:
                    chunk_html = "".join(str(elem) for elem in current_chunk_elements)
                    chunks.append(chunk_html)

                # Start new chunk with current element
                current_chunk_elements = [element]
                current_chunk_text_length = element_text_length
            else:
                # Add element to current chunk
                current_chunk_elements.append(element)
                current_chunk_text_length += element_text_length

        # Add the last chunk if there are remaining elements
        if current_chunk_elements:
            chunk_html = "".join(str(elem) for elem in current_chunk_elements)
            chunks.append(chunk_html)

        # If no chunks were created (all elements were smaller than min_chunk_size individually)
        # but we have elements, create one chunk with all elements
        if not chunks and elements_with_ids:
            chunk_html = "".join(str(elem) for elem in elements_with_ids)
            chunks.append(chunk_html)

        return chunks

    def extract_node_ids(self, html: str) -> list[str]:
        """
        Extract the node ids from the HTML content.
        Only extracts node IDs from top-level elements (i.e. nested tags are not included).

        Args:
            html: HTML content to extract node ids from

        Returns:
            list[str]: List of top-level node ids
        """
        if not html.strip():
            return []

        soup = BeautifulSoup(html, "html.parser")
        node_ids = []

        # Find all top-level elements with IDs (same logic as split method)
        elements_with_ids = []

        # Get the root element - could be body, html, or just the fragments
        root_elements = soup.find_all(recursive=False)
        if not root_elements:
            # If no top-level elements, treat the soup itself as containing the elements
            root_elements = [soup]

        for root in root_elements:
            # Find all direct children with IDs, or the root itself if it has an ID
            if root.get("id"):
                elements_with_ids.append(root)
            else:
                # Find direct children with IDs
                for element in root.find_all(recursive=False):
                    if element.get("id"):
                        elements_with_ids.append(element)

        # Extract the IDs from the top-level elements
        for element in elements_with_ids:
            node_id = element.get("id")
            if node_id:
                node_ids.append(node_id)

        return node_ids

    def convert_html_to_markdown(self, html: str) -> str:
        # TODO: improve this, maybe implement your custom HTML -> MD converter
        md_format = md(html)
        return md_format
