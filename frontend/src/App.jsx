import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const API_URL = "http://127.0.0.1:8001";
const DEFAULT_AREAS = [
  "강남역",
  "광화문·덕수궁",
  "홍대 관광특구",
  "명동 관광특구",
  "이태원 관광특구",
  "여의도",
  "서울역",
  "잠실종합운동장",
  "동대문 관광특구",
  "가로수길",
];

const AREA_LABELS = {
  "강남역": "Gangnam Station",
  "광화문·덕수궁": "Gwanghwamun & Deoksugung",
  "홍대 관광특구": "Hongdae Tourist Zone",
  "명동 관광특구": "Myeongdong Tourist Zone",
  "이태원 관광특구": "Itaewon Tourist Zone",
  "여의도": "Yeouido",
  "서울역": "Seoul Station",
  "잠실종합운동장": "Jamsil Sports Complex",
  "동대문 관광특구": "Dongdaemun Tourist Zone",
  "가로수길": "Garosu-gil",
};

const CROWDING_LABELS = {
  "여유": "Relaxed",
  "보통": "Normal",
  "약간 붐빔": "Slightly crowded",
  "붐빔": "Crowded",
  "매우 붐빔": "Very crowded",
};

const CROWDING_MESSAGES = {
  "여유": "Pedestrian movement is comfortable in this area.",
  "보통": "Pedestrian activity is normal in this area.",
  "약간 붐빔": "Some crowding is present, but movement is still manageable.",
  "붐빔": "Crowding is noticeable. Walking may require extra care.",
  "매우 붐빔": "Crowding is high. Pedestrian movement may be difficult.",
};

const CONGESTION_LABELS = {
  "정체": "Heavy congestion",
  "서행": "Slow traffic",
  "원활": "Smooth traffic",
  "보통": "Moderate traffic",
  High: "High congestion",
  Moderate: "Moderate traffic",
  Normal: "Normal traffic",
};

const ROAD_LABELS = {
  "사임당로": "Saimdang-ro",
  "서초대로": "Seocho-daero",
  "강남대로": "Gangnam-daero",
  "테헤란로": "Teheran-ro",
  "세종대로": "Sejong-daero",
  "종로": "Jongno",
  "을지로": "Eulji-ro",
  "마포대로": "Mapo-daero",
  "여의대로": "Yeoui-daero",
  "월드컵북로": "World Cup buk-ro",
  "한강대로": "Hangang-daero",
  "올림픽로": "Olympic-ro",
};

const INCIDENT_TYPE_LABELS = {
  A01: "Traffic accident",
  A02: "Vehicle breakdown",
  A03: "Weather event",
  A04: "Roadwork",
  A05: "Traffic control",
  A06: "Road obstacle",
  A07: "Disaster response",
  A08: "Public event",
  A09: "Emergency",
  A10: "Road restriction",
};

