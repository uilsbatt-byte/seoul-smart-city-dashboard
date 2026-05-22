from fastapi import APIRouter


router = APIRouter()


@router.get("/pollution")
def get_pollution():
    return {
        "city": "Seoul",
        "air_quality": "Moderate",
        "pm25": 18,
        "pm10": 42,
    }
