"""
Authentication and authorization helpers.

In production: validates Cognito JWT and extracts claims.
In demo mode (DEMO_MODE=true): accepts a demo token with pre-set claims.
"""
import json
import base64
from typing import Optional
from .config import config
from .exceptions import ForbiddenError


def _decode_demo_token(token: str) -> Optional[dict]:
    """Decode a simple base64-encoded JSON demo token (not cryptographically verified)."""
    try:
        # Strip "Bearer " prefix
        raw = token.replace("Bearer ", "").strip()
        # Add padding
        raw += "=" * (-len(raw) % 4)
        payload = json.loads(base64.b64decode(raw).decode())
        if payload.get("demo") is True:
            return payload
    except Exception:
        pass
    return None


def get_caller(event: dict) -> dict:
    """
    Extract authenticated caller info from the Lambda event.
    Returns a dict with: userId, role, organizationId, name, email
    """
    if config.DEMO_MODE:
        # In demo mode, trust Authorization header with demo token
        auth_header = (event.get("headers") or {}).get("Authorization", "")
        if auth_header:
            claims = _decode_demo_token(auth_header)
            if claims:
                return {
                    "userId": claims.get("userId", "demo-user"),
                    "role": claims.get("role", "admin"),
                    "organizationId": claims.get("organizationId", ""),
                    "name": claims.get("name", "Demo User"),
                    "email": claims.get("email", "demo@blanketrun.demo"),
                }
        # Fallback: treat as admin for demo exploration
        return {"userId": "demo-admin", "role": "admin", "organizationId": "", "name": "Demo Admin", "email": "admin@blanketrun.demo"}

    # Production: extract from Cognito authorizer context
    request_context = event.get("requestContext", {})
    authorizer = request_context.get("authorizer", {})
    claims = authorizer.get("claims", {})

    if not claims:
        raise ForbiddenError("Missing or invalid authentication token")

    return {
        "userId": claims.get("sub", ""),
        "role": claims.get("custom:role", "volunteer"),
        "organizationId": claims.get("custom:organizationId", ""),
        "name": claims.get("name", ""),
        "email": claims.get("email", ""),
    }


def require_role(caller: dict, *roles: str) -> None:
    """Raise ForbiddenError if caller's role is not in the allowed set."""
    if caller["role"] not in roles:
        raise ForbiddenError(f"Role '{caller['role']}' is not permitted for this action. Required: {list(roles)}")


def require_own_org(caller: dict, organization_id: str) -> None:
    """Raise ForbiddenError if caller doesn't own the organization (admin is exempt)."""
    if caller["role"] == "admin":
        return
    if caller.get("organizationId") != organization_id:
        raise ForbiddenError("You can only access your own organization's data")
