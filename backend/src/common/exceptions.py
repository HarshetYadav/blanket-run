"""Custom exception types for clean error propagation."""


class NotFoundError(Exception):
    def __init__(self, resource: str, resource_id: str = ""):
        self.resource = resource
        self.resource_id = resource_id
        super().__init__(f"{resource} not found: {resource_id}")


class ValidationError(Exception):
    def __init__(self, message: str):
        super().__init__(message)


class ConflictError(Exception):
    """Raised when a concurrent operation fails (e.g. inventory race condition)."""
    def __init__(self, message: str, code: str = "CONFLICT"):
        self.code = code
        super().__init__(message)


class ForbiddenError(Exception):
    def __init__(self, message: str = "You do not have permission to perform this action"):
        super().__init__(message)


class InsufficientInventoryError(ConflictError):
    def __init__(self):
        super().__init__("Inventory has changed. Please refresh and try again.", "INSUFFICIENT_INVENTORY")


class AlreadyClaimedError(ConflictError):
    def __init__(self):
        super().__init__("This delivery task was already claimed by another volunteer.", "ALREADY_CLAIMED")


class InvalidTransitionError(ValidationError):
    def __init__(self, current: str, next_status: str):
        super().__init__(f"Invalid status transition: {current} → {next_status}")
