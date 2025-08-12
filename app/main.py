from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse
from pathlib import Path
import asyncio
import json
import time
from typing import List

app = FastAPI()

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Настройка статических файлов
static_path = Path(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=static_path), name="static")

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.metrics_task = None

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        print(f"New connection. Total: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)
        print(f"Disconnected. Remaining: {len(self.active_connections)}")

    async def broadcast(self, message: str):
        for connection in self.active_connections:
            try:
                await connection.send_text(message)
            except Exception as e:
                print(f"Broadcast error: {e}")
                self.disconnect(connection)

manager = ConnectionManager()

@app.get("/", response_class=HTMLResponse)
async def get_dashboard():
    with open(Path(__file__).parent / "templates" / "index.html") as f:
        return HTMLResponse(content=f.read(), status_code=200)

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Ожидаем любые сообщения от клиента (можно использовать для ping-pong)
            data = await websocket.receive_text()
            print(f"Received from client: {data}")
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"WebSocket error: {e}")
        manager.disconnect(websocket)

async def generate_metrics():
    """Генератор тестовых метрик"""
    return {
        "timestamp": time.time(),
        "cpu_usage": round(100 * abs(hash(str(time.time())))) % 100,
        "memory_usage": round(70 + 30 * (time.time() % 1)),
        "disk_usage": round(50 + 50 * (time.time() % 1)),
        "network_in": round(100 * (time.time() % 1)),
        "network_out": round(100 * (time.time() % 1)),
        "active_connections": len(manager.active_connections)
    }

async def send_metrics():
    """Отправка метрик всем подключенным клиентам"""
    while True:
        try:
            metrics = await generate_metrics()
            message = json.dumps(metrics)
            print(f"Sending metrics: {message}")
            await manager.broadcast(message)
        except Exception as e:
            print(f"Error in send_metrics: {e}")
        finally:
            await asyncio.sleep(1)  # Интервал обновления

@app.on_event("startup")
async def startup_event():
    """Запуск приложения"""
    if not manager.metrics_task:
        manager.metrics_task = asyncio.create_task(send_metrics())
        print("Metrics task started")

@app.on_event("shutdown")
async def shutdown_event():
    """Остановка приложения"""
    if manager.metrics_task:
        manager.metrics_task.cancel()
        try:
            await manager.metrics_task
        except asyncio.CancelledError:
            pass
        print("Metrics task stopped")