from datetime import datetime
from urllib.request import urlopen

from services.config import get_seoul_api_key
from services.seoul_open_data import SEOUL_API_BASE_URL, SeoulOpenDataError, _xml_to_dict


def get_live_incidents(limit=10):
    api_key = get_seoul_api_key()

    if not api_key:
        raise SeoulOpenDataError("SEOUL_API_KEY is not configured")

    url = f"{SEOUL_API_BASE_URL}/{api_key}/xml/AccInfo/1/{limit}/"

    with urlopen(url, timeout=10) as response:
        xml_text = response.read().decode("utf-8")

    payload = _xml_to_dict(xml_text)
    rows = _rows(payload.get("row", []))

    return {
        "city": "Seoul",
        "source": "Seoul Open Data Plaza AccInfo",
        "data_mode": "live",
        "active_count": len(rows),
        "incidents": [_normalize_incident(row) for row in rows],
        "observed_at": datetime.now().isoformat(timespec="seconds"),
    }


def _rows(value):
    if isinstance(value, list):
        return value

    if isinstance(value, dict):
        return [value]

    return []


def _normalize_incident(row):
    latitude, longitude = _seoul_tm_to_lat_lon(row.get("grs80tm_x"), row.get("grs80tm_y"))

    return {
        "id": _first_present(row, ["acc_id", "ACC_ID", "ACCD_ID"]),
        "type": _first_present(row, ["acc_type", "ACC_TYPE", "occr_type", "OCCR_TYPE"]),
        "detail_type": _first_present(row, ["acc_dtype", "ACC_DTYPE"]),
        "message": _first_present(row, ["acc_info", "ACC_INFO", "accident_info", "ACCIDENT_INFO"]),
        "road_name": _first_present(row, ["acc_road_name", "ACC_ROAD_NAME", "road_name", "ROAD_NAME"]),
        "occurred_date": _first_present(row, ["occr_date", "OCCR_DATE"]),
        "occurred_time": _first_present(row, ["occr_time", "OCCR_TIME"]),
        "latitude": latitude,
        "longitude": longitude,
    }


def _first_present(row, keys):
    for key in keys:
        value = row.get(key)

        if value:
            return value

    return None


def _seoul_tm_to_lat_lon(x_value, y_value):
    try:
        x = float(x_value)
        y = float(y_value)
    except (TypeError, ValueError):
        return None, None

    center_latitude = 37.5665
    center_longitude = 126.9780
    center_x = 198000
    center_y = 451000
    meters_per_latitude_degree = 111000
    meters_per_longitude_degree = 88400

    latitude = center_latitude + ((y - center_y) / meters_per_latitude_degree)
    longitude = center_longitude + ((x - center_x) / meters_per_longitude_degree)

    return round(latitude, 6), round(longitude, 6)
