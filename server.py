import os
import shutil
import asyncio
from pathlib import Path

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
WEB_DIR = BASE_DIR / "public"

DATA_DIR.mkdir(exist_ok=True)
WEB_DIR.mkdir(exist_ok=True)

app = FastAPI()

# files waiting to be force-deleted
pending_delete = set()


# ---------------- API ----------------

@app.post("/api/upload")
async def upload(file: UploadFile = File(...)):
    safe = os.path.basename(file.filename)
    path = DATA_DIR / safe
    with open(path, "wb") as f:
        shutil.copyfileobj(file.file, f)
    return {"name": safe}


@app.get("/api/files")
def list_files():
    out = []
    for p in DATA_DIR.iterdir():
        if p.is_file() and p.name not in pending_delete:
            st = p.stat()
            out.append({
                "name": p.name,
                "size": st.st_size,
                "mtime": int(st.st_mtime)
            })
    out.sort(key=lambda x: x["mtime"], reverse=True)
    return JSONResponse(out)


@app.get("/media/{name}")
def media(name: str):
    safe = os.path.basename(name)
    path = DATA_DIR / safe
    if not path.exists():
        raise HTTPException(404)
    return FileResponse(path)


# -------- FORCE DELETE --------

@app.delete("/api/files/{name}")
async def force_delete(name: str):
    safe = os.path.basename(name)
    path = DATA_DIR / safe
    if not path.exists():
        raise HTTPException(404)

    pending_delete.add(safe)
    asyncio.create_task(delete_when_free(path))
    return {"status": "scheduled", "name": safe}


async def delete_when_free(path: Path):
    """Try deleting every second until Windows releases the lock."""
    for _ in range(120):  # try for 2 minutes
        try:
            path.unlink()
            pending_delete.discard(path.name)
            print("Deleted after release:", path.name)
            return
        except PermissionError:
            await asyncio.sleep(1)

    print("Still locked after retries:", path.name)


# --------------- WEBSITE ---------------

app.mount("/", StaticFiles(directory=str(WEB_DIR), html=True), name="web")



