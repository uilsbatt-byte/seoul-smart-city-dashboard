from datetime import datetime, timedelta
from math import asin, cos, radians, sin, sqrt
from urllib.request import urlopen
import json

from services.config import get_seoul_api_key
from services.seoul_areas import AREA_COORDINATES
from services.seoul_open_data import SEOUL_API_BASE_URL, SeoulOpenDataError, get_city_data


_BIKE_CACHE = {"expires_at": None, "stations": []}
_BIKE_CACHE_SECONDS = 60


def get_live_transport(area="강남역"):
    stations = get_bike_stations()
    public_transport = _safe_public_transport(area)
    latitude, longitude = AREA_COORDINATES.get(area, AREA_COORDINATES["강남역"])
    nearby = _nearby_stations(stations, latitude, longitude)
    total_available = sum(station["available_bikes"] for station in nearby)
    total_racks = sum(station["total_racks"] for station in nearby)
    nearest = nearby[0] if nearby else None

    return {
        "city": "Seoul",
        "area": area,
        "source": "Seoul Open Data Plaza bikeList",
        "data_mode": "live",
        "subway_status": "Live CITYDATA subway",
        "bus_status": "Live CITYDATA bus",
        "bike_stations_available": total_available,
        "bike_station_count": len(nearby),
        "bike_total_racks": total_racks,
        "bike_availability_percent": _availability_percent(total_available, total_racks),
        "nearest_bike_station": nearest,
        "top_bike_stations": nearby[:5],
        "public_transport": public_transport,
        "subway": public_transport.get("subway", {}),
        "bus": public_transport.get("bus", {}),
        "observed_at": datetime.now().isoformat(timespec="seconds"),
    }


def _safe_public_transport(area):
    try:
        return get_public_transport_summary(area)
    except Exception as error:
        return {
            "source": "Seoul Open Data Plaza CITYDATA",
            "message": f"Public transport request failed: {error}",
            "subway": {"stations": [], "population": {}},
            "bus": {"stops": [], "population": {}},
        }


def get_public_transport_summary(area):
    payload = get_city_data(area)
    city_data = payload.get("CITYDATA", {})

    return {
        "source": "Seoul Open Data Plaza CITYDATA",
        "subway": {
            "stations": _subway_stations(city_data.get("SUB_STTS") or {}),
            "population": _population_window(city_data.get("LIVE_SUB_PPLTN") or {}, "SUB"),
        },
        "bus": {
            "stops": _bus_stops(city_data.get("BUS_STN_STTS") or {}),
            "population": _population_window(city_data.get("LIVE_BUS_PPLTN") or {}, "BUS"),
        },
    }


def _subway_stations(payload):
    rows = _rows(payload.get("SUB_STTS"))

    return [
        {
            "name": f"Subway station {index + 1}",
            "line": _line_label(station.get("SUB_STN_LINE")),
            "longitude": _to_float(station.get("SUB_STN_X")),
            "latitude": _to_float(station.get("SUB_STN_Y")),
            "arrivals": _subway_arrivals(station.get("SUB_DETAIL") or {}),
        }
        for index, station in enumerate(rows[:4])
    ]


def _subway_arrivals(payload):
    rows = _rows(payload.get("SUB_DETAIL"))

    return [
        {
            "route": _route_label(row.get("SUB_LINE"), row.get("SUB_DIR")),
            "arrival": _arrival_time(row.get("SUB_ARVTIME")),
            "status": _subway_status(row.get("SUB_ARVINFO")),
        }
        for row in rows[:3]
    ]


def _bus_stops(payload):
    rows = _rows(payload.get("BUS_STN_STTS"))

    return [
        {
            "name": f"Bus stop {index + 1}",
            "station_id": stop.get("BUS_STN_ID"),
            "ars_id": stop.get("BUS_ARS_ID"),
            "longitude": _to_float(stop.get("BUS_STN_X")),
            "latitude": _to_float(stop.get("BUS_STN_Y")),
        }
        for index, stop in enumerate(rows[:5])
    ]


