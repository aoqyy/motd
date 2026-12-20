const WEATHER_CACHE_KEY = "motd:weather";
const WEATHER_TTL = 30 * 60 * 1000;
const WEATHER_CODES = {
  0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
  56: "Freezing drizzle", 57: "Freezing drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain",
  66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow",
  77: "Snow grains", 80: "Light showers", 81: "Showers", 82: "Heavy showers",
  85: "Snow showers", 86: "Heavy snow showers", 95: "Thunderstorm",
  96: "Thunderstorm with hail", 99: "Thunderstorm with hail",
};

async function geocode(name, signal) {
  const res = await fetchIntegration(`https://geocoding-api.open-meteo.com/v1/search?count=1&format=json&name=${encodeURIComponent(name)}`, { signal });
  if (!res.ok) throw new Error("Geocoding unavailable");
  const place = (await res.json()).results?.[0];
  return typeof place?.name === "string" && Number.isFinite(place.latitude) && Number.isFinite(place.longitude)
    ? { name: place.name, lat: place.latitude, lon: place.longitude } : null;
}

async function fetchWeather({ lat, lon }, signal) {
  const params = new URLSearchParams({
    latitude: lat, longitude: lon,
    current: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m",
    daily: "temperature_2m_max,temperature_2m_min",
    wind_speed_unit: "ms", timezone: "auto", forecast_days: 1,
  });
  const res = await fetchIntegration(`https://api.open-meteo.com/v1/forecast?${params}`, { signal });
  if (!res.ok) throw new Error("Forecast unavailable");
  const { current, daily } = await res.json();
  const weather = {
    temp: current.temperature_2m, feels: current.apparent_temperature,
    code: current.weather_code, wind: current.wind_speed_10m,
    max: daily.temperature_2m_max[0], min: daily.temperature_2m_min[0],
  };
  if (!Object.values(weather).every(Number.isFinite)) throw new Error("Invalid weather response");
  return weather;
}

function knownWeatherCity(city) {
  if (Number.isFinite(city.lat) && Number.isFinite(city.lon)) return city;
  const saved = readLocal("motd:geocode");
  return saved?.query === city.name && Number.isFinite(saved.city?.lat) && Number.isFinite(saved.city?.lon)
    ? saved.city : null;
}

function readWeatherCache(city) {
  if (!city) return null;
  return [readLocal(WEATHER_CACHE_KEY), readLocal("start:weather")].find((cache) =>
    cache?.weather && Number.isFinite(cache.weather.temp) && Number.isFinite(cache.time) &&
    cache.lat === city.lat && cache.lon === city.lon);
}

const deg = (temperature) => `${Math.round(temperature)}°`;

function createWeather(el) {
  el.innerHTML = `<h2>Weather</h2><div class="weather-main"><span class="weather-temp"></span><span class="weather-desc"></span></div>
    <p class="weather-place muted"></p><p class="weather-forecast muted"></p>`;
  const temp = el.querySelector(".weather-temp");
  const desc = el.querySelector(".weather-desc");
  const place = el.querySelector(".weather-place");
  const forecast = el.querySelector(".weather-forecast");

  function show(city, weather, note) {
    temp.textContent = weather ? deg(weather.temp) : "";
    desc.textContent = weather ? WEATHER_CODES[weather.code] ?? "Conditions unknown" : note;
    place.textContent = weather ? [city.name, note].filter(Boolean).join(" · ") : "";
    forecast.textContent = weather
      ? `${deg(weather.min)} / ${deg(weather.max)} · feels ${deg(weather.feels)} · wind ${Math.round(weather.wind)} m/s`
      : "";
  }

  return timedWidget(async (config, signal) => {
    forecast.hidden = !config.forecast;
    const preference = data.city;
    let city = knownWeatherCity(preference);
    let cache;
    try {
      if (!city && navigator.onLine) {
        show(null, null, `Finding ${preference.name}…`);
        city = await geocode(preference.name, signal);
        if (signal.aborted) return;
        if (!city) {
          show(null, null, `City unavailable: ${preference.name}`);
          return;
        }
        cacheLocal("motd:geocode", { query: preference.name, city });
      }

      cache = readWeatherCache(city);
      if (!navigator.onLine) {
        show(city, cache?.weather, cache ? "cached · offline" : "Offline · weather unavailable");
        return;
      }
      if (cache && Date.now() - cache.time < WEATHER_TTL) {
        show(city, cache.weather);
        return;
      }
      show(city, cache?.weather, cache ? "cached" : `Loading ${city.name}…`);
      const weather = await fetchWeather(city, signal);
      if (signal.aborted) return;
      cacheLocal(WEATHER_CACHE_KEY, { lat: city.lat, lon: city.lon, time: Date.now(), weather });
      show(city, weather);
    } catch {
      if (!signal.aborted) show(city, cache?.weather, cache ? "cached · update failed" : `Weather unavailable for ${preference.name}`);
    }
  }, {
    interval: () => WEATHER_TTL,
    key: (config) => JSON.stringify([data.city, config.forecast]),
    refreshOnConnect: true,
  });
}
