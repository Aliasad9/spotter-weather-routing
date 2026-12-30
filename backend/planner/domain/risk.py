from __future__ import annotations

import math
from dataclasses import dataclass
from enum import IntEnum

from planner.domain.errors import InvalidWeatherReading


class RiskLevel(IntEnum):
    LOW = 0
    MODERATE = 1
    HIGH = 2
    SEVERE = 3
    NO_TRAVEL = 4

    @property
    def slug(self) -> str:
        return self.name.lower()


WIND_NO_TRAVEL_MPH = 55.0
LOAD_NO_TRAVEL_LB = 30_000.0
LOAD_SEVERE_LB = 40_000.0

LOAD_RULE_NO_TRAVEL = "Wind 45-54 mph with load > 30,000 lb → No Travel"
LOAD_RULE_SEVERE = "Wind 35-44 mph with load > 40,000 lb → Severe"


@dataclass(frozen=True)
class RiskAssessment:
    wind_base: RiskLevel
    wind_adjusted: RiskLevel
    rain: RiskLevel
    snow: RiskLevel
    overall: RiskLevel
    load_rule: str | None = None


def _validate_non_negative(name: str, value: float) -> float:
    if not math.isfinite(value) or value < 0:
        raise InvalidWeatherReading(f"{name} must be a finite non-negative number.")

    return value


def validate_load_lb(load_lb: float) -> float:
    if not math.isfinite(load_lb) or load_lb < 0:
        raise InvalidWeatherReading("Load weight must be a finite non-negative number.")

    return load_lb


def classify_wind(wind_mph: float) -> RiskLevel:
    wind = _validate_non_negative("Wind speed", wind_mph)

    if wind >= WIND_NO_TRAVEL_MPH:
        return RiskLevel.NO_TRAVEL
    if wind >= 45.0:
        return RiskLevel.SEVERE
    if wind >= 35.0:
        return RiskLevel.HIGH
    if wind >= 25.0:
        return RiskLevel.MODERATE

    return RiskLevel.LOW


def classify_rain(rain_in_hr: float) -> RiskLevel:
    rain = _validate_non_negative("Rain rate", rain_in_hr)

    if rain > 1.0:
        return RiskLevel.NO_TRAVEL
    if rain >= 0.5:
        return RiskLevel.SEVERE
    if rain >= 0.25:
        return RiskLevel.HIGH
    if rain >= 0.10:
        return RiskLevel.MODERATE

    return RiskLevel.LOW


def classify_snow(snow_in_hr: float) -> RiskLevel:
    snow = _validate_non_negative("Snowfall rate", snow_in_hr)

    if snow > 3.0:
        return RiskLevel.NO_TRAVEL
    if snow >= 2.0:
        return RiskLevel.SEVERE
    if snow >= 1.0:
        return RiskLevel.HIGH
    if snow >= 0.5:
        return RiskLevel.MODERATE

    return RiskLevel.LOW


def apply_load_rule(wind_mph: float, load_lb: float) -> tuple[RiskLevel, str | None]:
    base_risk = classify_wind(wind_mph)
    validate_load_lb(load_lb)

    if base_risk == RiskLevel.NO_TRAVEL:
        return base_risk, None

    if 45.0 <= wind_mph < 55.0 and load_lb > LOAD_NO_TRAVEL_LB:
        return RiskLevel.NO_TRAVEL, LOAD_RULE_NO_TRAVEL

    if 35.0 <= wind_mph < 45.0 and load_lb > LOAD_SEVERE_LB:
        return RiskLevel.SEVERE, LOAD_RULE_SEVERE

    return base_risk, None


def assess_weather(
    *, wind_mph: float, rain_in_hr: float, snow_in_hr: float, load_lb: float
) -> RiskAssessment:
    wind_base = classify_wind(wind_mph)
    wind_adjusted, load_rule = apply_load_rule(wind_mph, load_lb)
    rain = classify_rain(rain_in_hr)
    snow = classify_snow(snow_in_hr)
    overall = max(wind_adjusted, rain, snow)

    return RiskAssessment(
        wind_base=wind_base,
        wind_adjusted=wind_adjusted,
        rain=rain,
        snow=snow,
        overall=overall,
        load_rule=load_rule,
    )
