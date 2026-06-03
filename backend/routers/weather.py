from fastapi import APIRouter

from services.open_meteo import get_live_weather


router = APIRouter()


@router.get("/weather")
def get_weather():
    try:
        return get_live_weather()
    except Exception as error:
        return {
            "city": "Seoul",
            "source": "Fallback",
            "data_mode": "fallback",
            "message": f"Weather data request failed: {error}",
            "condition": "Unavailable",
            "temperature_c": None,
            "humidity_percent": None,
            "wind_speed_kmh": None,
            "observed_at": None,
            "trend": [],
        }
