import math

import pytest
from planner.domain.errors import InvalidWeatherReading
from planner.domain.risk import (
    LOAD_RULE_NO_TRAVEL,
    LOAD_RULE_SEVERE,
    RiskLevel,
    apply_load_rule,
    assess_weather,
    classify_rain,
    classify_snow,
    classify_wind,
)


@pytest.mark.parametrize(
    ("wind", "expected"),
    [
        (0.0, RiskLevel.LOW),
        (24.999, RiskLevel.LOW),
        (25.0, RiskLevel.MODERATE),
        (34.999, RiskLevel.MODERATE),
        (35.0, RiskLevel.HIGH),
        (44.999, RiskLevel.HIGH),
        (45.0, RiskLevel.SEVERE),
        (54.999, RiskLevel.SEVERE),
        (55.0, RiskLevel.NO_TRAVEL),
        (80.0, RiskLevel.NO_TRAVEL),
    ],
)
def test_classify_wind_boundaries(wind: float, expected: RiskLevel) -> None:
    assert classify_wind(wind) is expected


@pytest.mark.parametrize(
    ("rain", "expected"),
    [
        (0.0, RiskLevel.LOW),
        (0.099, RiskLevel.LOW),
        (0.10, RiskLevel.MODERATE),
        (0.249, RiskLevel.MODERATE),
        (0.25, RiskLevel.HIGH),
        (0.499, RiskLevel.HIGH),
        (0.50, RiskLevel.SEVERE),
        (1.00, RiskLevel.SEVERE),
        (1.001, RiskLevel.NO_TRAVEL),
    ],
)
def test_classify_rain_boundaries(rain: float, expected: RiskLevel) -> None:
    assert classify_rain(rain) is expected


@pytest.mark.parametrize(
    ("snow", "expected"),
    [
        (0.0, RiskLevel.LOW),
        (0.499, RiskLevel.LOW),
        (0.5, RiskLevel.MODERATE),
        (0.999, RiskLevel.MODERATE),
        (1.0, RiskLevel.HIGH),
        (1.999, RiskLevel.HIGH),
        (2.0, RiskLevel.SEVERE),
        (3.0, RiskLevel.SEVERE),
        (3.001, RiskLevel.NO_TRAVEL),
    ],
)
def test_classify_snow_boundaries(snow: float, expected: RiskLevel) -> None:
    assert classify_snow(snow) is expected


@pytest.mark.parametrize(
    ("wind", "load", "expected", "rule"),
    [
        (54.9, 30_000.0, RiskLevel.SEVERE, None),
        (54.9, 30_001.0, RiskLevel.NO_TRAVEL, LOAD_RULE_NO_TRAVEL),
        (45.0, 40_001.0, RiskLevel.NO_TRAVEL, LOAD_RULE_NO_TRAVEL),
        (35.0, 40_000.0, RiskLevel.HIGH, None),
        (35.0, 40_001.0, RiskLevel.SEVERE, LOAD_RULE_SEVERE),
        (44.9, 80_000.0, RiskLevel.SEVERE, LOAD_RULE_SEVERE),
        (55.0, 0.0, RiskLevel.NO_TRAVEL, None),
        (20.0, 80_000.0, RiskLevel.LOW, None),
    ],
)
def test_apply_load_rule_strict_thresholds(
    wind: float, load: float, expected: RiskLevel, rule: str | None
) -> None:
    risk, applied_rule = apply_load_rule(wind, load)

    assert risk is expected
    assert applied_rule == rule


def test_assess_weather_uses_worst_condition() -> None:
    assessment = assess_weather(wind_mph=36.0, rain_in_hr=0.30, snow_in_hr=2.5, load_lb=45_000.0)

    assert assessment.wind_base is RiskLevel.HIGH
    assert assessment.wind_adjusted is RiskLevel.SEVERE
    assert assessment.rain is RiskLevel.HIGH
    assert assessment.snow is RiskLevel.SEVERE
    assert assessment.overall is RiskLevel.SEVERE
    assert assessment.load_rule == LOAD_RULE_SEVERE


def test_assess_weather_load_override_dominates_other_conditions() -> None:
    assessment = assess_weather(wind_mph=50.0, rain_in_hr=0.0, snow_in_hr=0.0, load_lb=30_001.0)

    assert assessment.overall is RiskLevel.NO_TRAVEL
    assert assessment.load_rule == LOAD_RULE_NO_TRAVEL


@pytest.mark.parametrize("bad_value", [-0.1, math.nan, math.inf])
def test_rejects_invalid_weather_values(bad_value: float) -> None:
    with pytest.raises(InvalidWeatherReading):
        classify_wind(bad_value)


@pytest.mark.parametrize("bad_load", [-1.0, math.nan, math.inf])
def test_rejects_invalid_load_values(bad_load: float) -> None:
    with pytest.raises(InvalidWeatherReading):
        assess_weather(wind_mph=10.0, rain_in_hr=0.0, snow_in_hr=0.0, load_lb=bad_load)
