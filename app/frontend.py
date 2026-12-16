"""Serves the built app (`npm run build`) from the API's own address, so a phone needs only one URL."""

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles


def add_frontend(app: FastAPI, dist: Path) -> None:
    """Files from `dist` as they are; every other address gets the app, which shows the right screen."""
    if not (dist / "index.html").is_file():
        return  # not built: in development, Vite serves the app instead
    root = dist.resolve()
    # File names under assets/ change with their content, so they can be kept for good.
    app.mount("/assets", StaticFiles(directory=root / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str) -> FileResponse:
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404)
        file = (root / path).resolve()
        if not (file.is_file() and file.is_relative_to(root)):
            file = root / "index.html"
        # Check for a newer version each time, so updates show without clearing the cache.
        return FileResponse(file, headers={"Cache-Control": "no-cache"})
