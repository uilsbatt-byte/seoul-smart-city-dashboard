import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const API_URL = "http://127.0.0.1:8001";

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

  if (data.subway_status === "Normal") {
    return { label: "Normal service", color: "#22c55e" };
  }

  return { label: data.subway_status, color: "#facc15" };
}

function Card({ title, emoji, data, status }) {
  return (
    <section style={{ ...styles.card, borderColor: status.color }}>
      <div style={styles.cardHeader}>
        <h2 style={styles.cardTitle}>
          {emoji} {title}
        </h2>
        <span style={{ ...styles.statusDot, background: status.color }} />
      </div>
      <p style={{ ...styles.statusLabel, color: status.color }}>{status.label}</p>
      <pre style={styles.pre}>{JSON.stringify(data ?? "Loading...", null, 2)}</pre>
    </section>
  );
}

function ChartPanel({ title, children }) {
  return (
    <section style={styles.chartPanel}>
      <h2 style={styles.chartTitle}>{title}</h2>
      <div style={styles.chartBox}>{children}</div>
    </section>
  );
}

function App() {
  const [traffic, setTraffic] = useState(null);
  const [weather, setWeather] = useState(null);
  const [pollution, setPollution] = useState(null);
  const [transport, setTransport] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    async function fetchData() {
      const [trafficRes, weatherRes, pollutionRes, transportRes] = await Promise.all([
        axios.get(`${API_URL}/traffic`),
        axios.get(`${API_URL}/weather`),
        axios.get(`${API_URL}/pollution`),
        axios.get(`${API_URL}/transport`),
      ]);

      setTraffic(trafficRes.data);
      setWeather(weatherRes.data);
      setPollution(pollutionRes.data);
      setTransport(transportRes.data);
      setLastUpdated(new Date());
    }

    fetchData();
    const refreshTimer = setInterval(fetchData, 5000);

    return () => clearInterval(refreshTimer);
  }, []);

  const trafficTrend = useMemo(() => {
    const currentSpeed = traffic?.avg_speed_kmh ?? 32;

    return [
      { time: "06:00", speed: currentSpeed + 10 },
      { time: "09:00", speed: currentSpeed - 4 },
      { time: "12:00", speed: currentSpeed + 3 },
      { time: "15:00", speed: currentSpeed + 1 },
      { time: "18:00", speed: currentSpeed - 7 },
      { time: "21:00", speed: currentSpeed + 8 },
    ];
  }, [traffic]);

  const pollutionTrend = useMemo(() => {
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
  }, [pollution]);

  const weatherTrend = useMemo(() => {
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

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>Live city operations</p>
          <h1 style={styles.title}>🌆 Seoul Smart City Dashboard</h1>
          <p style={styles.subtitle}>
            Real-time analytics platform for Seoul smart city infrastructure
          </p>
        </div>
        <div style={styles.refreshPill}>
          <span style={styles.liveDot} />
          Auto-refresh: 5s
          {lastUpdated && (
            <span style={styles.updatedText}>
              Last updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}
        </div>
      </header>

      <div style={styles.cards}>
        <Card title="Traffic" emoji="🚗" data={traffic} status={getTrafficStatus(traffic)} />
        <Card title="Weather" emoji="🌦" data={weather} status={getWeatherStatus(weather)} />
        <Card title="Pollution" emoji="🌫" data={pollution} status={getPollutionStatus(pollution)} />
        <Card title="Transport" emoji="🚇" data={transport} status={getTransportStatus(transport)} />
      </div>

      <section style={styles.mapPanel}>
        <div style={styles.mapCopy}>
          <p style={styles.eyebrow}>City map</p>
          <h2 style={styles.mapTitle}>Seoul Operations View</h2>
          <p style={styles.mapText}>
            Central Seoul map layer for future live traffic pins, transit alerts, and air quality zones.
          </p>
        </div>
        <iframe
          title="Seoul map"
          src="https://www.openstreetmap.org/export/embed.html?bbox=126.764%2C37.413%2C127.183%2C37.715&layer=mapnik&marker=37.5665%2C126.9780"
          style={styles.mapFrame}
        />
      </section>

      <div style={styles.charts}>
        <ChartPanel title="Traffic Trend">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trafficTrend}>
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
            </AreaChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel title="Pollution Trend">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={pollutionTrend}>
              <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
              <XAxis dataKey="time" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip contentStyle={styles.tooltip} />
              <Line type="monotone" dataKey="pm25" name="PM2.5" stroke="#f97316" strokeWidth={3} />
              <Line type="monotone" dataKey="pm10" name="PM10" stroke="#facc15" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel title="Weather Trend">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={weatherTrend}>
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
          </ResponsiveContainer>
        </ChartPanel>
      </div>
    </main>
  );
}

const styles = {
  page: {
    background: "#0f172a",
    boxSizing: "border-box",
    color: "white",
    fontFamily: "Arial, sans-serif",
    minHeight: "100vh",
    padding: "40px",
    textAlign: "left",
  },
  header: {
    alignItems: "center",
    display: "flex",
    gap: "20px",
    justifyContent: "space-between",
    marginBottom: "32px",
    flexWrap: "wrap",
  },
  eyebrow: {
    color: "#38bdf8",
    fontSize: "14px",
    fontWeight: 700,
    letterSpacing: "0",
    margin: "0 0 8px",
    textTransform: "uppercase",
  },
  title: {
    color: "white",
    fontSize: "40px",
    lineHeight: 1.1,
    margin: 0,
  },
  subtitle: {
    color: "#94a3b8",
    fontSize: "17px",
    margin: "12px 0 0",
  },
  refreshPill: {
    alignItems: "center",
    background: "#1e293b",
    border: "1px solid #334155",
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
  cards: {
    display: "grid",
    gap: "20px",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    marginBottom: "28px",
  },
  mapPanel: {
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: "8px",
    display: "grid",
    gap: "20px",
    gridTemplateColumns: "minmax(220px, 0.4fr) minmax(320px, 1fr)",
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
  mapFrame: {
    border: "1px solid #334155",
    borderRadius: "8px",
    height: "320px",
    width: "100%",
  },
  card: {
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: "8px",
    boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
    color: "white",
    minHeight: "210px",
    padding: "20px",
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
  charts: {
    display: "grid",
    gap: "20px",
    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
  },
  chartPanel: {
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: "8px",
    boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
    minHeight: "340px",
    padding: "20px",
  },
  chartTitle: {
    color: "white",
    fontSize: "22px",
    margin: "0 0 18px",
  },
  chartBox: {
    height: "260px",
    minWidth: 0,
  },
  tooltip: {
    background: "#020617",
    border: "1px solid #334155",
    borderRadius: "8px",
    color: "white",
  },
};

export default App;
