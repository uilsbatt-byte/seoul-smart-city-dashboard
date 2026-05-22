from fastapi import APIRouter


router = APIRouter()


@router.get("/transport")
def get_transport():
    return {
        "city": "Seoul",
        "subway_status": "Normal",
        "bus_status": "Moderate delays",
        "bike_stations_available": 128,
    }
