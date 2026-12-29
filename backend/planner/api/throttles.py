from __future__ import annotations

from rest_framework.throttling import AnonRateThrottle


class PlanRateThrottle(AnonRateThrottle):
    scope = "plan"


class HeatmapRateThrottle(AnonRateThrottle):
    scope = "heatmap"


class GeocodeRateThrottle(AnonRateThrottle):
    scope = "geocode"
