"""Standardized HTTP response helpers."""
import json
from typing import Any

CORS_HEADERS = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",  # Tighten to frontend URL in production
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Correlation-ID",
}


def _body(success: bool, data: Any = None, message: str = "", error_code: str = "", error_message: str = "") -> str:
    if success:
        return json.dumps({"success": True, "data": data, "message": message})
    return json.dumps({"success": False, "error": {"code": error_code, "message": error_message}})


def ok(data: Any = None, message: str = "Success", status: int = 200) -> dict:
    return {"statusCode": status, "headers": CORS_HEADERS, "body": _body(True, data, message)}


def created(data: Any = None, message: str = "Created") -> dict:
    return ok(data, message, 201)


def bad_request(message: str = "Invalid request", code: str = "BAD_REQUEST") -> dict:
    return {"statusCode": 400, "headers": CORS_HEADERS, "body": _body(False, error_code=code, error_message=message)}


def unauthorized(message: str = "Unauthorized") -> dict:
    return {"statusCode": 401, "headers": CORS_HEADERS, "body": _body(False, error_code="UNAUTHORIZED", error_message=message)}


def forbidden(message: str = "Forbidden") -> dict:
    return {"statusCode": 403, "headers": CORS_HEADERS, "body": _body(False, error_code="FORBIDDEN", error_message=message)}


def not_found(message: str = "Not found") -> dict:
    return {"statusCode": 404, "headers": CORS_HEADERS, "body": _body(False, error_code="NOT_FOUND", error_message=message)}


def conflict(message: str = "Conflict", code: str = "CONFLICT") -> dict:
    return {"statusCode": 409, "headers": CORS_HEADERS, "body": _body(False, error_code=code, error_message=message)}


def server_error(message: str = "Internal server error") -> dict:
    return {"statusCode": 500, "headers": CORS_HEADERS, "body": _body(False, error_code="INTERNAL_ERROR", error_message=message)}


def options_response() -> dict:
    return {"statusCode": 200, "headers": CORS_HEADERS, "body": ""}
