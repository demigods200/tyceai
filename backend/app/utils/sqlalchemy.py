from dataclasses import asdict, is_dataclass
from typing import Any

from fastapi.encoders import jsonable_encoder

from app.db.models import Base


def to_jsonable_dict(model: Base | object) -> dict[str, Any]:  # pyright: ignore[reportExplicitAny]
    """Converts SQLAlchemy Model or Dataclass to JSON-friendly python object"""
    if isinstance(model, Base):
        # SQLAlchemy Model
        data = model.__dict__.copy()
        data.pop("_sa_instance_state")
    elif is_dataclass(model):
        # Dataclass
        data = asdict(model)  # pyright: ignore[reportArgumentType]
    else:
        raise NotImplementedError("Only SQLAlchemy models and Dataclasses supported")
    return jsonable_encoder(data)  # pyright: ignore[reportAny]
