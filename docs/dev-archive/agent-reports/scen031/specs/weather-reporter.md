# REQUIREMENTS — weather-reporter

CLI tool: report the local weather when called.

## CLI
```
weather-reporter [OPTIONS]
```
- default: detect location by IP, fetch current weather, print a formatted report.
- `--location "City[, Country]"` — geocode a named place instead of IP detection.
- `--lat LAT --lon LON` — explicit coordinates (skip geolocation).
- `--units {metric,imperial}` — default `metric` (°C, km/h) / imperial (°F, mph).
- `--json` — print the raw fetched data as JSON, no formatting.
- `-v/--verbose` — verbose logging.

## Data sources (NO API KEY, stdlib urllib only)
- IP geolocation: `https://ipapi.co/json/` → latitude, longitude, city, country.
- Named-place geocoding: `https://geocoding-api.open-meteo.com/v1/search?name=...`.
- Current weather: `https://api.open-meteo.com/v1/forecast` with
  `current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m`
  and `wind_speed_unit`/`temperature_unit` set per `--units`.
- WMO `weather_code` → human description + emoji (own mapping table in `src/`).
All network via `urllib.request` with a timeout; one retry with backoff on
transient network error; fail-fast with a clear stderr message + exit 2 if the
network/API is unreachable.

## Output (formatted mode)
Location (city, country), local time of observation, condition (emoji + text),
temperature, feels-like, humidity, wind speed, precipitation. Units labeled.

## Tests (real code, NO mocking of the weather service)
Unit-test the PURE functions with real assertions (these are real tests, not
mocks): WMO-code → description/emoji mapping for several codes; units labels &
any conversion; report formatting from a sample data dict; forecast/geocoding URL
builders; arg parsing. PLUS one LIVE integration test that actually calls
open-meteo (NOT mocked) — mark it slow (🐌) and `skip` it when the network is
unreachable so offline CI stays green. Never mock the weather API.
Every test function: one-line docstring describing intent.

## Packaging
`[project.scripts]` → `weather-reporter = "src.entrypoint:main"`.
`dependencies = []` (stdlib urllib). `README.md` usage + sample. CHANGELOG Added.

## Acceptance
`make lint`, `make format-check`, `make typecheck`, `make test` green locally + CI
(the live test skips cleanly when offline).
