from fastapi import APIRouter, Query

from services.seoul_open_data import SeoulOpenDataError, get_city_data, get_city_summary


router = APIRouter()


@router.get("/citydata")
def get_seoul_city_data(area: str = Query(default="강남역")):
    try:
        return get_city_data(area)
    except SeoulOpenDataError as error:
        return {
            "city": "Seoul",
            "area": area,
            "source": "Seoul Open Data Plaza CITYDATA",
            "code": error.code,
            "error": str(error),
            "seoul_result": error.result,
            "payload_keys": error.payload_keys,
            "setup": "Create a .env file with SEOUL_API_KEY=your_key",
        }


@router.get("/citydata/summary")
def get_seoul_city_summary(area: str = Query(default="강남역")):
    try:
        return get_city_summary(area)
    except SeoulOpenDataError as error:
        return {
            "city": "Seoul",
            "area": area,
            "source": "Seoul Open Data Plaza CITYDATA",
            "code": error.code,
            "error": str(error),
            "seoul_result": error.result,
            "payload_keys": error.payload_keys,
            "setup": "Create a .env file with SEOUL_API_KEY=your_key",
        }
