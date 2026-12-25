import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchWeatherData, searchCities } from "./weatherApi";

const answer = (body: unknown) => {
  const fetch = vi.fn(async (_url: string) => ({ json: async () => body }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
};
afterEach(() => vi.unstubAllGlobals());

describe("searchCities", () => {
  it("does not ask the API about a single letter", async () => {
    const fetch = answer({});
    expect(await searchCities("D")).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("puts the biggest cities first and keeps ten", async () => {
    answer({ results: Array.from({ length: 15 }, (_, i) => ({ id: i, name: `City ${i}`, population: i * 100 })) });
    const cities = await searchCities("City");
    expect(cities).toHaveLength(10);
    expect(cities[0].name).toBe("City 14");
  });
  it("escapes what was typed", async () => {
    const fetch = answer({ results: [] });
    await searchCities("New York&count=1");
    expect(fetch.mock.calls[0][0]).toContain("name=New%20York%26count%3D1&count=15");
  });
  it("returns nothing when no city matches", async () => {
    answer({});
    expect(await searchCities("zzzz")).toEqual([]);
  });
});

describe("fetchWeatherData", () => {
  const delhi = { id: 1, name: "New Delhi", country: "India", latitude: 28.6, longitude: 77.2 };
  const days = Array.from({ length: 7 }, (_, i) => `2026-01-0${i + 1}`);
  const hours = days.flatMap((d) => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, "0")}:00`));
  const forecast = (current = {}) => ({
    current: {
      temperature_2m: 19.6,
      relative_humidity_2m: 50,
      apparent_temperature: 18.4,
      weather_code: 0,
      wind_speed_10m: 7.5,
      wind_direction_10m: 90,
      surface_pressure: 1012.3,
      is_day: 1,
      ...current,
    },
    hourly: { time: hours, temperature_2m: hours.map(() => 20.4), weather_code: hours.map(() => 61), precipitation_probability: hours.map(() => 80) },
    daily: {
      time: days,
      temperature_2m_max: days.map(() => 25.5),
      temperature_2m_min: days.map(() => 13.7),
      weather_code: days.map(() => 95),
      precipitation_probability_max: days.map(() => null),
      sunrise: days.map((d) => `${d}T07:10`),
      sunset: days.map((d) => `${d}T17:35`),
      uv_index_max: days.map(() => 4.4),
    },
  });
  beforeEach(() => void answer(forecast()));

  it("rounds the current weather and names it", async () => {
    expect(await fetchWeatherData(delhi)).toMatchObject({
      city: "New Delhi",
      temperature: 20,
      feelsLike: 18,
      condition: "Clear Sky",
      conditionIcon: "☀️",
      windDirection: "E",
      dewPoint: 10,
    });
  });
  it("shows a moon for a clear night", async () => {
    answer(forecast({ is_day: 0 }));
    expect((await fetchWeatherData(delhi)).conditionIcon).toBe("🌙");
  });
  it("turns a wind just west of north back into N", async () => {
    answer(forecast({ wind_direction_10m: 350 }));
    expect((await fetchWeatherData(delhi)).windDirection).toBe("N");
  });
  it("gives the next 12 hours, starting now", async () => {
    const { hourly } = await fetchWeatherData(delhi);
    expect(hourly).toHaveLength(12);
    expect(hourly[0]).toMatchObject({ time: "Now", temperature: 20, condition: "Rain", precipitation: 80 });
  });
  it("gives seven days, starting today, and reads a missing rain chance as 0", async () => {
    const { daily } = await fetchWeatherData(delhi);
    expect(daily).toHaveLength(7);
    expect(daily[0]).toMatchObject({ day: "Today", high: 26, low: 14, condition: "Thunderstorm", precipitation: 0 });
  });
});
