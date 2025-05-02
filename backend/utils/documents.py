import base64
import io

from PIL import Image


def image_bytes_to_base64_uri(image_bytes: bytes, max_size: tuple[int, int] = (544, 544)) -> str:
    """Converts a PIL Image object to a base64 data URI using JPEG."""
    image = Image.open(io.BytesIO(image_bytes))
    buffered = io.BytesIO()
    image.thumbnail(max_size, Image.Resampling.LANCZOS)  # lanczos for best image quality
    image.save(buffered, format="JPEG", quality=90)  # 'quality' doesn't affect # of tokens
    img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
    return f"data:image/jpeg;base64,{img_str}"
