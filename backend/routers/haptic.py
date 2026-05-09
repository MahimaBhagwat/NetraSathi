import threading
from fastapi import APIRouter

router = APIRouter(prefix="/haptic", tags=["Haptic"])

vibrate_flag = {"should_vibrate": False, "count": 1}

lock = threading.Lock()

@router.get("/status")
def get_status():
    with lock:
        flag = vibrate_flag.copy()
        vibrate_flag["should_vibrate"] = False
    return flag

@router.post("/trigger")
def trigger(count: int = 1):
    with lock:
        vibrate_flag["should_vibrate"] = True
        vibrate_flag["count"] = count
    return {"triggered": True, "count": count}

