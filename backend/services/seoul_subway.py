from urllib.parse import quote
from urllib.request import urlopen
import json

from services.config import get_seoul_api_key
from services.seoul_areas import TRACKED_AREAS
from services.seoul_open_data import SeoulOpenDataError


SUBWAY_API_BASE_URL = "http://swopenAPI.seoul.go.kr/api/subway"

AREA_SUBWAY_STATIONS = {
    "강남역": "강남",
    "광화문·덕수궁": "시청",
    "홍대 관광특구": "홍대입구",
    "명동 관광특구": "명동",
    "이태원 관광특구": "이태원",
    "여의도": "여의도",
    "서울역": "서울",
    "잠실종합운동장": "종합운동장",
    "동대문 관광특구": "동대문역사문화공원",
    "가로수길": "신사",
}

STATION_LABELS = {
    "강남": "Gangnam",
    "시청": "City Hall",
    "홍대입구": "Hongik Univ.",
    "명동": "Myeongdong",
    "이태원": "Itaewon",
    "여의도": "Yeouido",
    "서울": "Seoul Station",
    "종합운동장": "Sports Complex",
    "동대문역사문화공원": "Dongdaemun History & Culture Park",
    "신사": "Sinsa",
}


def get_live_subway_arrivals(area="강남역", limit=5):
    api_key = get_seoul_api_key()

    if not api_key:
        raise SeoulOpenDataError("SEOUL_API_KEY is not configured")

    station_name = AREA_SUBWAY_STATIONS.get(area, AREA_SUBWAY_STATIONS[TRACKED_AREAS[0]])
    encoded_station = quote(station_name)
    url = f"{SUBWAY_API_BASE_URL}/{api_key}/json/realtimeStationArrival/0/{limit}/{encoded_station}"

    with urlopen(url, timeout=10) as response:
        payload = json.loads(response.read().decode("utf-8"))

    rows = payload.get("realtimeArrivalList", [])

    return {
        "station": STATION_LABELS.get(station_name, station_name),
        "station_query": station_name,
        "source": "Seoul Open Data Plaza realtimeStationArrival",
        "arrivals": [_normalize_arrival(row) for row in rows[:limit]],
    }


def _normalize_arrival(row):
    return {
        "line": row.get("subwayId"),
        "line_name": _line_label(row.get("subwayId")),
        "direction": row.get("updnLine"),
        "destination": _english_destination(row.get("bstatnNm")),
        "message": _english_arrival_message(row.get("arvlMsg2")),
        "status": row.get("arvlCd"),
    }


def _line_label(value):
    return {
        "1001": "Line 1",
        "1002": "Line 2",
        "1003": "Line 3",
        "1004": "Line 4",
        "1005": "Line 5",
        "1006": "Line 6",
        "1007": "Line 7",
        "1008": "Line 8",
        "1009": "Line 9",
        "1063": "Gyeongui-Jungang Line",
        "1065": "Airport Railroad",
        "1067": "Gyeongchun Line",
        "1075": "Suin-Bundang Line",
        "1077": "Shinbundang Line",
    }.get(str(value), "Subway")


def _english_arrival_message(value):
    if not value:
        return "Arrival information unavailable"

    text = str(value)

    if "도착" in text:
        return "Arriving now"

    if "진입" in text:
        return "Entering station"

    if "출발" in text:
        return "Departing previous station"

    if "전역" in text:
        return "Approaching from previous station"

    if "분" in text:
        return text.replace("분", " min").replace("후", "")

    return "Live arrival notice"


def _english_destination(value):
    labels = {
        "내선순환": "Inner circle",
        "외선순환": "Outer circle",
        "성수": "Seongsu",
        "신도림": "Sindorim",
        "잠실": "Jamsil",
        "시청": "City Hall",
        "서울": "Seoul Station",
        "강남": "Gangnam",
    }

    return labels.get(value, value or "Destination unavailable")
