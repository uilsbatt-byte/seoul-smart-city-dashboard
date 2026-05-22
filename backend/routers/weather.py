from fastapi import APIRouter


router = APIRouter()


@router.get("/weather")
def get_weather():
    return {
        "city": "Seoul",
        "condition": "Clear",
        "temperature_c": 22,
        "humidity_percent": 55,
    }
