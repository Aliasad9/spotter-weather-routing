class DomainError(ValueError):
    code = "domain_error"


class InvalidTripInput(DomainError):
    code = "invalid_trip"


class DepartureOutOfRange(DomainError):
    code = "departure_out_of_range"


class InvalidWeatherReading(DomainError):
    code = "invalid_weather_reading"


class WeatherDataUnavailable(DomainError):
    code = "weather_data_unavailable"


class RouteNotFound(DomainError):
    code = "route_not_found"
