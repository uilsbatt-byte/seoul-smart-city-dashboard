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
- Pollution monitoring
- Weather tracking
- Public transport status
- Status colors for high congestion, moderate pollution, and normal transport
- Trend charts for traffic, pollution, and weather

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
uvicorn main:app --reload --port 8001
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

- `GET /traffic`
- `GET /weather`
- `GET /pollution`
- `GET /transport`

## Next Improvements

- Add a Seoul map section
- Connect live Seoul Open API data
- Add prediction cards for congestion and air quality
- Add historical data storage for real trend charts

## Deployment Plan

- Deploy the React frontend on Vercel
- Deploy the FastAPI backend on Render or Railway
- Update the frontend API URL from `http://127.0.0.1:8001` to the deployed backend URL