function hasKorean(value) {
  return /[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(String(value ?? ""));
}

function areaLabel(areaName) {
  return AREA_LABELS[areaName] || areaName || "Seoul area";
}

function congestionLabel(value) {
  return CONGESTION_LABELS[value] || value || "Loading";
}

function crowdingLabel(value) {
  return CROWDING_LABELS[value] || value || "Loading";
}

function crowdingMessage(value) {
  return CROWDING_MESSAGES[value] || "Waiting for Seoul Open Data...";
}

function roadLabel(roadName, index) {
  if (!roadName) {
    return `Road segment ${index + 1}`;
  }

  if (ROAD_LABELS[roadName]) {
    return ROAD_LABELS[roadName];
  }

  return hasKorean(roadName) ? `Road segment ${index + 1}` : roadName;
}

function stationLabel(station) {
  if (!station) {
    return "--";
  }

  if (!hasKorean(station.name)) {
    return station.name;
  }

  return `Bike station ${station.station_id || "nearby"}`;
}

function incidentTypeLabel(type) {
  return INCIDENT_TYPE_LABELS[type] || "Road alert";
}

function incidentSinceLabel(value) {
  if (!value || value.length !== 8) {
    return "Notice date unavailable";
  }

  return `Notice date ${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
}

function incidentMessageLabel(incident) {
  const type = incidentTypeLabel(incident.type);
  const id = incident.id ? ` Notice #${incident.id}.` : "";

  return `Seoul still includes this ${type.toLowerCase()} in the active road feed.${id}`;
}

function incidentActionLabel(incident) {
  const type = incidentTypeLabel(incident.type);

  if (type === "Roadwork") {
    return "Expect slower movement near affected roads.";
  }

  if (type === "Road restriction" || type === "Traffic control") {
    return "Check traffic flow before sending vehicles through this area.";
  }

  if (type === "Traffic accident" || type === "Vehicle breakdown") {
    return "Monitor road speed and nearby congestion.";
  }

  return "Keep this area under normal operations watch.";
}

function IncidentSummaryPanel({ incidents, error, compact = false }) {
  const activeIncidents = incidents?.incidents ?? [];
  const activeCount = incidents?.active_count ?? activeIncidents.length;
  const visibleIncidents = activeIncidents.slice(0, compact ? 2 : 6);
  const hasIncidents = activeIncidents.length > 0;

  return (
    <section style={styles.incidentPanel}>
      <div>
        <p style={styles.eyebrow}>Road alerts</p>
        <h2 style={styles.mapTitle}>What Needs Attention?</h2>
        <p style={styles.mapText}>
          These are active road notices from Seoul Open Data. The date is the notice date, so use it as context rather than a guaranteed construction start date.
        </p>
      </div>
      <div className="incident-summary-grid" style={styles.incidentSummaryGrid}>
        <div style={styles.incidentSummaryCard}>
          <span style={styles.commandLabel}>Active notices</span>
          <strong style={styles.insightValue}>{formatValue(activeCount, "--")}</strong>
          <span style={styles.insightCaption}>Currently listed by Seoul traffic operations.</span>
        </div>
        <div style={styles.incidentSummaryCard}>
          <span style={styles.commandLabel}>Operations meaning</span>
          <strong style={styles.incidentPlainValue}>{hasIncidents ? "Watch nearby traffic" : "Normal watch"}</strong>
          <span style={styles.insightCaption}>
            {hasIncidents ? "Use these notices together with live speed and crowding data." : "No road notices are currently loaded."}
          </span>
        </div>
      </div>
      <div style={styles.incidentList}>
        {visibleIncidents.map((incident) => (
          <article key={incident.id || incident.message} style={styles.incidentItem}>
            <div style={styles.incidentTitleRow}>
              <strong style={styles.incidentTitle}>{incidentTypeLabel(incident.type)}</strong>
              <span style={styles.incidentBadge}>{incidentSinceLabel(incident.occurred_date)}</span>
            </div>
            <p style={styles.incidentText}>{incidentActionLabel(incident)}</p>
            <p style={styles.incidentMeta}>{incidentMessageLabel(incident)}</p>
          </article>
        ))}
        {!hasIncidents && (
          <span style={styles.emptyText}>{error || "No active road notices loaded."}</span>
        )}
      </div>
    </section>
  );
}

function OperationsMap({ area, transport, incidents, trafficHotspots }) {
  const bikeStations = transport?.top_bike_stations ?? [];
  const activeIncidents = incidents?.incidents ?? [];
  const totalBikes = transport?.bike_stations_available ?? 0;
  const bikeMarkers = bikeStations.slice(0, 4).map((station) => ({
    id: station.station_id,
    type: "Bike",
    label: `${stationLabel(station)} · ${station.available_bikes} bikes`,
    color: "#22c55e",
  }));
  const incidentMarkers = activeIncidents.slice(0, 4).map((incident, index) => ({
    id: `alert-${incident.id || index}`,
    type: "Alert",
    label: `${incidentTypeLabel(incident.type)} · ${incidentSinceLabel(incident.occurred_date)}`,
    color: "#f97316",
  }));
  const hotspotMarkers = trafficHotspots.slice(0, 3).map((road, index) => {
    return {
      id: `${road}-${index}`,
      type: "Road",
      label: roadLabel(road, index),
      color: "#ef4444",
    };
  });
  const liveItems = [
    { id: "selected-area", type: "Area", label: areaLabel(area), color: "#38bdf8" },
    ...bikeMarkers,
    ...hotspotMarkers,
    ...incidentMarkers,
  ];
  const watchLevel = activeIncidents.length > 0 || trafficHotspots.length > 0 ? "Monitor closely" : "Normal watch";
  const bikeMessage = bikeStations.length
    ? `${totalBikes} bikes available across ${transport?.bike_station_count ?? bikeStations.length} nearby stations.`
    : "Bike station data is still loading.";
  const roadMessage = trafficHotspots.length
    ? `${trafficHotspots.length} road hotspot${trafficHotspots.length === 1 ? "" : "s"} found near this area.`
    : "No road hotspots are currently listed.";
  const alertMessage = activeIncidents.length
    ? `${activeIncidents.length} active road notice${activeIncidents.length === 1 ? "" : "s"} from Seoul Open Data.`
    : "No active road alerts loaded.";

  return (
    <section className="map-panel" style={styles.mapPanel}>
      <div style={styles.mapCopy}>
        <p style={styles.eyebrow}>Area snapshot</p>
        <h2 style={styles.mapTitle}>{areaLabel(area)} Status</h2>
        <p style={styles.mapText}>A simple summary of the live transport, road, and alert data near the selected Seoul area.</p>
        <strong style={styles.watchBadge}>{watchLevel}</strong>
      </div>
      <div className="status-grid" style={styles.statusGrid}>
        <div style={styles.statusTile}>
          <span style={{ ...styles.legendDot, background: "#38bdf8" }} />
          <span style={styles.statusTileLabel}>Selected area</span>
          <strong style={styles.statusTileValue}>{areaLabel(area)}</strong>
        </div>
        <div style={styles.statusTile}>
          <span style={{ ...styles.legendDot, background: "#22c55e" }} />
          <span style={styles.statusTileLabel}>Bike availability</span>
          <strong style={styles.statusTileValue}>{bikeMessage}</strong>
        </div>
        <div style={styles.statusTile}>
          <span style={{ ...styles.legendDot, background: "#ef4444" }} />
          <span style={styles.statusTileLabel}>Road hotspots</span>
          <strong style={styles.statusTileValue}>{roadMessage}</strong>
        </div>
        <div style={styles.statusTile}>
          <span style={{ ...styles.legendDot, background: "#f97316" }} />
          <span style={styles.statusTileLabel}>Road alerts</span>
          <strong style={styles.statusTileValue}>{alertMessage}</strong>
        </div>
      </div>
      <div style={styles.markerList}>
        <strong style={styles.markerListHeading}>Live Details</strong>
        {liveItems.map((marker) => (
          <div key={`legend-${marker.id}`} style={styles.markerListItem}>
            <span style={{ ...styles.legendDot, background: marker.color }} />
            <span>
              <strong>{marker.type}</strong>
              <span style={styles.markerListText}>{marker.label}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function getTrafficStatus(data) {
  if (!data) {
    return { label: "Loading", color: "#94a3b8" };
  }

  if (data.congestion_level === "High") {
    return { label: "High congestion", color: "#ef4444" };
  }

  if (data.congestion_level === "Moderate") {
    return { label: "Moderate flow", color: "#facc15" };
  }

  return { label: "Normal flow", color: "#22c55e" };
}

function getPollutionStatus(data) {
  if (!data) {
    return { label: "Loading", color: "#94a3b8" };
  }

  if (data.air_quality === "Unavailable" || data.air_quality === "Unknown") {
    return { label: data.air_quality, color: "#94a3b8" };
  }

  if (data.air_quality === "Moderate") {
    return { label: "Moderate air quality", color: "#facc15" };
  }

  if (data.air_quality === "Poor") {
    return { label: "Poor air quality", color: "#ef4444" };
  }

  return { label: "Clean air", color: "#22c55e" };
}

function getWeatherStatus(data) {
  if (!data) {
    return { label: "Loading", color: "#94a3b8" };
  }

  if (data.condition === "Clear") {
    return { label: "Clear conditions", color: "#38bdf8" };
  }

  return { label: data.condition, color: "#facc15" };
}

function getTransportStatus(data) {
  if (!data) {
    return { label: "Loading", color: "#94a3b8" };
  }

  if (data.data_mode === "live") {
    return { label: "Live bike data", color: "#22c55e" };
  }

  return { label: formatValue(data.subway_status, "Unavailable"), color: "#facc15" };
}

function formatValue(value, fallback = "Loading") {
  return value === null || value === undefined || value === "" ? fallback : value;
}

function MetricCard({ title, emoji, status, primary, primaryLabel, details = [], error }) {
  return (
    <section style={{ ...styles.card, borderColor: status.color }}>
      <div style={{ ...styles.cardAccent, background: status.color }} />
      <div style={styles.cardHeader}>
        <h2 style={styles.cardTitle}>
          {emoji} {title}
        </h2>
        <span style={{ ...styles.statusDot, background: status.color }} />
      </div>
      <p style={{ ...styles.statusLabel, color: status.color }}>{status.label}</p>
      {error && <p style={styles.errorText}>{error}</p>}
      <div style={styles.primaryMetric}>
        <strong style={styles.primaryValue}>{primary}</strong>
        <span style={styles.primaryLabel}>{primaryLabel}</span>
      </div>
      <dl style={styles.detailList}>
        {details.map((detail) => (
          <div key={detail.label} style={styles.detailRow}>
            <dt style={styles.detailLabel}>{detail.label}</dt>
            <dd style={styles.detailValue}>{detail.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function PredictionCard({ title, level, message, detail }) {
  const color = level === "High" || level === "Poor"
    ? "#ef4444"
    : level === "Medium" || level === "Moderate"
      ? "#facc15"
      : "#22c55e";

  return (
    <section style={{ ...styles.insightCard, borderColor: color }}>
      <span style={styles.commandLabel}>{title}</span>
      <strong style={{ ...styles.insightValue, color }}>{level || "Unknown"}</strong>
      <span style={styles.insightCaption}>{message || "Waiting for more stored samples."}</span>
      {detail && <span style={styles.predictionDetail}>{detail}</span>}
    </section>
  );
}

function trendCoverage(trend, keys) {
  const points = trend ?? [];
  const filled = points.filter((point) => keys.some((key) => point?.[key] !== null && point?.[key] !== undefined));
  const times = filled.map((point) => point.time).filter(Boolean);

  return {
    filled: filled.length,
    total: points.length,
    first: times[0],
    last: times[times.length - 1],
  };
}

function coverageLabel(coverage) {
  if (!coverage.total) {
    return "Waiting for trend data";
  }

  if (!coverage.filled) {
    return `0/${coverage.total} time slots collected`;
  }

  return `${coverage.filled}/${coverage.total} time slots collected · ${coverage.first}-${coverage.last}`;
}

function collectedTrendData(trend, keys) {
  return (trend ?? []).filter((point) => keys.some((key) => point?.[key] !== null && point?.[key] !== undefined));
}

function ChartPanel({ title, children }) {
  const boxRef = useRef(null);
  const [chartWidth, setChartWidth] = useState(0);

  useEffect(() => {
    let frameId = null;

    function updateWidth() {
      if (frameId) {
        cancelAnimationFrame(frameId);
      }

      frameId = requestAnimationFrame(() => {
        const nextWidth = boxRef.current?.clientWidth ?? 0;
        setChartWidth(Math.max(240, Math.floor(nextWidth)));
      });
    }

    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    const chartBox = boxRef.current;

    if (chartBox) {
      observer.observe(chartBox);
    }

    return () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
      }

      observer.disconnect();
    };
  }, []);

  return (
    <section style={styles.chartPanel}>
      <h2 style={styles.chartTitle}>{title}</h2>
      <div ref={boxRef} style={styles.chartBox}>
        {chartWidth > 0 && children(chartWidth)}
      </div>
    </section>
  );
}

function App() {
  const [area, setArea] = useState("강남역");
  const [traffic, setTraffic] = useState(null);
  const [citySummary, setCitySummary] = useState(null);
  const [weather, setWeather] = useState(null);
  const [pollution, setPollution] = useState(null);
  const [transport, setTransport] = useState(null);
  const [incidents, setIncidents] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [areas, setAreas] = useState(DEFAULT_AREAS);
  const [errors, setErrors] = useState({});
  const [lastUpdated, setLastUpdated] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");

  function handleAreaChange(nextArea) {
    setArea(nextArea);
    setTraffic(null);
    setCitySummary(null);
    setAnalytics(null);
  }

  useEffect(() => {
    const requestConfig = { timeout: 10000 };

    async function fetchData() {
      const encodedArea = encodeURIComponent(area);
      const [
        trafficRes,
        citySummaryRes,
        weatherRes,
        pollutionRes,
        transportRes,
        analyticsRes,
        incidentsRes,
        areasRes,
      ] = await Promise.allSettled([
        axios.get(`${API_URL}/traffic?area=${encodedArea}`, requestConfig),
        axios.get(`${API_URL}/citydata/summary?area=${encodedArea}`, requestConfig),
        axios.get(`${API_URL}/weather`, requestConfig),
        axios.get(`${API_URL}/pollution`, requestConfig),
        axios.get(`${API_URL}/transport?area=${encodedArea}`, requestConfig),
        axios.get(`${API_URL}/analytics/summary?area=${encodedArea}&hours=24`, requestConfig),
        axios.get(`${API_URL}/incidents?limit=5`, requestConfig),
        axios.get(`${API_URL}/areas`, requestConfig),
      ]);

      const nextErrors = {};

      if (trafficRes.status === "fulfilled") setTraffic(trafficRes.value.data);
      else nextErrors.traffic = "Traffic API unavailable";

      if (citySummaryRes.status === "fulfilled") setCitySummary(citySummaryRes.value.data);
      else nextErrors.citySummary = "City summary unavailable";

      if (weatherRes.status === "fulfilled") setWeather(weatherRes.value.data);
      else nextErrors.weather = "Weather API unavailable";

      if (pollutionRes.status === "fulfilled") setPollution(pollutionRes.value.data);
      else nextErrors.pollution = "Air quality API unavailable";

      if (transportRes.status === "fulfilled") setTransport(transportRes.value.data);
      else nextErrors.transport = "Transport API unavailable";

      if (analyticsRes.status === "fulfilled") setAnalytics(analyticsRes.value.data);
      else nextErrors.analytics = "Analytics history unavailable";

      if (incidentsRes.status === "fulfilled") setIncidents(incidentsRes.value.data);
      else nextErrors.incidents = "Incident API unavailable";

      if (areasRes.status === "fulfilled" && areasRes.value.data?.areas?.length) {
        setAreas(areasRes.value.data.areas);
      }

      setErrors(nextErrors);
      setLastUpdated(new Date());
    }

    fetchData();
    const refreshTimer = setInterval(fetchData, 5000);

    return () => clearInterval(refreshTimer);
  }, [area]);

  const trafficTrend = useMemo(() => {
    if (analytics?.traffic_trend?.length) {
      return analytics.traffic_trend;
    }

    if (analytics?.hourly_congestion?.length) {
      return analytics.hourly_congestion.map((item) => ({
        time: item.time,
        speed: item.avg_speed_kmh,
        congestion: item.congestion_score,
      }));
    }

    const currentSpeed = traffic?.avg_speed_kmh ?? 32;

    return [
      { time: "06:00", speed: currentSpeed + 10, congestion: 28 },
      { time: "09:00", speed: currentSpeed - 4, congestion: 62 },
      { time: "12:00", speed: currentSpeed + 3, congestion: 44 },
      { time: "15:00", speed: currentSpeed + 1, congestion: 48 },
      { time: "18:00", speed: currentSpeed - 7, congestion: 74 },
      { time: "21:00", speed: currentSpeed + 8, congestion: 34 },
    ];
  }, [analytics, traffic]);

  const trafficHotspots = traffic?.hotspots?.filter(Boolean)?.slice(0, 5) ?? [];
  const population = citySummary?.population;

  const pollutionTrend = useMemo(() => {
    if (analytics?.pollution_trend?.length) {
      return analytics.pollution_trend;
    }

    if (pollution?.trend?.length) {
      return pollution.trend;
    }

    const pm25 = pollution?.pm25 ?? 18;
    const pm10 = pollution?.pm10 ?? 42;

    return [
      { time: "06:00", pm25: pm25 - 5, pm10: pm10 - 8 },
      { time: "09:00", pm25: pm25 + 2, pm10: pm10 + 4 },
      { time: "12:00", pm25: pm25 + 5, pm10: pm10 + 8 },
      { time: "15:00", pm25: pm25 + 3, pm10: pm10 + 5 },
      { time: "18:00", pm25: pm25 + 7, pm10: pm10 + 10 },
      { time: "21:00", pm25: pm25, pm10 },
    ];
  }, [analytics, pollution]);

  const peakCrowding = analytics?.peak_crowding_times?.[0];
  const correlation = analytics?.weather_traffic_correlation;
  const analyticsReady = (analytics?.sample_count ?? 0) > 0;
  const nearestBikeStation = transport?.nearest_bike_station;
  const subway = transport?.public_transport?.subway;
  const bus = transport?.public_transport?.bus;
  const predictions = analytics?.predictions || {};
  const populationRange = population?.min && population?.max
    ? `${population.min.toLocaleString()}-${population.max.toLocaleString()}`
    : "--";

  const weatherTrend = useMemo(() => {
    if (weather?.trend?.length) {
      return weather.trend;
    }

    const temperature = weather?.temperature_c ?? 22;
    const humidity = weather?.humidity_percent ?? 55;

    return [
      { time: "06:00", temperature: temperature - 4, humidity: humidity + 8 },
      { time: "09:00", temperature: temperature - 1, humidity: humidity + 3 },
      { time: "12:00", temperature: temperature + 3, humidity: humidity - 6 },
      { time: "15:00", temperature: temperature + 5, humidity: humidity - 9 },
      { time: "18:00", temperature: temperature + 1, humidity: humidity - 2 },
      { time: "21:00", temperature, humidity },
    ];
  }, [weather]);
  const trafficCoverage = trendCoverage(trafficTrend, ["speed", "congestion"]);
  const pollutionCoverage = trendCoverage(pollutionTrend, ["pm25", "pm10"]);
  const trafficChartData = collectedTrendData(trafficTrend, ["speed", "congestion"]);
  const pollutionChartData = collectedTrendData(pollutionTrend, ["pm25", "pm10"]);
  const historyCoverageNote = analyticsReady
    ? `This 24-hour window has ${analytics.sample_count} stored snapshots for ${areaLabel(area)}. The charts below show only the hours that have collected data.`
    : "Historical charts fill in after the backend collects SQLite snapshots.";

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div style={styles.headerCopy}>
          <p style={styles.eyebrow}>Live city operations</p>
          <h1 style={styles.title}>Seoul Smart City Dashboard</h1>
          <p style={styles.subtitle}>Real-time traffic, crowding, weather, air quality, bike access, and road alerts.</p>
          <div style={styles.heroStats}>
            <span style={styles.heroStat}><strong>{areaLabel(area)}</strong> selected</span>
            <span style={styles.heroStat}><strong>{populationRange}</strong> people</span>
            <span style={styles.heroStat}><strong>{formatValue(traffic?.avg_speed_kmh, "--")}</strong> km/h traffic</span>
          </div>
        </div>
        <div className="header-controls" style={styles.headerControls}>
          <p style={styles.controlLabel}>Area</p>
          <div className="area-controls" style={styles.areaControls}>
            {areas.map((areaName) => (
              <button
                key={areaName}
                type="button"
                onClick={() => handleAreaChange(areaName)}
                style={areaName === area ? styles.areaButtonActive : styles.areaButton}
              >
                {areaLabel(areaName)}
              </button>
            ))}
          </div>
          <div style={styles.refreshPill}>
            <span style={styles.liveDot} />
            <strong>Live</strong>
            <span>5s refresh</span>
            {lastUpdated && (
              <span style={styles.updatedText}>
                Last updated {lastUpdated.toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>
      </header>

      <section className="command-strip" style={styles.commandStrip}>
        <div style={styles.commandItem}>
          <span style={styles.commandLabel}>Stored snapshots</span>
          <strong style={styles.commandValue}>{analytics?.sample_count ?? 0}</strong>
        </div>
        <div style={styles.commandItem}>
          <span style={styles.commandLabel}>Peak crowding</span>
          <strong style={styles.commandValue}>
            {peakCrowding ? `${peakCrowding.time} · ${peakCrowding.population_midpoint.toLocaleString()}` : "Collecting"}
          </strong>
        </div>
        <div style={styles.commandItem}>
          <span style={styles.commandLabel}>Weather vs traffic</span>
          <strong style={styles.commandValue}>
            {correlation?.value === null || correlation?.value === undefined ? "More samples needed" : correlation.value}
          </strong>
        </div>
        <div style={styles.commandItem}>
          <span style={styles.commandLabel}>History mode</span>
          <strong style={styles.commandValue}>{analyticsReady ? "SQLite analytics" : "Live fallback"}</strong>
        </div>
        <div style={styles.commandItem}>
          <span style={styles.commandLabel}>City incidents</span>
          <strong style={styles.commandValue}>{incidents?.active_count ?? "Loading"}</strong>
        </div>
      </section>

      <nav style={styles.tabBar} aria-label="Dashboard sections">
        {[
          { id: "overview", label: "Live Overview" },
          { id: "transport", label: "Transport" },
          { id: "incidents", label: "Incidents" },
          { id: "analytics", label: "Historical Analytics" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            style={activeTab === tab.id ? styles.tabButtonActive : styles.tabButton}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === "overview" && (
        <>
      <div className="cards-grid" style={styles.cards}>
        <MetricCard
          title="Traffic"
          emoji="🚗"
          status={getTrafficStatus(traffic)}
          primary={`${formatValue(traffic?.avg_speed_kmh, "--")} km/h`}
          primaryLabel="Average road speed"
          error={errors.traffic}
          details={[
            { label: "Area", value: areaLabel(traffic?.area || area) },
            { label: "Congestion", value: congestionLabel(traffic?.raw_congestion ?? traffic?.congestion_level) },
            { label: "Observed", value: formatValue(traffic?.observed_at) },
            { label: "Source", value: formatValue(traffic?.source) },
          ]}
        />
        <MetricCard
          title="Weather"
          emoji="🌦"
          status={getWeatherStatus(weather)}
          primary={`${formatValue(weather?.temperature_c, "--")} °C`}
          primaryLabel={formatValue(weather?.condition, "Current weather")}
          error={errors.weather || weather?.message}
          details={[
            { label: "Humidity", value: `${formatValue(weather?.humidity_percent, "--")} %` },
            { label: "Wind", value: `${formatValue(weather?.wind_speed_kmh, "--")} km/h` },
            { label: "Observed", value: formatValue(weather?.observed_at) },
            { label: "Source", value: formatValue(weather?.source) },
          ]}
        />
        <MetricCard
          title="Pollution"
          emoji="🌫"
          status={getPollutionStatus(pollution)}
          primary={`${formatValue(pollution?.pm25, "--")} PM2.5`}
          primaryLabel="Fine particles"
          error={errors.pollution || pollution?.message}
          details={[
            { label: "PM10", value: formatValue(pollution?.pm10, "--") },
            { label: "Air quality", value: formatValue(pollution?.air_quality) },
            { label: "Observed", value: formatValue(pollution?.observed_at) },
            { label: "Source", value: formatValue(pollution?.source) },
          ]}
        />
        <MetricCard
          title="Transport"
          emoji="🚲"
          status={getTransportStatus(transport)}
          primary={`${formatValue(transport?.bike_stations_available, "--")} bikes`}
          primaryLabel={`${formatValue(transport?.bike_station_count, "--")} nearby Ttareungi stations`}
          error={errors.transport || transport?.message}
          details={[
            { label: "Availability", value: `${formatValue(transport?.bike_availability_percent, "--")} %` },
            { label: "Nearest", value: stationLabel(nearestBikeStation) },
            { label: "Distance", value: nearestBikeStation ? `${nearestBikeStation.distance_km} km` : "--" },
            { label: "Source", value: formatValue(transport?.source) },
          ]}
        />
      </div>

      <section className="operational-grid" style={styles.operationalGrid}>
        <div style={styles.operationsPanel}>
          <div>
            <p style={styles.eyebrow}>{areaLabel(area)} live area</p>
            <h2 style={styles.mapTitle}>Population & Road Operations</h2>
            <p style={styles.mapText}>
              Seoul Open Data reports {crowdingLabel(formatValue(population?.level, "loading"))} crowding near {areaLabel(area)}.
              Estimated live population is {populationRange}.
            </p>
          </div>
          <div style={styles.hotspotPanel}>
            <h3 style={styles.panelTitle}>Road Hotspots</h3>
            <div style={styles.hotspotList}>
              {trafficHotspots.length > 0 ? (
                trafficHotspots.map((road, index) => (
                  <span key={`${road}-${index}`} style={styles.hotspotPill}>
                    {roadLabel(road, index)}
                  </span>
                ))
              ) : (
                <span style={styles.emptyText}>Loading road segments...</span>
              )}
            </div>
            <p style={styles.panelNote}>{crowdingMessage(population?.level)}</p>
          </div>
        </div>

        <IncidentSummaryPanel incidents={incidents} error={errors.incidents} compact />
      </section>

      <OperationsMap
        area={area}
        transport={transport}
        incidents={incidents}
        trafficHotspots={trafficHotspots}
      />
        </>
      )}

      {activeTab === "transport" && (
        <>
          <section style={styles.sectionIntro}>
            <p style={styles.eyebrow}>Transport network</p>
            <h2 style={styles.mapTitle}>Live Ttareungi Availability</h2>
            <p style={styles.mapText}>
              Nearby bike-station availability is matched to {areaLabel(area)} using live Seoul Open Data.
            </p>
          </section>
          <div className="cards-grid" style={styles.cards}>
            <MetricCard
              title="Transport"
              emoji="🚲"
              status={getTransportStatus(transport)}
              primary={`${formatValue(transport?.bike_stations_available, "--")} bikes`}
              primaryLabel={`${formatValue(transport?.bike_station_count, "--")} nearby Ttareungi stations`}
              error={errors.transport || transport?.message}
              details={[
                { label: "Availability", value: `${formatValue(transport?.bike_availability_percent, "--")} %` },
                { label: "Nearest", value: stationLabel(nearestBikeStation) },
                { label: "Distance", value: nearestBikeStation ? `${nearestBikeStation.distance_km} km` : "--" },
                { label: "Source", value: formatValue(transport?.source) },
              ]}
            />
            <section style={styles.chartPanel}>
              <h2 style={styles.chartTitle}>Nearest Bike Stations</h2>
              <div style={styles.transportList}>
                {(transport?.top_bike_stations ?? []).slice(0, 6).map((station) => (
                  <div key={station.station_id} style={styles.transportRow}>
                    <span>{stationLabel(station)}</span>
                    <strong>{station.available_bikes} bikes · {station.distance_km} km</strong>
                  </div>
                ))}
              </div>
            </section>
            <section style={styles.chartPanel}>
              <h2 style={styles.chartTitle}>Public Transport</h2>
              <p style={styles.mapText}>
                Subway and bus activity near {areaLabel(area)} from Seoul CITYDATA.
              </p>
              <div style={styles.transportList}>
                {(subway?.stations ?? []).slice(0, 4).map((station, stationIndex) => (
                  <div key={`${station.name}-${stationIndex}`} style={styles.transportRow}>
                    <span>{station.name} · {station.line}</span>
                    <strong>{station.arrivals?.[0]?.arrival || "Arrival unavailable"}</strong>
                  </div>
                ))}
                {(bus?.stops ?? []).slice(0, 3).map((stop, index) => (
                  <div key={`${stop.station_id}-${index}`} style={styles.transportRow}>
                    <span>{stop.name}</span>
                    <strong>ARS {stop.ars_id || "--"}</strong>
                  </div>
                ))}
                {(!subway?.stations?.length && !bus?.stops?.length) && (
                  <span style={styles.emptyText}>No public-transport records loaded.</span>
                )}
              </div>
            </section>
            <section style={styles.chartPanel}>
              <h2 style={styles.chartTitle}>Transit Passenger Flow</h2>
              <div style={styles.transportList}>
                <div style={styles.transportRow}>
                  <span>Subway boarding, last 30 min</span>
                  <strong>{subway?.population?.boarding_30_min || "--"}</strong>
                </div>
                <div style={styles.transportRow}>
                  <span>Subway alighting, last 30 min</span>
                  <strong>{subway?.population?.alighting_30_min || "--"}</strong>
                </div>
                <div style={styles.transportRow}>
                  <span>Bus boarding, last 30 min</span>
                  <strong>{bus?.population?.boarding_30_min || "--"}</strong>
                </div>
                <div style={styles.transportRow}>
                  <span>Bus alighting, last 30 min</span>
                  <strong>{bus?.population?.alighting_30_min || "--"}</strong>
                </div>
              </div>
            </section>
          </div>
          <OperationsMap
            area={area}
            transport={transport}
            incidents={incidents}
            trafficHotspots={trafficHotspots}
          />
        </>
      )}

      {activeTab === "incidents" && (
        <>
          <section style={styles.sectionIntro}>
            <p style={styles.eyebrow}>Incidents & alerts</p>
            <h2 style={styles.mapTitle}>Active Seoul Road Alerts</h2>
            <p style={styles.mapText}>
              This page translates the Seoul road-notice feed into plain operations guidance.
            </p>
          </section>
          <IncidentSummaryPanel incidents={incidents} error={errors.incidents} />
          <OperationsMap
            area={area}
            transport={transport}
            incidents={incidents}
            trafficHotspots={trafficHotspots}
          />
        </>
      )}

      {activeTab === "analytics" && (
        <>
      <section style={styles.sectionIntro}>
        <p style={styles.eyebrow}>Prediction layer</p>
        <h2 style={styles.mapTitle}>Next-hour Operations Forecast</h2>
        <p style={styles.mapText}>
          Prediction cards use recent SQLite snapshots to estimate traffic, crowding, air quality, and operational priority.
        </p>
      </section>
      <section className="coverage-panel" style={styles.coveragePanel}>
        <div>
          <p style={styles.eyebrow}>History coverage</p>
          <h3 style={styles.coverageTitle}>The chart uses collected hours only, so it fills the visible graph area.</h3>
          <p style={styles.coverageText}>{historyCoverageNote}</p>
        </div>
        <div style={styles.coverageStats}>
          <span style={styles.coveragePill}>Traffic: {coverageLabel(trafficCoverage)}</span>
          <span style={styles.coveragePill}>Pollution: {coverageLabel(pollutionCoverage)}</span>
        </div>
      </section>
      <div style={styles.predictionGrid}>
        <PredictionCard
          title="Next-hour traffic risk"
          level={predictions.traffic_risk?.level}
          message={predictions.traffic_risk?.message}
          detail={predictions.traffic_risk?.average_speed_kmh ? `${predictions.traffic_risk.average_speed_kmh} km/h recent average` : null}
        />
        <PredictionCard
          title="Likely peak crowding"
          level={crowdingLabel(predictions.peak_crowding?.level)}
          message={predictions.peak_crowding?.message}
          detail={predictions.peak_crowding?.population_midpoint ? `${predictions.peak_crowding.population_midpoint.toLocaleString()} estimated people` : null}
        />
        <PredictionCard
          title="Air quality risk"
          level={predictions.air_quality_risk?.level}
          message={predictions.air_quality_risk?.message}
          detail={predictions.air_quality_risk?.pm25 ? `PM2.5 ${predictions.air_quality_risk.pm25} · PM10 ${predictions.air_quality_risk.pm10}` : null}
        />
        <PredictionCard
          title="Operations recommendation"
          level={predictions.operations_recommendation?.level}
          message={predictions.operations_recommendation?.message}
        />
      </div>
      <div className="charts-grid" style={styles.charts}>
        <ChartPanel title="Traffic Trend">
          {(chartWidth) => (
            <>
              <p style={styles.chartNote}>{coverageLabel(trafficCoverage)}</p>
              <AreaChart data={trafficChartData} width={chartWidth} height={236}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={styles.tooltip} />
                <Area
                  type="monotone"
                  dataKey="speed"
                  name="Avg speed km/h"
                  stroke="#38bdf8"
                  fill="#0ea5e9"
                  fillOpacity={0.25}
                />
                <Area
                  type="monotone"
                  dataKey="congestion"
                  name="Congestion score"
                  stroke="#f97316"
                  fill="#f97316"
                  fillOpacity={0.14}
                />
              </AreaChart>
            </>
          )}
        </ChartPanel>

        <ChartPanel title="Pollution Trend">
          {(chartWidth) => (
            <>
              <p style={styles.chartNote}>{coverageLabel(pollutionCoverage)}</p>
              <LineChart data={pollutionChartData} width={chartWidth} height={236}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={styles.tooltip} />
                <Line type="monotone" dataKey="pm25" name="PM2.5" stroke="#f97316" strokeWidth={3} />
                <Line type="monotone" dataKey="pm10" name="PM10" stroke="#facc15" strokeWidth={3} />
              </LineChart>
            </>
          )}
        </ChartPanel>

        <ChartPanel title="Weather Trend">
          {(chartWidth) => (
            <>
              <p style={styles.chartNote}>Open-Meteo trend, not stored SQLite history.</p>
              <LineChart data={weatherTrend} width={chartWidth} height={236}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={styles.tooltip} />
                <Line
                  type="monotone"
                  dataKey="temperature"
                  name="Temperature C"
                  stroke="#22c55e"
                  strokeWidth={3}
                />
                <Line type="monotone" dataKey="humidity" name="Humidity %" stroke="#a78bfa" strokeWidth={3} />
              </LineChart>
            </>
          )}
        </ChartPanel>
      </div>

      <section style={styles.analyticsPanel}>
        <div>
          <p style={styles.eyebrow}>Historical analysis</p>
          <h2 style={styles.mapTitle}>24-hour Big Data Window</h2>
          <p style={styles.mapText}>
            Recent stored observations compare traffic speed, crowding, air quality, and weather for {areaLabel(area)}.
          </p>
        </div>
        <div style={styles.insightGrid}>
          {(analytics?.peak_crowding_times ?? []).slice(0, 3).map((item) => (
            <div key={item.captured_at} style={styles.insightCard}>
              <span style={styles.commandLabel}>{item.time}</span>
              <strong style={styles.insightValue}>{item.population_midpoint.toLocaleString()}</strong>
              <span style={styles.insightCaption}>{crowdingLabel(item.population_level) || "Crowding sample"}</span>
            </div>
          ))}
          {(!analytics?.peak_crowding_times || analytics.peak_crowding_times.length === 0) && (
            <div style={styles.insightCard}>
              <span style={styles.commandLabel}>Waiting</span>
              <strong style={styles.insightValue}>No stored peaks yet</strong>
              <span style={styles.insightCaption}>{errors.analytics || "Snapshots will appear after collection."}</span>
            </div>
          )}
          <div style={styles.insightCard}>
            <span style={styles.commandLabel}>Correlation</span>
            <strong style={styles.insightValue}>
              {correlation?.value === null || correlation?.value === undefined ? "--" : correlation.value}
            </strong>
            <span style={styles.insightCaption}>{correlation?.label || "Waiting for stored samples"}</span>
          </div>
        </div>
      </section>
        </>
      )}
    </main>
  );
}

const styles = {
  page: {
    background: "linear-gradient(135deg, #08111f 0%, #111827 48%, #182235 100%)",
    boxSizing: "border-box",
    color: "white",
    fontFamily: "Inter, Arial, sans-serif",
    minHeight: "100vh",
    padding: "32px 42px",
    textAlign: "left",
  },
  header: {
    alignItems: "flex-start",
    display: "flex",
    gap: "28px",
    justifyContent: "space-between",
    marginBottom: "32px",
    flexWrap: "wrap",
  },
  headerCopy: {
    maxWidth: "760px",
  },
  eyebrow: {
    color: "#38bdf8",
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0",
    margin: "0 0 8px",
    textTransform: "uppercase",
  },
  title: {
    color: "white",
    fontSize: "46px",
    lineHeight: 1.1,
    margin: 0,
  },
  subtitle: {
    color: "#94a3b8",
    fontSize: "17px",
    margin: "12px 0 0",
  },
  heroStats: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "18px",
  },
  heroStat: {
    background: "rgba(15, 23, 42, 0.72)",
    border: "1px solid rgba(148, 163, 184, 0.22)",
    borderRadius: "8px",
    color: "#cbd5e1",
    fontSize: "13px",
    padding: "10px 12px",
  },
  headerControls: {
    alignItems: "flex-end",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    maxWidth: "720px",
  },
  controlLabel: {
    color: "#94a3b8",
    fontSize: "12px",
    fontWeight: 700,
    margin: 0,
    textTransform: "uppercase",
  },
  areaControls: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    justifyContent: "flex-end",
  },
  areaButton: {
    background: "rgba(15, 23, 42, 0.72)",
    border: "1px solid rgba(148, 163, 184, 0.22)",
    borderRadius: "8px",
    color: "#cbd5e1",
    cursor: "pointer",
    fontSize: "13px",
    padding: "10px 12px",
  },
  areaButtonActive: {
    background: "linear-gradient(135deg, #0ea5e9, #2563eb)",
    border: "1px solid #38bdf8",
    borderRadius: "8px",
    color: "white",
    cursor: "pointer",
    fontSize: "13px",
    fontWeight: 700,
    boxShadow: "0 10px 24px rgba(14, 165, 233, 0.24)",
    padding: "10px 12px",
  },
  refreshPill: {
    alignItems: "center",
    background: "rgba(15, 23, 42, 0.78)",
    border: "1px solid rgba(148, 163, 184, 0.22)",
    borderRadius: "8px",
    color: "#cbd5e1",
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    padding: "12px 14px",
  },
  liveDot: {
    background: "#22c55e",
    borderRadius: "999px",
    boxShadow: "0 0 16px rgba(34,197,94,0.8)",
    height: "10px",
    width: "10px",
  },
  updatedText: {
    color: "#94a3b8",
    fontSize: "13px",
    marginLeft: "4px",
  },
  commandStrip: {
    background: "rgba(15, 23, 42, 0.64)",
    border: "1px solid rgba(148, 163, 184, 0.18)",
    borderRadius: "8px",
    display: "grid",
    gap: "1px",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    marginBottom: "28px",
    overflow: "hidden",
  },
  commandItem: {
    background: "rgba(30, 41, 59, 0.78)",
    display: "grid",
    gap: "8px",
    minHeight: "78px",
    padding: "16px",
  },
  commandLabel: {
    color: "#94a3b8",
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0",
    textTransform: "uppercase",
  },
  commandValue: {
    color: "#f8fafc",
    fontSize: "18px",
    lineHeight: 1.2,
  },
  tabBar: {
    alignItems: "center",
    background: "rgba(15, 23, 42, 0.7)",
    border: "1px solid rgba(148, 163, 184, 0.18)",
    borderRadius: "8px",
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    marginBottom: "28px",
    padding: "8px",
  },
  tabButton: {
    background: "transparent",
    border: "1px solid transparent",
    borderRadius: "8px",
    color: "#cbd5e1",
    cursor: "pointer",
    fontSize: "14px",
    fontWeight: 700,
    padding: "11px 14px",
  },
  tabButtonActive: {
    background: "linear-gradient(135deg, #0ea5e9, #2563eb)",
    border: "1px solid #38bdf8",
    borderRadius: "8px",
    boxShadow: "0 10px 24px rgba(14, 165, 233, 0.22)",
    color: "white",
    cursor: "pointer",
    fontSize: "14px",
    fontWeight: 800,
    padding: "11px 14px",
  },
  sectionIntro: {
    background: "rgba(15, 23, 42, 0.72)",
    border: "1px solid rgba(148, 163, 184, 0.18)",
    borderRadius: "8px",
    marginBottom: "20px",
    padding: "20px",
  },
  cards: {
    display: "grid",
    gap: "18px",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    marginBottom: "28px",
  },
  mapPanel: {
    background: "rgba(30, 41, 59, 0.92)",
    border: "1px solid rgba(148, 163, 184, 0.2)",
    borderRadius: "8px",
    display: "grid",
    gap: "20px",
    gridTemplateColumns: "minmax(220px, 0.42fr) minmax(360px, 1fr) minmax(240px, 0.52fr)",
    marginBottom: "28px",
    overflow: "hidden",
    padding: "20px",
  },
  mapCopy: {
    alignSelf: "center",
  },
  mapTitle: {
    color: "white",
    fontSize: "28px",
    lineHeight: 1.1,
    margin: "0 0 12px",
  },
  mapText: {
    color: "#94a3b8",
    fontSize: "15px",
    lineHeight: 1.5,
    margin: 0,
  },
  mapLegend: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    marginTop: "18px",
  },
  legendItem: {
    alignItems: "center",
    background: "rgba(15, 23, 42, 0.7)",
    border: "1px solid rgba(148, 163, 184, 0.18)",
    borderRadius: "8px",
    color: "#dbeafe",
    display: "flex",
    fontSize: "12px",
    gap: "7px",
    padding: "8px 10px",
  },
  legendDot: {
    borderRadius: "999px",
    display: "inline-block",
    flex: "0 0 auto",
    height: "9px",
    width: "9px",
  },
  watchBadge: {
    background: "rgba(56, 189, 248, 0.12)",
    border: "1px solid rgba(56, 189, 248, 0.35)",
    borderRadius: "8px",
    color: "#7dd3fc",
    display: "inline-block",
    fontSize: "13px",
    marginTop: "18px",
    padding: "9px 11px",
  },
  statusGrid: {
    display: "grid",
    gap: "12px",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  },
  statusTile: {
    background: "#111827",
    border: "1px solid rgba(148, 163, 184, 0.18)",
    borderRadius: "8px",
    display: "grid",
    gap: "8px",
    minHeight: "128px",
    padding: "16px",
  },
  statusTileLabel: {
    color: "#94a3b8",
    fontSize: "12px",
    fontWeight: 800,
    textTransform: "uppercase",
  },
  statusTileValue: {
    color: "#f8fafc",
    fontSize: "16px",
    lineHeight: 1.35,
  },
  mapShell: {
    border: "1px solid rgba(148, 163, 184, 0.26)",
    borderRadius: "8px",
    minHeight: "360px",
    overflow: "hidden",
    position: "relative",
  },
  mapBackdrop: {
    background: "linear-gradient(135deg, rgba(15, 23, 42, 0.98), rgba(30, 41, 59, 0.94))",
    height: "100%",
    inset: 0,
    minHeight: "360px",
    overflow: "hidden",
    position: "absolute",
    width: "100%",
  },
  riverLine: {
    background: "linear-gradient(90deg, transparent 0%, rgba(56, 189, 248, 0.34) 18%, rgba(56, 189, 248, 0.5) 50%, rgba(56, 189, 248, 0.22) 82%, transparent 100%)",
    borderRadius: "999px",
    height: "34px",
    left: "-8%",
    position: "absolute",
    top: "45%",
    transform: "rotate(-8deg)",
    width: "116%",
  },
  routeLine: {
    background: "rgba(148, 163, 184, 0.22)",
    borderRadius: "999px",
    position: "absolute",
  },
  routeLineOne: {
    height: "2px",
    left: "8%",
    top: "32%",
    transform: "rotate(22deg)",
    width: "86%",
  },
  routeLineTwo: {
    height: "2px",
    left: "12%",
    top: "68%",
    transform: "rotate(-18deg)",
    width: "76%",
  },
  routeLineThree: {
    height: "78%",
    left: "52%",
    top: "10%",
    transform: "rotate(10deg)",
    width: "2px",
  },
  mapDistrictLabel: {
    color: "rgba(203, 213, 225, 0.42)",
    fontSize: "12px",
    fontWeight: 800,
    position: "absolute",
    textTransform: "uppercase",
  },
  markerLayer: {
    inset: 0,
    pointerEvents: "none",
    position: "absolute",
  },
  mapMarker: {
    alignItems: "center",
    background: "rgba(15, 23, 42, 0.9)",
    border: "1px solid",
    borderRadius: "999px",
    boxShadow: "0 10px 22px rgba(0,0,0,0.32)",
    color: "#f8fafc",
    display: "flex",
    fontSize: "11px",
    fontWeight: 800,
    gap: "5px",
    padding: "5px 8px",
    position: "absolute",
    transform: "translate(-50%, -50%)",
    whiteSpace: "nowrap",
  },
  markerDot: {
    borderRadius: "999px",
    boxShadow: "0 0 12px currentColor",
    height: "9px",
    width: "9px",
  },
  markerLabel: {
    lineHeight: 1,
  },
  markerList: {
    background: "#111827",
    border: "1px solid rgba(148, 163, 184, 0.18)",
    borderRadius: "8px",
    display: "grid",
    gap: "10px",
    maxHeight: "360px",
    overflowY: "auto",
    padding: "14px",
  },
  markerListHeading: {
    color: "#f8fafc",
    fontSize: "15px",
    marginBottom: "2px",
  },
  markerListItem: {
    alignItems: "start",
    display: "grid",
    gap: "10px",
    gridTemplateColumns: "10px 1fr",
  },
  markerListText: {
    color: "#cbd5e1",
    display: "block",
    fontSize: "12px",
    lineHeight: 1.35,
    marginTop: "2px",
  },
  transportList: {
    display: "grid",
    gap: "10px",
  },
  transportRow: {
    alignItems: "center",
    background: "#111827",
    border: "1px solid rgba(148, 163, 184, 0.18)",
    borderRadius: "8px",
    color: "#cbd5e1",
    display: "flex",
    gap: "12px",
    justifyContent: "space-between",
    padding: "12px",
  },
  card: {
    background: "rgba(30, 41, 59, 0.92)",
    border: "1px solid rgba(148, 163, 184, 0.2)",
    borderRadius: "8px",
    boxShadow: "0 14px 34px rgba(0,0,0,0.22)",
    color: "white",
    minHeight: "210px",
    overflow: "hidden",
    padding: "20px",
    position: "relative",
  },
  cardAccent: {
    height: "3px",
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  cardHeader: {
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
  },
  cardTitle: {
    color: "white",
    fontSize: "22px",
    margin: 0,
  },
  statusDot: {
    borderRadius: "999px",
    flex: "0 0 auto",
    height: "12px",
    width: "12px",
  },
  statusLabel: {
    fontSize: "14px",
    fontWeight: 700,
    margin: "10px 0 16px",
  },
  errorText: {
    background: "rgba(239,68,68,0.12)",
    border: "1px solid rgba(239,68,68,0.35)",
    borderRadius: "8px",
    color: "#fecaca",
    fontSize: "13px",
    lineHeight: 1.4,
    margin: "0 0 14px",
    padding: "10px",
  },
  primaryMetric: {
    marginBottom: "18px",
  },
  primaryValue: {
    color: "white",
    display: "block",
    fontSize: "34px",
    lineHeight: 1,
    marginBottom: "6px",
  },
  primaryLabel: {
    color: "#94a3b8",
    fontSize: "14px",
  },
  detailList: {
    display: "grid",
    gap: "10px",
    margin: 0,
  },
  detailRow: {
    alignItems: "start",
    borderTop: "1px solid #334155",
    display: "grid",
    gap: "12px",
    gridTemplateColumns: "0.8fr 1.2fr",
    paddingTop: "10px",
  },
  detailLabel: {
    color: "#94a3b8",
    fontSize: "13px",
  },
  detailValue: {
    color: "#e2e8f0",
    fontSize: "13px",
    margin: 0,
    overflowWrap: "anywhere",
  },
  pre: {
    background: "#111827",
    borderRadius: "8px",
    color: "#dbeafe",
    fontSize: "13px",
    lineHeight: 1.45,
    margin: 0,
    minHeight: "120px",
    overflowX: "auto",
    padding: "14px",
    whiteSpace: "pre-wrap",
  },
  operationsPanel: {
    background: "rgba(30, 41, 59, 0.92)",
    border: "1px solid rgba(148, 163, 184, 0.2)",
    borderRadius: "8px",
    display: "grid",
    gap: "20px",
    gridTemplateColumns: "minmax(230px, 0.8fr) minmax(280px, 1.2fr)",
    padding: "20px",
  },
  operationalGrid: {
    display: "grid",
    gap: "20px",
    gridTemplateColumns: "minmax(420px, 1.2fr) minmax(320px, 0.8fr)",
    marginBottom: "28px",
  },
  hotspotPanel: {
    background: "#111827",
    border: "1px solid rgba(148, 163, 184, 0.18)",
    borderRadius: "8px",
    padding: "18px",
  },
  panelTitle: {
    color: "white",
    fontSize: "18px",
    margin: "0 0 14px",
  },
  hotspotList: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginBottom: "16px",
  },
  hotspotPill: {
    background: "#0f172a",
    border: "1px solid #475569",
    borderRadius: "999px",
    color: "#dbeafe",
    fontSize: "13px",
    padding: "8px 10px",
  },
  emptyText: {
    color: "#94a3b8",
    fontSize: "14px",
  },
  panelNote: {
    color: "#cbd5e1",
    fontSize: "14px",
    lineHeight: 1.5,
    margin: 0,
  },
  incidentList: {
    display: "grid",
    gap: "12px",
  },
  incidentSummaryGrid: {
    display: "grid",
    gap: "12px",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  },
  incidentSummaryCard: {
    background: "rgba(30, 41, 59, 0.62)",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    borderRadius: "8px",
    display: "grid",
    gap: "8px",
    padding: "14px",
  },
  incidentPanel: {
    background: "rgba(15, 23, 42, 0.88)",
    border: "1px solid rgba(249, 115, 22, 0.34)",
    borderRadius: "8px",
    display: "grid",
    gap: "16px",
    padding: "20px",
  },
  incidentItem: {
    background: "rgba(30, 41, 59, 0.62)",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    borderRadius: "8px",
    display: "grid",
    gap: "6px",
    padding: "12px",
  },
  incidentTitleRow: {
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    justifyContent: "space-between",
  },
  incidentTitle: {
    color: "#f8fafc",
    fontSize: "14px",
    lineHeight: 1.3,
  },
  incidentBadge: {
    background: "rgba(249, 115, 22, 0.12)",
    border: "1px solid rgba(249, 115, 22, 0.32)",
    borderRadius: "999px",
    color: "#fed7aa",
    fontSize: "11px",
    fontWeight: 800,
    padding: "5px 8px",
  },
  incidentPlainValue: {
    color: "#f8fafc",
    fontSize: "20px",
    lineHeight: 1.15,
  },
  incidentText: {
    color: "#cbd5e1",
    fontSize: "13px",
    lineHeight: 1.45,
    margin: 0,
  },
  incidentMeta: {
    color: "#94a3b8",
    fontSize: "12px",
    lineHeight: 1.4,
    margin: 0,
  },
  charts: {
    display: "grid",
    gap: "20px",
    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
    minWidth: 0,
  },
  chartPanel: {
    background: "rgba(30, 41, 59, 0.92)",
    border: "1px solid #334155",
    borderRadius: "8px",
    boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
    minHeight: "340px",
    minWidth: 0,
    padding: "20px",
    width: "100%",
  },
  chartTitle: {
    color: "white",
    fontSize: "22px",
    margin: "0 0 18px",
  },
  chartNote: {
    color: "#94a3b8",
    fontSize: "12px",
    fontWeight: 700,
    margin: "0 0 6px",
  },
  chartBox: {
    height: "272px",
    minHeight: "272px",
    minWidth: 0,
    width: "100%",
  },
  tooltip: {
    background: "#020617",
    border: "1px solid #334155",
    borderRadius: "8px",
    color: "white",
  },
  analyticsPanel: {
    background: "rgba(15, 23, 42, 0.9)",
    border: "1px solid #334155",
    borderRadius: "8px",
    display: "grid",
    gap: "20px",
    gridTemplateColumns: "minmax(260px, 0.7fr) minmax(320px, 1.3fr)",
    marginTop: "28px",
    padding: "20px",
  },
  coveragePanel: {
    alignItems: "center",
    background: "rgba(15, 23, 42, 0.78)",
    border: "1px solid rgba(56, 189, 248, 0.28)",
    borderRadius: "8px",
    display: "grid",
    gap: "18px",
    gridTemplateColumns: "minmax(280px, 1fr) minmax(280px, 0.8fr)",
    marginBottom: "20px",
    padding: "18px 20px",
  },
  coverageTitle: {
    color: "#f8fafc",
    fontSize: "20px",
    lineHeight: 1.25,
    margin: "0 0 8px",
  },
  coverageText: {
    color: "#94a3b8",
    fontSize: "14px",
    lineHeight: 1.45,
    margin: 0,
  },
  coverageStats: {
    display: "grid",
    gap: "10px",
  },
  coveragePill: {
    background: "#0b1526",
    border: "1px solid rgba(148, 163, 184, 0.22)",
    borderRadius: "8px",
    color: "#dbeafe",
    fontSize: "13px",
    fontWeight: 800,
    lineHeight: 1.35,
    padding: "11px 12px",
  },
  insightGrid: {
    display: "grid",
    gap: "14px",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
  },
  predictionGrid: {
    display: "grid",
    gap: "16px",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    marginBottom: "28px",
  },
  insightCard: {
    background: "#111827",
    border: "1px solid #334155",
    borderRadius: "8px",
    display: "grid",
    gap: "8px",
    minHeight: "118px",
    padding: "16px",
  },
  insightValue: {
    color: "#f8fafc",
    fontSize: "24px",
    lineHeight: 1.1,
  },
  insightCaption: {
    color: "#cbd5e1",
    fontSize: "13px",
    lineHeight: 1.4,
  },
  predictionDetail: {
    color: "#94a3b8",
    fontSize: "12px",
    lineHeight: 1.4,
  },
};

export default App;
