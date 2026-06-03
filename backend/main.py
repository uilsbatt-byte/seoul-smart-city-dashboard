import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import analytics, areas, citydata, incidents, pollution, traffic, transport, weather
from services.snapshot_collector import snapshot_collection_loop
from services.snapshot_store import init_database


@asynccontextmanager
async def lifespan(app):
    init_database()
    snapshot_task = asyncio.create_task(snapshot_collection_loop())

    try:
        yield
    finally:
        snapshot_task.cancel()


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(traffic.router)
app.include_router(weather.router)
app.include_router(pollution.router)
app.include_router(transport.router)
app.include_router(citydata.router)
app.include_router(analytics.router)
app.include_router(areas.router)
app.include_router(incidents.router)


@app.get("/")
def home():
    return {"message": "Seoul Smart City API is running"}
