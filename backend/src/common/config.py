"""Environment configuration."""
import os


class Config:
    # DynamoDB table names (injected via Lambda environment variables)
    DONATIONS_TABLE = os.environ.get("DONATIONS_TABLE", "blanketrun-donations")
    REQUESTS_TABLE = os.environ.get("REQUESTS_TABLE", "blanketrun-requests")
    ALLOCATIONS_TABLE = os.environ.get("ALLOCATIONS_TABLE", "blanketrun-allocations")
    DELIVERIES_TABLE = os.environ.get("DELIVERIES_TABLE", "blanketrun-deliveries")
    USERS_TABLE = os.environ.get("USERS_TABLE", "blanketrun-users")
    ORGANIZATIONS_TABLE = os.environ.get("ORGANIZATIONS_TABLE", "blanketrun-organizations")
    ACTIVITY_TABLE = os.environ.get("ACTIVITY_TABLE", "blanketrun-activity")

    # AWS region
    AWS_REGION = os.environ.get("AWS_REGION", "ap-south-1")

    # DynamoDB endpoint (for local development with DynamoDB Local)
    DYNAMODB_ENDPOINT = os.environ.get("DYNAMODB_ENDPOINT", None)

    # Demo mode — disables Cognito JWT validation and enables /seed/reset
    DEMO_MODE = os.environ.get("DEMO_MODE", "false").lower() == "true"

    # CORS allowed origin
    CORS_ORIGIN = os.environ.get("CORS_ORIGIN", "*")


config = Config()
