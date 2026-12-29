from datetime import datetime, timedelta, timezone

import pytest
from planner.domain.errors import InvalidTripInput
from planner.domain.route_types import Coordinate, RoutePath
from planner.domain.sampling import (
    checkpoint_positions,
    haversine_miles,
    sample_route,
)

DEPARTURE = datetime(2026, 12, 29, 12, 0, tzinfo=timezone.utc)


def north_route(distance_mi: float, duration_min: float) -> RoutePath:
    return RoutePath(
        route_id="route-1",
        coordinates=(Coordinate(lat=40.0, lon=-105.0), Coordinate(lat=41.0, lon=-105.0)),
        distance_mi=distance_mi,
        duration_min=duration_min,
    )


def test_haversine_one_degree_latitude() -> None:
    distance = haversine_miles(Coordinate(40.0, -105.0), Coordinate(41.0, -105.0))

    assert distance == pytest.approx(69.09, abs=0.2)


@pytest.mark.parametrize(
    ("total", "spacing", "expected"),
    [
        (10.0, 25, [0.0, 10.0]),
        (25.0, 25, [0.0, 25.0]),
        (50.0, 25, [0.0, 25.0, 50.0]),
        (53.0, 25, [0.0, 25.0, 50.0, 53.0]),
        (30.0, 10, [0.0, 10.0, 20.0, 30.0]),
        (140.0, 50, [0.0, 50.0, 100.0, 140.0]),
    ],
)
def test_checkpoint_positions(total: float, spacing: int, expected: list[float]) -> None:
    assert checkpoint_positions(total, spacing) == pytest.approx(expected)


def test_checkpoint_positions_rejects_unsupported_spacing() -> None:
    with pytest.raises(InvalidTripInput):
        checkpoint_positions(100.0, 20)  # type: ignore[arg-type]


def test_origin_checkpoint_has_zero_segment_destination_holds_remainder() -> None:
    path = north_route(distance_mi=53.0, duration_min=120.0)

    sampled = sample_route(path, DEPARTURE, 25)

    assert [cp.distance_mi for cp in sampled.checkpoints] == pytest.approx([0.0, 25.0, 50.0, 53.0])
    assert [cp.segment_miles for cp in sampled.checkpoints] == pytest.approx([0.0, 25.0, 25.0, 3.0])
    assert sum(cp.segment_miles for cp in sampled.checkpoints) == pytest.approx(53.0)


def test_origin_covers_zero_miles_and_destination_covers_final_segment() -> None:
    path = north_route(distance_mi=40.0, duration_min=80.0)

    sampled = sample_route(path, DEPARTURE, 25)

    assert [cp.distance_mi for cp in sampled.checkpoints] == pytest.approx([0.0, 25.0, 40.0])
    assert [cp.segment_miles for cp in sampled.checkpoints] == pytest.approx([0.0, 25.0, 15.0])


def test_etas_are_prorated_by_route_distance() -> None:
    path = north_route(distance_mi=100.0, duration_min=200.0)

    sampled = sample_route(path, DEPARTURE, 25)

    assert sampled.checkpoints[0].eta == DEPARTURE
    assert sampled.checkpoints[1].eta == DEPARTURE + timedelta(minutes=50)
    assert sampled.checkpoints[-1].eta == DEPARTURE + timedelta(minutes=200)


def test_geometry_distance_is_scaled_to_route_distance() -> None:
    path = north_route(distance_mi=100.0, duration_min=100.0)

    sampled = sample_route(path, DEPARTURE, 50)

    assert sampled.checkpoints[1].coordinate.lat == pytest.approx(40.5, abs=0.01)
    assert sampled.checkpoints[-1].coordinate.lat == pytest.approx(41.0)


def test_rejects_naive_departure() -> None:
    with pytest.raises(InvalidTripInput):
        sample_route(north_route(50.0, 60.0), datetime(2026, 12, 29, 12, 0), 25)


def test_rejects_zero_length_geometry() -> None:
    path = RoutePath(
        route_id="route-1",
        coordinates=(Coordinate(40.0, -105.0), Coordinate(40.0, -105.0)),
        distance_mi=50.0,
        duration_min=60.0,
    )

    with pytest.raises(InvalidTripInput):
        sample_route(path, DEPARTURE, 25)
