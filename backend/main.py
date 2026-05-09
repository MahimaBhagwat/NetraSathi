from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import ocr, admin, classifier, voice, evaluation, intent
from routers.haptic import router as haptic_router

app = FastAPI(
    title="NetraSathi Backend",
    description="Screenless Exam Assistance System for Visually Challenged Students",
    version="1.0.0"
)

# ADD THIS — allows frontend to talk to backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8081",
        "http://127.0.0.1:8081",
        "http://localhost:19006",    # expo web fallback port
        "http://127.0.0.1:19006",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ocr.router)
app.include_router(admin.router)
app.include_router(classifier.router)
app.include_router(voice.router)
app.include_router(evaluation.router)
app.include_router(intent.router)
app.include_router(haptic_router)

@app.get("/")
def root():
    return {
        "system": "NetraSathi",
        "status": "running",
        "phase": "5 - Intent System Active"
    }
    

