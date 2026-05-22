from fastapi import APIRouter

router = APIRouter()

@router.get("/traffic")
def get_traffic():
    return {
        "city": "Seoul",
        "congestion_level": "High",
        "avg_speed_kmh": 32,
        "hotspots": ["Gangnam", "Hongdae", "City Hall"]
    }