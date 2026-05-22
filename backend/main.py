from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import pollution, traffic, transport, weather


app = FastAPI()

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


@app.get("/")
def home():
    return {"message": "Seoul Smart City API is running"}
