import asyncio

from services.open_meteo import get_live_air_quality, get_live_weather
from services.seoul_areas import TRACKED_AREAS
from services.seoul_open_data import get_city_summary
from services.snapshot_store import save_snapshot


SNAPSHOT_INTERVAL_SECONDS = 180


def collect_snapshot(area="강남역", weather=None, pollution=None):
    city_summary = get_city_summary(area)
    traffic = city_summary.get("traffic", {})
    weather_payload = weather if weather is not None else _safe_fetch(get_live_weather)
    pollution_payload = pollution if pollution is not None else _safe_fetch(get_live_air_quality)

    return save_snapshot(
        area=area,
        traffic=traffic,
        city_summary=city_summary,
        weather=weather_payload,
        pollution=pollution_payload,
    )


def _safe_fetch(fetcher):
    try:
        return fetcher()
    except Exception:
        return {}


async def snapshot_collection_loop():
    while True:
        weather = await asyncio.to_thread(_safe_fetch, get_live_weather)
        pollution = await asyncio.to_thread(_safe_fetch, get_live_air_quality)

        for area in TRACKED_AREAS:
            try:
                await asyncio.to_thread(collect_snapshot, area, weather, pollution)
            except Exception:
                pass

        await asyncio.sleep(SNAPSHOT_INTERVAL_SECONDS)
