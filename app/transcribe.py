from functools import lru_cache
from typing import BinaryIO

from faster_whisper import WhisperModel

from app.config import settings


@lru_cache
def whisper() -> WhisperModel:
    return WhisperModel(settings.whisper_model, device="cpu", compute_type="int8")


def transcribe(audio: BinaryIO) -> str:
    """Speech to text, on this machine. Empty if nothing was said."""
    segments, _ = whisper().transcribe(audio, vad_filter=True)
    return " ".join(segment.text.strip() for segment in segments).strip()
