from fastapi import APIRouter, Query

from services.snapshot_collector import collect_snapshot
from services.snapshot_store import get_analytics_summary, get_history


router = APIRouter()


@router.get("/analytics/history")
def analytics_history(
    area: str = Query(default="강남역"),
    hours: int = Query(default=24, ge=1, le=168),
):
    return {
        "area": area,
        "hours": hours,
        "snapshots": get_history(area, hours=hours),
    }


@router.get("/analytics/summary")
def analytics_summary(
    area: str = Query(default="강남역"),
    hours: int = Query(default=24, ge=1, le=168),
):
    return get_analytics_summary(area, hours=hours)


@router.post("/snapshots/collect")
def create_snapshot(area: str = Query(default="강남역")):
    return collect_snapshot(area)
