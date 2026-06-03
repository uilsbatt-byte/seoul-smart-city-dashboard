from datetime import datetime
from urllib.parse import urlencode
from urllib.request import urlopen
import json
import ssl

try:
    import certifi
except ImportError:
    certifi = None


SEOUL_LATITUDE = 37.5665
SEOUL_LONGITUDE = 126.9780
SEOUL_TIMEZONE = "Asia/Seoul"


WEATHER_CODES = {
    0: "Clear",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    73: "Moderate snow",
    75: "Heavy snow",
    95: "Thunderstorm",
}


def fetch_json(base_url, params):
    url = f"{base_url}?{urlencode(params)}"
    context = _ssl_context()

    with urlopen(url, timeout=10, context=context) as response:
        return json.loads(response.read().decode("utf-8"))


def _ssl_context():
    if certifi:
        return ssl.create_default_context(cafile=certifi.where())

    return ssl.create_default_context()


def get_live_weather():
    payload = fetch_json(
        "https://api.open-meteo.com/v1/forecast",
        {
            "latitude": SEOUL_LATITUDE,
            "longitude": SEOUL_LONGITUDE,
            "current": "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m",
            "hourly": "temperature_2m,relative_humidity_2m",
            "timezone": SEOUL_TIMEZONE,
            "forecast_days": 1,
        },
    )

    current = payload["current"]
    weather_code = current.get("weather_code")

    return {
        "city": "Seoul",
        "source": "Open-Meteo",
        "condition": WEATHER_CODES.get(weather_code, "Unknown"),
        "temperature_c": current.get("temperature_2m"),
        "humidity_percent": current.get("relative_humidity_2m"),
        "wind_speed_kmh": current.get("wind_speed_10m"),
        "observed_at": current.get("time"),
        "trend": _weather_trend(payload.get("hourly", {})),
    }


def get_live_air_quality():
    payload = fetch_json(
        "https://air-quality-api.open-meteo.com/v1/air-quality",
        {
            "latitude": SEOUL_LATITUDE,
            "longitude": SEOUL_LONGITUDE,
            "hourly": "pm10,pm2_5",
            "timezone": SEOUL_TIMEZONE,
            "forecast_days": 1,
        },
    )

    hourly = payload.get("hourly", {})
    current_index = _nearest_hour_index(hourly.get("time", []))
    pm25 = _hour_value(hourly, "pm2_5", current_index)
    pm10 = _hour_value(hourly, "pm10", current_index)

    return {
        "city": "Seoul",
        "source": "Open-Meteo Air Quality",
        "air_quality": _air_quality_label(pm25),
        "pm25": pm25,
        "pm10": pm10,
        "observed_at": _hour_value(hourly, "time", current_index),
        "trend": _pollution_trend(hourly),
    }


def _nearest_hour_index(times):
    if not times:
        return 0

    now = datetime.now().replace(minute=0, second=0, microsecond=0)
    formatted_now = now.strftime("%Y-%m-%dT%H:%M")

    if formatted_now in times:
        return times.index(formatted_now)

    return min(len(times) - 1, max(0, len(times) // 2))


def _hour_value(hourly, key, index):
    values = hourly.get(key, [])

    if not values or index >= len(values):
        return None

    return values[index]


def _air_quality_label(pm25):
    if pm25 is None:
        return "Unknown"

    if pm25 <= 15:
        return "Good"

    if pm25 <= 35:
        return "Moderate"

    return "Poor"


def _weather_trend(hourly):
    times = hourly.get("time", [])
    temperatures = hourly.get("temperature_2m", [])
    humidity = hourly.get("relative_humidity_2m", [])

    return [
        {
            "time": time.split("T")[-1],
            "temperature": temperatures[hour_index],
            "humidity": humidity[hour_index],
        }
        for hour_index, time in enumerate(times)
        if hour_index % 4 == 0
        and hour_index < len(temperatures)
        and hour_index < len(humidity)
    ]


def _pollution_trend(hourly):
    times = hourly.get("time", [])
    pm25_values = hourly.get("pm2_5", [])
    pm10_values = hourly.get("pm10", [])

    return [
        {
            "time": time.split("T")[-1],
            "pm25": pm25_values[hour_index],
            "pm10": pm10_values[hour_index],
        }
        for hour_index, time in enumerate(times)
        if hour_index % 4 == 0
        and hour_index < len(pm25_values)
        and hour_index < len(pm10_values)
    ]
