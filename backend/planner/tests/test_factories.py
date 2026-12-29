from django.conf import settings
from planner.api import factories
from planner.providers.caching import CachedRoutingProvider, CachedWeatherProvider
from planner.providers.demo_weather import DemoWeatherClient


def test_demo_setting_selects_demo_weather(monkeypatch) -> None:
    monkeypatch.setattr(settings, "WEATHER_PROVIDER", "demo")

    assert isinstance(factories.make_weather_client(), DemoWeatherClient)


def test_live_setting_selects_cached_weather(monkeypatch) -> None:
    monkeypatch.setattr(settings, "WEATHER_PROVIDER", "live")

    assert isinstance(factories.make_weather_client(), CachedWeatherProvider)


def test_routing_client_is_cached() -> None:
    assert isinstance(factories.make_ors_client(), CachedRoutingProvider)
