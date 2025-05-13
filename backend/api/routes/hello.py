from fastapi import APIRouter

router = APIRouter(redirect_slashes=False)


@router.get("/")
async def hello_world():
    return {"message": "Hello World"}
