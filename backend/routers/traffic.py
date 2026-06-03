from fastapi import APIRouter, Query

from services.seoul_open_data import SeoulOpenDataError, get_live_traffic

router = APIRouter()

@router.get("/traffic")
def get_traffic(area: str = Query(default="강남역")):
    try:
        return get_live_traffic(area)
    except SeoulOpenDataError as error:
        return {
            "city": "Seoul",
            "area": area,
            "source": "Mock fallback",
            "data_mode": "mock",
            "code": error.code,
            "message": str(error),
            "seoul_result": error.result,
            "payload_keys": error.payload_keys,
            "setup": "Create a .env file with SEOUL_API_KEY=your_key",
            "congestion_level": "High",
            "avg_speed_kmh": 32,
            "hotspots": ["Gangnam", "Hongdae", "City Hall"],
        }

    except Exception as error:
        return {
            "city": "Seoul",
            "area": area,
            "source": "Mock fallback",
            "data_mode": "mock",
            "message": f"Seoul Open Data request failed: {error}",
            "congestion_level": "High",
            "avg_speed_kmh": 32,
            "hotspots": ["Gangnam", "Hongdae", "City Hall"],
        }
