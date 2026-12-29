from __future__ import annotations

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response

from planner.api import factories
from planner.api.heatmap_serializers import HeatmapRequestSerializer
from planner.api.responses import build_heatmap_response, build_plan_response
from planner.api.serializers import PlanRequestSerializer
from planner.api.throttles import (
    GeocodeRateThrottle,
    HeatmapRateThrottle,
    PlanRateThrottle,
)
from planner.services.geocoding import search_places
from planner.services.heatmap import build_heatmap
from planner.services.planner import plan_trip


@api_view(["GET"])
@permission_classes([AllowAny])
def health(_request: Request) -> Response:
    return Response({"status": "ok"})


@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([GeocodeRateThrottle])
def geocode(request: Request) -> Response:
    query = request.query_params.get("q", "").strip()
    if not query:
        raise ValidationError({"q": ["Enter a place name to search."]})
    if len(query) > 200:
        raise ValidationError({"q": ["Search text must be at most 200 characters."]})

    results = search_places(query, ors=factories.make_ors_client())
    payload = [
        {
            "label": result.label,
            "lat": result.lat,
            "lon": result.lon,
            "layer": result.layer,
            "timezone": result.timezone,
        }
        for result in results
    ]

    return Response({"results": payload})


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([PlanRateThrottle])
def plan(request: Request) -> Response:
    serializer = PlanRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    trip = plan_trip(
        serializer.to_plan_request(),
        ors=factories.make_ors_client(),
        weather=factories.make_weather_client(),
        now_utc=factories.utc_now(),
    )

    return Response(build_plan_response(trip), status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([HeatmapRateThrottle])
def heatmap(request: Request) -> Response:
    serializer = HeatmapRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    result = build_heatmap(
        serializer.to_corridor_grid(),
        serializer.validated_data["departure_utc"],
        float(serializer.validated_data["load_lb"]),
        weather=factories.make_weather_client(),
        now_utc=factories.utc_now(),
    )

    return Response(build_heatmap_response(result), status=status.HTTP_200_OK)
