from datetime import datetime, timedelta
from urllib.parse import quote
from urllib.request import urlopen
from xml.etree import ElementTree

from services.config import get_seoul_api_key


SEOUL_API_BASE_URL = "http://openapi.seoul.go.kr:8088"
_CITYDATA_CACHE = {}
_CITYDATA_CACHE_SECONDS = 15


class SeoulOpenDataError(Exception):
    def __init__(self, message, code=None, result=None, payload_keys=None):
        super().__init__(message)
        self.code = code
        self.result = result
        self.payload_keys = payload_keys or []


def get_city_data(area_name="강남역"):
    api_key = get_seoul_api_key()

    if not api_key:
        raise SeoulOpenDataError("SEOUL_API_KEY is not configured")

    cached = _CITYDATA_CACHE.get(area_name)

    if cached and cached["expires_at"] > datetime.now():
        return cached["payload"]

    encoded_area = quote(area_name)
    url = f"{SEOUL_API_BASE_URL}/{api_key}/xml/citydata/1/5/{encoded_area}"

    with urlopen(url, timeout=10) as response:
        xml_text = response.read().decode("utf-8")

    payload = _xml_to_dict(xml_text)
    result = payload.get("RESULT", {})

    if "CITYDATA" not in payload:
        code = _result_value(result, "CODE") if isinstance(result, dict) else payload.get("CODE")
        message = _result_value(result, "MESSAGE") if isinstance(result, dict) else payload.get("MESSAGE")

        raise SeoulOpenDataError(
            message or "Seoul Open Data did not return CITYDATA",
            code=code,
            result=result or payload,
            payload_keys=list(payload.keys()),
        )

    result_code = _result_value(result, "CODE") if isinstance(result, dict) else None

    if result and result_code != "INFO-000":
        message = _result_value(result, "MESSAGE") or "Unknown Seoul Open Data error"
        raise SeoulOpenDataError(
            message,
            code=result_code,
            result=result,
            payload_keys=list(payload.keys()),
        )

    _CITYDATA_CACHE[area_name] = {
        "expires_at": datetime.now() + timedelta(seconds=_CITYDATA_CACHE_SECONDS),
        "payload": payload,
    }

    return payload


def get_live_traffic(area_name="강남역"):
    city_payload = get_city_data(area_name)
    city_data = city_payload.get("CITYDATA", {})

    return _traffic_from_city_data(city_data, area_name)


def _traffic_from_city_data(city_data, area_name="강남역"):
    traffic = city_data.get("ROAD_TRAFFIC_STTS") or {}
    average = traffic.get("AVG_ROAD_DATA") or {}
    roads = traffic.get("ROAD_TRAFFIC_STTS") or []

    speed = _to_float(average.get("ROAD_TRAFFIC_SPD"))
    congestion = average.get("ROAD_TRAFFIC_IDX") or _congestion_from_speed(speed)

    return {
        "city": "Seoul",
        "area": city_data.get("AREA_NM", area_name),
        "source": "Seoul Open Data Plaza CITYDATA",
        "congestion_level": _normalize_congestion(congestion),
        "avg_speed_kmh": speed,
        "hotspots": _road_names(roads) or [area_name],
        "observed_at": _population_status(city_data).get("PPLTN_TIME"),
        "raw_congestion": congestion,
    }


def get_city_summary(area_name="강남역"):
    city_payload = get_city_data(area_name)
    city_data = city_payload.get("CITYDATA", {})
    population = _population_status(city_data)
    traffic = _traffic_from_city_data(city_data, area_name)

    return {
        "city": "Seoul",
        "area": city_data.get("AREA_NM", area_name),
        "source": "Seoul Open Data Plaza CITYDATA",
        "area_code": city_data.get("AREA_CD"),
        "population": {
            "level": population.get("AREA_CONGEST_LVL"),
            "message": population.get("AREA_CONGEST_MSG"),
            "min": _to_int(population.get("AREA_PPLTN_MIN")),
            "max": _to_int(population.get("AREA_PPLTN_MAX")),
            "observed_at": population.get("PPLTN_TIME"),
        },
        "traffic": traffic,
    }


def _to_float(value):
    try:
        return round(float(value), 1)
    except (TypeError, ValueError):
        return None


def _to_int(value):
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _population_status(city_data):
    status = city_data.get("LIVE_PPLTN_STTS") or {}

    if isinstance(status, dict) and "LIVE_PPLTN_STTS" in status:
        nested_status = status.get("LIVE_PPLTN_STTS")

        if isinstance(nested_status, list):
            return nested_status[0] if nested_status else {}

        if isinstance(nested_status, dict):
            return nested_status

    if isinstance(status, list):
        return status[0] if status else {}

    if isinstance(status, dict):
        return status

    return {}


def _congestion_from_speed(speed):
    if speed is None:
        return "Unknown"

    if speed < 20:
        return "High"

    if speed < 35:
        return "Moderate"

    return "Normal"


def _normalize_congestion(value):
    if not value:
        return "Unknown"

    text = str(value)

    if "정체" in text or "혼잡" in text or text.lower() == "high":
        return "High"

    if "서행" in text or "보통" in text or text.lower() == "moderate":
        return "Moderate"

    if "원활" in text or text.lower() == "normal":
        return "Normal"

    return text


def _road_names(roads):
    if not isinstance(roads, list):
        return []

    return [
        road.get("ROAD_NM")
        for road in roads[:5]
        if isinstance(road, dict) and road.get("ROAD_NM")
    ]


def _result_value(result, key):
    return result.get(key) or result.get(f"RESULT.{key}")


def _xml_to_dict(xml_text):
    root = ElementTree.fromstring(xml_text)
    return _element_to_value(root)


def _element_to_value(element):
    children = list(element)

    if not children:
        return (element.text or "").strip()

    data = {}

    for child in children:
        child_value = _element_to_value(child)

        if child.tag in data:
            if not isinstance(data[child.tag], list):
                data[child.tag] = [data[child.tag]]

            data[child.tag].append(child_value)
        else:
            data[child.tag] = child_value

    return data