def _population_window(payload, prefix):
    return {
        "boarding_30_min": _range(
            payload.get(f"{prefix}_30WTHN_GTON_PPLTN_MIN"),
            payload.get(f"{prefix}_30WTHN_GTON_PPLTN_MAX"),
        ),
        "alighting_30_min": _range(
            payload.get(f"{prefix}_30WTHN_GTOFF_PPLTN_MIN"),
            payload.get(f"{prefix}_30WTHN_GTOFF_PPLTN_MAX"),
        ),
    }


def _rows(value):
    if isinstance(value, list):
        return value

    if isinstance(value, dict):
        return [value]

    return []


def _route_label(line, direction):
    clean_line = _line_label(line)
    clean_direction = "Inbound" if direction == "상행" else "Outbound" if direction == "하행" else "Direction"

    return f"{clean_line} · {clean_direction}"


def _line_label(line):
    if not line:
        return "Subway"

    return {
        "신분당선": "Shinbundang Line",
    }.get(str(line), f"Line {str(line).replace('호선', '')}")


def _arrival_time(value):
    seconds = _to_int(value)

    if seconds is None:
        return "Arrival unavailable"

    if seconds <= 0:
        return "Arriving now"

    minutes = seconds // 60
    remaining_seconds = seconds % 60

    if minutes == 0:
        return f"{remaining_seconds} sec"

    return f"{minutes} min {remaining_seconds} sec"


def _subway_status(value):
    if value == "운행중":
        return "In service"

    return "Live status"


def _range(minimum, maximum):
    minimum_value = _to_int(minimum)
    maximum_value = _to_int(maximum)

    if minimum_value is None or maximum_value is None:
        return None

    return f"{minimum_value:,}-{maximum_value:,}"


def get_bike_stations():
    now = datetime.now()

    if _BIKE_CACHE["expires_at"] and _BIKE_CACHE["expires_at"] > now:
        return _BIKE_CACHE["stations"]

    api_key = get_seoul_api_key()

    if not api_key:
        raise SeoulOpenDataError("SEOUL_API_KEY is not configured")

    stations = []

    for start in range(1, 4001, 1000):
        end = start + 999
        payload = _fetch_bike_page(api_key, start, end)
        station_payload = payload.get("rentBikeStatus", {})
        rows = station_payload.get("row", [])

        if not rows:
            break

        stations.extend(_normalize_station(row) for row in rows)

        if len(rows) < 1000:
            break

    _BIKE_CACHE["stations"] = [station for station in stations if station]
    _BIKE_CACHE["expires_at"] = now + timedelta(seconds=_BIKE_CACHE_SECONDS)

    return _BIKE_CACHE["stations"]


def _fetch_bike_page(api_key, start, end):
    url = f"{SEOUL_API_BASE_URL}/{api_key}/json/bikeList/{start}/{end}/"

    with urlopen(url, timeout=10) as response:
        return json.loads(response.read().decode("utf-8"))


def _normalize_station(row):
    latitude = _to_float(row.get("stationLatitude"))
    longitude = _to_float(row.get("stationLongitude"))

    if latitude is None or longitude is None:
        return None

    return {
        "station_id": row.get("stationId"),
        "name": row.get("stationName"),
        "available_bikes": _to_int(row.get("parkingBikeTotCnt")) or 0,
        "total_racks": _to_int(row.get("rackTotCnt")) or 0,
        "shared_percent": _to_int(row.get("shared")),
        "latitude": latitude,
        "longitude": longitude,
    }


def _nearby_stations(stations, latitude, longitude, radius_km=1.5):
    nearby = []

    for station in stations:
        distance_km = _distance_km(latitude, longitude, station["latitude"], station["longitude"])

        if distance_km <= radius_km:
            nearby.append({**station, "distance_km": round(distance_km, 2)})

    return sorted(nearby, key=lambda station: station["distance_km"])


def _distance_km(lat1, lon1, lat2, lon2):
    earth_radius_km = 6371
    dlat = radians(lat2 - lat1)
    dlon = radians(lon2 - lon1)
    a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon / 2) ** 2
    return 2 * earth_radius_km * asin(sqrt(a))


def _availability_percent(available, racks):
    if not racks:
        return None

    return round((available / racks) * 100, 1)


def _to_int(value):
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return None


def _to_float(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None
