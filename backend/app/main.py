from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import models
from .database import Base, engine
from .routers import grading, reports, templates

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Calificador API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(templates.router)
app.include_router(grading.router)
app.include_router(reports.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
