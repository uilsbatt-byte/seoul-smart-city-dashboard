from fastapi import APIRouter, Query

from services.seoul_incidents import get_live_incidents
from services.seoul_open_data import SeoulOpenDataError


router = APIRouter()


@router.get("/incidents")
def get_incidents(limit: int = Query(default=10, ge=1, le=50)):
    try:
        return get_live_incidents(limit=limit)
    except SeoulOpenDataError as error:
        return {
            "city": "Seoul",
            "source": "Seoul Open Data Plaza AccInfo",
            "data_mode": "unavailable",
            "message": str(error),
            "active_count": 0,
            "incidents": [],
        }
    except Exception as error:
        return {
            "city": "Seoul",
            "source": "Seoul Open Data Plaza AccInfo",
            "data_mode": "unavailable",
            "message": f"Incident data request failed: {error}",
            "active_count": 0,
            "incidents": [],
        }
