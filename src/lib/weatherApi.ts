import type { WeatherData, HourlyForecast, DailyForecast } from "./weatherData";

export interface GeoCity {
  id: number;
  name: string;
  country: string;
  admin1?: string; // state/region
  latitude: number;
  longitude: number;
  population?: number;
}

export async function searchCities(query: string): Promise<GeoCity[]> {
  if (!query || query.length < 2) return [];
  const res = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=15&language=en&format=json`
  );
  const data = await res.json();
  const cities: GeoCity[] = (data.results || []).map((r: any) => ({
    id: r.id,
    name: r.name,
    country: r.country,
    admin1: r.admin1,
    latitude: r.latitude,
    longitude: r.longitude,
    population: r.population || 0,
  }));
  // Sort by population so major cities appear first
  return cities.sort((a, b) => (b.population || 0) - (a.population || 0)).slice(0, 10);
}

function getWeatherIcon(code: number, isDay: boolean): string {
  if (code === 0) return isDay ? "☀️" : "🌙";
  if (code <= 3) return isDay ? "⛅" : "🌙";
  if (code <= 48) return "🌫️";
  if (code <= 57) return "🌦️";
  if (code <= 67) return "🌧️";
  if (code <= 77) return "🌨️";
  if (code <= 82) return "🌧️";
  if (code <= 86) return "🌨️";
  if (code >= 95) return "⛈️";
  return "☁️";
}

function getCondition(code: number): string {
  if (code === 0) return "Clear Sky";
  if (code <= 3) return "Partly Cloudy";
  if (code <= 48) return "Foggy";
  if (code <= 57) return "Drizzle";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Rain Showers";
  if (code <= 86) return "Snow Showers";
  if (code >= 95) return "Thunderstorm";
  return "Cloudy";
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  if (h === new Date().getHours()) return "Now";
  return h === 0 ? "12AM" : h < 12 ? `${h}AM` : h === 12 ? "12PM" : `${h - 12}PM`;
}

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export async function fetchWeatherData(city: GeoCity): Promise<WeatherData> {
  const { latitude, longitude } = city;
  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,is_day` +
    `&hourly=temperature_2m,weather_code,precipitation_probability` +
    `&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max,sunrise,sunset,uv_index_max` +
    `&timezone=auto&forecast_days=7`
  );
  const data = await res.json();

  const current = data.current;
  const isDay = current.is_day === 1;
  const nowHour = new Date().getHours();

  // Get next 12 hours of hourly data
  const hourlyStartIndex = nowHour;
  const hourly: HourlyForecast[] = [];
  for (let i = 0; i < 12 && hourlyStartIndex + i < data.hourly.time.length; i++) {
    const idx = hourlyStartIndex + i;
    const code = data.hourly.weather_code[idx];
    hourly.push({
      time: formatTime(data.hourly.time[idx]),
      temperature: Math.round(data.hourly.temperature_2m[idx]),
      condition: getCondition(code),
      icon: getWeatherIcon(code, idx < (data.daily.sunrise[0] ? 18 : 18) && idx > 6),
      precipitation: data.hourly.precipitation_probability[idx] || 0,
    });
  }

  // Daily forecast
  const daily: DailyForecast[] = data.daily.time.map((t: string, i: number) => {
    const code = data.daily.weather_code[i];
    const date = new Date(t);
    return {
      day: i === 0 ? "Today" : dayNames[date.getDay()],
      high: Math.round(data.daily.temperature_2m_max[i]),
      low: Math.round(data.daily.temperature_2m_min[i]),
      condition: getCondition(code),
      icon: getWeatherIcon(code, true),
      precipitation: data.daily.precipitation_probability_max[i] || 0,
    };
  });

  const windDir = current.wind_direction_10m;
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const windDirection = dirs[Math.round(windDir / 45) % 8];

  const sunrise0 = data.daily.sunrise[0];
  const sunset0 = data.daily.sunset[0];

  return {
    city: city.name,
    country: city.country,
    temperature: Math.round(current.temperature_2m),
    feelsLike: Math.round(current.apparent_temperature),
    condition: getCondition(current.weather_code),
    conditionIcon: getWeatherIcon(current.weather_code, isDay),
    humidity: current.relative_humidity_2m,
    windSpeed: Math.round(current.wind_speed_10m),
    windDirection,
    pressure: Math.round(current.surface_pressure),
    uvIndex: Math.round(data.daily.uv_index_max[0] || 0),
    visibility: 10, // Open-Meteo free tier doesn't include visibility
    dewPoint: Math.round(current.temperature_2m - ((100 - current.relative_humidity_2m) / 5)),
    sunrise: sunrise0 ? new Date(sunrise0).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "N/A",
    sunset: sunset0 ? new Date(sunset0).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "N/A",
    hourly,
    daily,
  };
}
