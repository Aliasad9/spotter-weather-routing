class ProviderError(Exception):
    pass


class ProviderNotConfigured(ProviderError):
    pass


class ProviderRateLimited(ProviderError):
    def __init__(
        self,
        message: str = "Upstream rate limit reached.",
        *,
        service: str | None = None,
        retry_after_seconds: int | None = None,
        reason: str | None = None,
    ) -> None:
        super().__init__(message)
        self.service = service
        self.retry_after_seconds = retry_after_seconds
        self.reason = reason


class ProviderUnavailable(ProviderError):
    def __init__(self, message: str, *, service: str | None = None) -> None:
        super().__init__(message)
        self.service = service


class ProviderResponseError(ProviderError):
    def __init__(self, message: str, *, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code
