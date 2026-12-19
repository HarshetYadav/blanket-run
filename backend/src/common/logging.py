"""Structured logging for Lambda (CloudWatch)."""
import json
import logging
import os
import uuid

logger = logging.getLogger()
logger.setLevel(logging.INFO)


def log_event(event_type: str, **kwargs) -> None:
    """Emit a structured log line. Never log PII fields like phone numbers."""
    entry = {
        "type": event_type,
        "correlation_id": os.environ.get("_CORRELATION_ID", ""),
        **{k: v for k, v in kwargs.items() if k not in ("phone", "contactPhone", "email")},
    }
    logger.info(json.dumps(entry))


def set_correlation_id(event: dict) -> str:
    """Extract or generate a correlation ID and store it in env for the request lifecycle."""
    cid = (
        (event.get("headers") or {}).get("X-Correlation-ID")
        or (event.get("headers") or {}).get("x-correlation-id")
        or str(uuid.uuid4())
    )
    os.environ["_CORRELATION_ID"] = cid
    return cid
