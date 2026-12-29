import os
import subprocess
import sys
from pathlib import Path

from django.conf import settings
from django.test import Client

BACKEND_DIR = Path(__file__).resolve().parents[2]


def test_security_middleware_and_throttle_rates_are_configured() -> None:
    assert "django.middleware.csrf.CsrfViewMiddleware" in settings.MIDDLEWARE
    assert "django.middleware.clickjacking.XFrameOptionsMiddleware" in settings.MIDDLEWARE
    rates = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
    assert set(rates) == {"plan", "heatmap", "geocode"}


def test_api_sets_security_headers(client: Client) -> None:
    response = client.get("/api/health")

    assert response.headers["X-Frame-Options"] == "DENY"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["Referrer-Policy"] == "same-origin"


def test_debug_is_rejected_in_vercel_production() -> None:
    env = {
        **os.environ,
        "DJANGO_DEBUG": "1",
        "VERCEL_ENV": "production",
        "DJANGO_SECRET_KEY": "x" * 60,
        "PYTHONPATH": str(BACKEND_DIR),
    }

    result = subprocess.run(
        [sys.executable, "-c", "import config.settings"],
        cwd=BACKEND_DIR,
        env=env,
        capture_output=True,
        text=True,
    )

    assert result.returncode != 0
    assert "DJANGO_DEBUG must be disabled in production." in result.stderr


def test_unknown_weather_provider_is_rejected() -> None:
    env = {
        **os.environ,
        "DJANGO_DEBUG": "1",
        "WEATHER_PROVIDER": "lvie",
        "PYTHONPATH": str(BACKEND_DIR),
    }
    env.pop("VERCEL_ENV", None)

    result = subprocess.run(
        [sys.executable, "-c", "import config.settings"],
        cwd=BACKEND_DIR,
        env=env,
        capture_output=True,
        text=True,
    )

    assert result.returncode != 0
    assert "WEATHER_PROVIDER must be 'live' or 'demo'." in result.stderr
