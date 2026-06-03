from fastapi import APIRouter

from services.seoul_areas import TRACKED_AREAS


router = APIRouter()


@router.get("/areas")
def get_areas():
    return {"city": "Seoul", "areas": TRACKED_AREAS}
