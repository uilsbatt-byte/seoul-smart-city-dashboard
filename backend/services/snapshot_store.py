from datetime import datetime, timedelta
from pathlib import Path
import json
import math
import sqlite3


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = PROJECT_ROOT / "data"
DB_PATH = DATA_DIR / "seoul_snapshots.sqlite"


def init_database():
    DATA_DIR.mkdir(exist_ok=True)

    with _connect() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS city_snapshots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                area TEXT NOT NULL,
                captured_at TEXT NOT NULL,
                avg_speed_kmh REAL,
                congestion_level TEXT,
                population_level TEXT,
                population_min INTEGER,
                population_max INTEGER,
                temperature_c REAL,
                humidity_percent REAL,
                wind_speed_kmh REAL,
                pm25 REAL,
                pm10 REAL,
                payload_json TEXT NOT NULL
            )
            """
        )
        connection.execute(
            "CREATE INDEX IF NOT EXISTS idx_city_snapshots_area_time "
            "ON city_snapshots(area, captured_at)"
        )


def save_snapshot(area, traffic=None, city_summary=None, weather=None, pollution=None):
    init_database()

    population = (city_summary or {}).get("population") or {}
    captured_at = datetime.now().isoformat(timespec="seconds")
    payload = {
        "traffic": traffic or {},
        "city_summary": city_summary or {},
        "weather": weather or {},
        "pollution": pollution or {},
    }

    record = {
        "area": area,
        "captured_at": captured_at,
        "avg_speed_kmh": _number((traffic or {}).get("avg_speed_kmh")),
        "congestion_level": (traffic or {}).get("congestion_level"),
        "population_level": population.get("level"),
        "population_min": _integer(population.get("min")),
        "population_max": _integer(population.get("max")),
        "temperature_c": _number((weather or {}).get("temperature_c")),
        "humidity_percent": _number((weather or {}).get("humidity_percent")),
        "wind_speed_kmh": _number((weather or {}).get("wind_speed_kmh")),
        "pm25": _number((pollution or {}).get("pm25")),
        "pm10": _number((pollution or {}).get("pm10")),
        "payload_json": json.dumps(payload, ensure_ascii=False),
    }

    with _connect() as connection:
        cursor = connection.execute(
            """
            INSERT INTO city_snapshots (
                area,
                captured_at,
                avg_speed_kmh,
                congestion_level,
                population_level,
                population_min,
                population_max,
                temperature_c,
                humidity_percent,
                wind_speed_kmh,
                pm25,
                pm10,
                payload_json
            )
            VALUES (
                :area,
                :captured_at,
                :avg_speed_kmh,
                :congestion_level,
                :population_level,
                :population_min,
                :population_max,
                :temperature_c,
                :humidity_percent,
                :wind_speed_kmh,
                :pm25,
                :pm10,
                :payload_json
            )
            """,
            record,
        )

    return {**record, "id": cursor.lastrowid}


def get_history(area, hours=24, limit=500):
    init_database()

    since = datetime.now() - timedelta(hours=hours)

    with _connect() as connection:
        rows = connection.execute(
            """
            SELECT
                id,
                area,
                captured_at,
                avg_speed_kmh,
                congestion_level,
                population_level,
                population_min,
                population_max,
                temperature_c,
                humidity_percent,
                wind_speed_kmh,
                pm25,
                pm10
            FROM city_snapshots
            WHERE area = ? AND captured_at >= ?
            ORDER BY captured_at ASC
            LIMIT ?
            """,
            (area, since.isoformat(timespec="seconds"), limit),
        ).fetchall()

    return [_row_to_dict(row) for row in rows]


def get_analytics_summary(area, hours=24):
    history = get_history(area, hours=hours)

    return {
        "area": area,
        "hours": hours,
        "sample_count": len(history),
        "hourly_congestion": _hourly_congestion(history),
        "traffic_trend": _traffic_trend(history),
        "peak_crowding_times": _peak_crowding_times(history),
        "pollution_trend": _pollution_trend(history),
        "weather_traffic_correlation": _weather_traffic_correlation(history),
        "predictions": _predictions(history),
        "latest_snapshot": history[-1] if history else None,
    }


def _connect():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def _row_to_dict(row):
    return {key: row[key] for key in row.keys()}


def _hourly_congestion(history):
    buckets = {}

    for row in history:
        speed = row.get("avg_speed_kmh")
        if speed is None:
            continue

        hour = row["captured_at"][11:13] + ":00"
        buckets.setdefault(hour, []).append(speed)

    return [
        {
            "time": hour,
            "avg_speed_kmh": round(sum(values) / len(values), 1),
            "congestion_score": round(_speed_to_congestion_score(sum(values) / len(values)), 1),
            "samples": len(values),
        }
        for hour, values in sorted(buckets.items())
    ]


def _traffic_trend(history):
    buckets = _hour_slots(["speed", "congestion"])

    for row in history:
        speed = row.get("avg_speed_kmh")

        if speed is None:
            continue

        bucket = _nearest_slot(row["captured_at"])
        buckets[bucket]["speed"].append(speed)
        buckets[bucket]["congestion"].append(_speed_to_congestion_score(speed))

    return [
        {
            "time": slot,
            "speed": _average_or_none(values.get("speed", [])),
            "congestion": _average_or_none(values.get("congestion", [])),
        }
        for slot, values in buckets.items()
    ]


def _peak_crowding_times(history):
    rows = [
        row
        for row in history
        if row.get("population_min") is not None and row.get("population_max") is not None
    ]

    ranked = sorted(
        rows,
        key=lambda row: ((row["population_min"] + row["population_max"]) / 2),
        reverse=True,
    )

    return [
        {
            "time": row["captured_at"][11:16],
            "captured_at": row["captured_at"],
            "population_midpoint": int((row["population_min"] + row["population_max"]) / 2),
            "population_level": row.get("population_level"),
        }
        for row in ranked[:5]
    ]


def _pollution_trend(history):
    buckets = _hour_slots(["pm25", "pm10"])

    for row in history:
        if row.get("pm25") is None and row.get("pm10") is None:
            continue

        bucket = _nearest_slot(row["captured_at"])
        if row.get("pm25") is not None:
            buckets[bucket]["pm25"].append(row.get("pm25"))

        if row.get("pm10") is not None:
            buckets[bucket]["pm10"].append(row.get("pm10"))

    return [
        {
            "time": slot,
            "pm25": _average_or_none(values.get("pm25", [])),
            "pm10": _average_or_none(values.get("pm10", [])),
        }
        for slot, values in buckets.items()
    ]


def _hour_slots(keys):
    return {
        f"{hour:02d}:00": {key: [] for key in keys}
        for hour in range(0, 24, 3)
    }


def _nearest_slot(captured_at):
    try:
        hour = int(captured_at[11:13])
    except (TypeError, ValueError):
        return "00:00"

    slot_hour = min(21, max(0, round(hour / 3) * 3))

    return f"{slot_hour:02d}:00"


def _average_or_none(values):
    if not values:
        return None

    return round(sum(values) / len(values), 1)


def _weather_traffic_correlation(history):
    pairs = [
        (row.get("temperature_c"), row.get("avg_speed_kmh"))
        for row in history
        if row.get("temperature_c") is not None and row.get("avg_speed_kmh") is not None
    ]

    if len(pairs) < 3:
        return {
            "value": None,
            "sample_count": len(pairs),
            "label": "Need at least 3 stored snapshots",
        }

    temperatures = [pair[0] for pair in pairs]
    speeds = [pair[1] for pair in pairs]
    correlation = _pearson_correlation(temperatures, speeds)

    return {
        "value": round(correlation, 3),
        "sample_count": len(pairs),
        "label": _correlation_label(correlation),
    }


def _predictions(history):
    return {
        "traffic_risk": _traffic_risk(history),
        "peak_crowding": _peak_crowding_prediction(history),
        "air_quality_risk": _air_quality_risk(history),
        "operations_recommendation": _operations_recommendation(history),
    }


def _traffic_risk(history):
    speeds = [
        row.get("avg_speed_kmh")
        for row in history[-6:]
        if row.get("avg_speed_kmh") is not None
    ]

    if not speeds:
        return {
            "level": "Unknown",
            "message": "Need stored traffic snapshots before estimating next-hour traffic risk.",
        }

    average_speed = sum(speeds) / len(speeds)

    if average_speed < 20:
        level = "High"
        message = "Traffic risk is high because recent speeds stayed below 20 km/h."
    elif average_speed < 32:
        level = "Medium"
        message = "Traffic risk is medium because recent speeds show slow movement."
    else:
        level = "Low"
        message = "Traffic risk is low because recent speeds are holding steady."

    return {
        "level": level,
        "message": message,
        "average_speed_kmh": round(average_speed, 1),
        "sample_count": len(speeds),
    }


def _peak_crowding_prediction(history):
    peaks = _peak_crowding_times(history)

    if not peaks:
        return {
            "level": "Unknown",
            "time": None,
            "message": "Need stored population snapshots before estimating peak crowding.",
        }

    peak = peaks[0]

    return {
        "level": peak.get("population_level") or "Unknown",
        "time": peak.get("time"),
        "population_midpoint": peak.get("population_midpoint"),
        "message": f"Peak crowding is most likely around {peak.get('time')}.",
    }


def _air_quality_risk(history):
    pollution_rows = [
        row
        for row in history[-6:]
        if row.get("pm25") is not None or row.get("pm10") is not None
    ]

    if not pollution_rows:
        return {
            "level": "Unknown",
            "message": "Need stored air-quality snapshots before estimating PM risk.",
        }

    latest = pollution_rows[-1]
    previous = pollution_rows[-2] if len(pollution_rows) > 1 else latest
    pm25 = latest.get("pm25") or 0
    pm10 = latest.get("pm10") or 0
    pm25_delta = pm25 - (previous.get("pm25") or pm25)

    if pm25 > 35 or pm10 > 80:
        level = "Poor"
    elif pm25 > 15 or pm10 > 40:
        level = "Moderate"
    else:
        level = "Good"

    direction = "rising" if pm25_delta > 0 else "stable or improving"

    return {
        "level": level,
        "message": f"Air quality risk is {level.lower()}; PM2.5 is {direction} compared with previous samples.",
        "pm25": pm25,
        "pm10": pm10,
        "pm25_delta": round(pm25_delta, 1),
    }


def _operations_recommendation(history):
    traffic = _traffic_risk(history)
    crowding = _peak_crowding_prediction(history)
    air = _air_quality_risk(history)
    actions = []

    if traffic.get("level") == "High":
        actions.append("monitor congested roads")
    if crowding.get("level") in ["붐빔", "매우 붐빔", "Crowded", "Very crowded"]:
        actions.append("prioritize pedestrian flow")
    if air.get("level") == "Poor":
        actions.append("flag air-quality exposure")

    if not actions:
        actions.append("continue normal monitoring")

    return {
        "level": _recommendation_level([traffic.get("level"), air.get("level")]),
        "message": "Operations recommendation: " + ", ".join(actions) + ".",
    }


def _recommendation_level(levels):
    if "High" in levels or "Poor" in levels:
        return "High"

    if "Medium" in levels or "Moderate" in levels:
        return "Medium"

    return "Low"


def _pearson_correlation(left_values, right_values):
    left_mean = sum(left_values) / len(left_values)
    right_mean = sum(right_values) / len(right_values)
    numerator = sum(
        (left - left_mean) * (right - right_mean)
        for left, right in zip(left_values, right_values)
    )
    left_variance = sum((left - left_mean) ** 2 for left in left_values)
    right_variance = sum((right - right_mean) ** 2 for right in right_values)
    denominator = math.sqrt(left_variance * right_variance)

    if denominator == 0:
        return 0

    return numerator / denominator


def _speed_to_congestion_score(speed):
    return max(0, min(100, 100 - (speed * 2)))


def _correlation_label(value):
    if abs(value) < 0.25:
        return "Weak relationship"

    if value > 0:
        return "Warmer weather aligns with faster traffic"

    return "Warmer weather aligns with slower traffic"


def _number(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _integer(value):
    try:
        return int(value)
    except (TypeError, ValueError):
        return None
