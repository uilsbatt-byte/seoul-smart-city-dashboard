# Seoul Smart City Dashboard

Seoul Smart City Dashboard is a full-stack analytics platform built with FastAPI and React. It visualizes urban data including traffic, weather, pollution, and public transport in a modern real-time dashboard.

## Tech Stack

Frontend:
- React
- Recharts
- Axios
- Vite

Backend:
- FastAPI
- Python
- Uvicorn

## Features

- Modular API architecture
- Real-time dashboard with 5-second auto-refresh
- Traffic analytics
- Live Seoul weather tracking through Open-Meteo
- Live Seoul air-quality monitoring through Open-Meteo Air Quality
- Public transport status
- Status colors for high congestion, moderate pollution, and normal transport
- Trend charts for traffic, pollution, and weather
- SQLite snapshot storage for historical city observations
- Analytics for hourly congestion, peak crowding, pollution trends, and weather/traffic correlation
- Live Ttareungi bike-station availability near the selected area
- Live Seoul road incident/event monitoring
- Expanded Seoul area selector

## Screenshots

Recommended screenshots for GitHub:

- Dashboard cards
- Traffic, pollution, and weather charts
- Seoul map section
- FastAPI Swagger docs at `http://127.0.0.1:8001/docs`

<!--
Add screenshots after capture:

![Dashboard cards](docs/screenshots/dashboard-cards.png)
![Analytics charts](docs/screenshots/charts.png)
![Seoul map](docs/screenshots/seoul-map.png)
![Swagger docs](docs/screenshots/swagger-docs.png)
-->

## Run Locally

Start the backend:

```bash
cd backend
venv/bin/uvicorn main:app --reload --port 8001
```

Start the frontend:

```bash
cd frontend
npm install
npm run dev
```

Open the dashboard:

```text
http://127.0.0.1:5173/
```

## API Routes

- `GET /traffic?area=강남역`
- `GET /citydata?area=강남역`
- `GET /citydata/summary?area=강남역`
- `GET /weather` - live weather data for Seoul
- `GET /pollution` - live PM2.5 and PM10 data for Seoul
- `GET /transport`
- `GET /transport?area=강남역`
- `GET /incidents?limit=10`
- `GET /areas`
- `GET /analytics/history?area=강남역&hours=24`
- `GET /analytics/summary?area=강남역&hours=24`
- `POST /snapshots/collect?area=강남역`
- `GET /docs`

## Historical Storage

The backend creates a local SQLite database at `data/seoul_snapshots.sqlite`.
On startup, it begins collecting snapshots for the tracked Seoul areas every few minutes.
The database stores cleaned traffic, population, weather, and pollution observations for analytics.

## Data Sources

- Weather: Open-Meteo Forecast API
- Air quality: Open-Meteo Air Quality API
- Traffic and population: Seoul Open Data Plaza CITYDATA API
- Transport: Seoul Open Data Plaza `bikeList` Ttareungi real-time rental API
- Incidents: Seoul Open Data Plaza `AccInfo` real-time unexpected road information API

## Next Improvements

- Add live subway arrivals or bus route arrivals
- Add prediction cards for congestion and air quality
- Add PostgreSQL for production-scale storage
- Add scheduled ETL jobs and richer data-quality checks

## Deployment Plan

- Deploy the React frontend on Vercel
- Deploy the FastAPI backend on Render or Railway
- Update the frontend API URL from `http://127.0.0.1:8001` to the deployed backend URL
