from fastapi import APIRouter

from services.seoul_open_data import SeoulOpenDataError
from services.seoul_transport import get_live_transport


router = APIRouter()


@router.get("/transport")
def get_transport(area: str = "강남역"):
    try:
        return get_live_transport(area)
    except SeoulOpenDataError as error:
        return _fallback_transport(area, str(error))
    except Exception as error:
        return _fallback_transport(area, f"Transport data request failed: {error}")


def _fallback_transport(area, message):
    return {
        "city": "Seoul",
        "area": area,
        "source": "Fallback",
        "data_mode": "fallback",
        "message": message,
        "subway_status": "Unavailable",
        "bus_status": "Unavailable",
        "bike_stations_available": None,
        "bike_station_count": 0,
        "bike_total_racks": None,
        "bike_availability_percent": None,
        "nearest_bike_station": None,
        "top_bike_stations": [],
    }
