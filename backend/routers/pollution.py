from fastapi import APIRouter

from services.open_meteo import get_live_air_quality


router = APIRouter()


@router.get("/pollution")
def get_pollution():
    try:
        return get_live_air_quality()
    except Exception as error:
        return {
            "city": "Seoul",
            "source": "Fallback",
            "data_mode": "fallback",
            "message": f"Air quality data request failed: {error}",
            "air_quality": "Unavailable",
            "pm25": None,
            "pm10": None,
            "observed_at": None,
            "trend": [],
        }
