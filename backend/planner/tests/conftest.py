import os
import sys
from pathlib import Path

import django
import pytest

TESTS_DIR = Path(__file__).resolve().parent
BACKEND_DIR = TESTS_DIR.parents[1]
for path in (str(BACKEND_DIR), str(TESTS_DIR)):
    if path not in sys.path:
        sys.path.insert(0, path)

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
os.environ.setdefault("DJANGO_DEBUG", "1")
os.environ.setdefault("DJANGO_SECRET_KEY", "test-secret-key")
os.environ.setdefault("ORS_API_KEY", "test-ors-key")
os.environ.setdefault("DJANGO_ALLOWED_HOSTS", "testserver,localhost,127.0.0.1")

django.setup()

from api_fakes import NOW, FakeRouting, FakeWeather  # noqa: E402
from django.core.cache import cache  # noqa: E402
from django.test import Client  # noqa: E402


@pytest.fixture(autouse=True)
def clear_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture()
def client() -> Client:
    return Client()


@pytest.fixture()
def patched_providers(monkeypatch: pytest.MonkeyPatch):
    def apply(routing=None, weather=None):
        monkeypatch.setattr(
            "planner.api.factories.make_ors_client",
            lambda: routing or FakeRouting(),
        )
        monkeypatch.setattr(
            "planner.api.factories.make_weather_client",
            lambda: weather or FakeWeather(),
        )
        monkeypatch.setattr("planner.api.factories.utc_now", lambda: NOW)

    return apply
