export interface WeatherData {
  city: string;
  country: string;
  temperature: number;
  feelsLike: number;
  condition: string;
  conditionIcon: string;
  humidity: number;
  windSpeed: number;
  windDirection: string;
  pressure: number;
  uvIndex: number;
  visibility: number;
  dewPoint: number;
  sunrise: string;
  sunset: string;
  hourly: HourlyForecast[];
  daily: DailyForecast[];
}

export interface HourlyForecast {
  time: string;
  temperature: number;
  condition: string;
  icon: string;
  precipitation: number;
}

export interface DailyForecast {
  day: string;
  high: number;
  low: number;
  condition: string;
  icon: string;
  precipitation: number;
}

const cities: Record<string, WeatherData> = {
  "San Francisco": {
    city: "San Francisco",
    country: "US",
    temperature: 18,
    feelsLike: 16,
    condition: "Partly Cloudy",
    conditionIcon: "⛅",
    humidity: 72,
    windSpeed: 14,
    windDirection: "NW",
    pressure: 1013,
    uvIndex: 5,
    visibility: 16,
    dewPoint: 12,
    sunrise: "6:42 AM",
    sunset: "7:28 PM",
    hourly: [
      { time: "Now", temperature: 18, condition: "Partly Cloudy", icon: "⛅", precipitation: 0 },
      { time: "1PM", temperature: 19, condition: "Sunny", icon: "☀️", precipitation: 0 },
      { time: "2PM", temperature: 20, condition: "Sunny", icon: "☀️", precipitation: 0 },
      { time: "3PM", temperature: 20, condition: "Sunny", icon: "☀️", precipitation: 0 },
      { time: "4PM", temperature: 19, condition: "Partly Cloudy", icon: "⛅", precipitation: 5 },
      { time: "5PM", temperature: 18, condition: "Cloudy", icon: "☁️", precipitation: 10 },
      { time: "6PM", temperature: 17, condition: "Cloudy", icon: "☁️", precipitation: 15 },
      { time: "7PM", temperature: 16, condition: "Cloudy", icon: "☁️", precipitation: 20 },
      { time: "8PM", temperature: 15, condition: "Cloudy", icon: "🌙", precipitation: 10 },
      { time: "9PM", temperature: 14, condition: "Clear", icon: "🌙", precipitation: 0 },
      { time: "10PM", temperature: 13, condition: "Clear", icon: "🌙", precipitation: 0 },
      { time: "11PM", temperature: 13, condition: "Clear", icon: "🌙", precipitation: 0 },
    ],
    daily: [
      { day: "Today", high: 20, low: 12, condition: "Partly Cloudy", icon: "⛅", precipitation: 10 },
      { day: "Tue", high: 22, low: 13, condition: "Sunny", icon: "☀️", precipitation: 0 },
      { day: "Wed", high: 19, low: 11, condition: "Rain", icon: "🌧️", precipitation: 70 },
      { day: "Thu", high: 17, low: 10, condition: "Rain", icon: "🌧️", precipitation: 85 },
      { day: "Fri", high: 21, low: 12, condition: "Partly Cloudy", icon: "⛅", precipitation: 20 },
      { day: "Sat", high: 24, low: 14, condition: "Sunny", icon: "☀️", precipitation: 0 },
      { day: "Sun", high: 23, low: 13, condition: "Sunny", icon: "☀️", precipitation: 5 },
    ],
  },
  "Tokyo": {
    city: "Tokyo",
    country: "JP",
    temperature: 26,
    feelsLike: 29,
    condition: "Sunny",
    conditionIcon: "☀️",
    humidity: 65,
    windSpeed: 8,
    windDirection: "SE",
    pressure: 1008,
    uvIndex: 8,
    visibility: 12,
    dewPoint: 19,
    sunrise: "5:18 AM",
    sunset: "6:52 PM",
    hourly: [
      { time: "Now", temperature: 26, condition: "Sunny", icon: "☀️", precipitation: 0 },
      { time: "1PM", temperature: 28, condition: "Sunny", icon: "☀️", precipitation: 0 },
      { time: "2PM", temperature: 29, condition: "Sunny", icon: "☀️", precipitation: 0 },
      { time: "3PM", temperature: 29, condition: "Partly Cloudy", icon: "⛅", precipitation: 5 },
      { time: "4PM", temperature: 28, condition: "Partly Cloudy", icon: "⛅", precipitation: 10 },
      { time: "5PM", temperature: 27, condition: "Cloudy", icon: "☁️", precipitation: 20 },
      { time: "6PM", temperature: 25, condition: "Thunderstorm", icon: "⛈️", precipitation: 60 },
      { time: "7PM", temperature: 24, condition: "Rain", icon: "🌧️", precipitation: 45 },
      { time: "8PM", temperature: 23, condition: "Cloudy", icon: "🌙", precipitation: 15 },
      { time: "9PM", temperature: 22, condition: "Clear", icon: "🌙", precipitation: 0 },
      { time: "10PM", temperature: 22, condition: "Clear", icon: "🌙", precipitation: 0 },
      { time: "11PM", temperature: 21, condition: "Clear", icon: "🌙", precipitation: 0 },
    ],
    daily: [
      { day: "Today", high: 29, low: 21, condition: "Sunny", icon: "☀️", precipitation: 15 },
      { day: "Tue", high: 27, low: 20, condition: "Thunderstorm", icon: "⛈️", precipitation: 75 },
      { day: "Wed", high: 25, low: 19, condition: "Rain", icon: "🌧️", precipitation: 60 },
      { day: "Thu", high: 28, low: 21, condition: "Partly Cloudy", icon: "⛅", precipitation: 20 },
      { day: "Fri", high: 30, low: 22, condition: "Sunny", icon: "☀️", precipitation: 5 },
      { day: "Sat", high: 31, low: 23, condition: "Sunny", icon: "☀️", precipitation: 0 },
      { day: "Sun", high: 29, low: 22, condition: "Partly Cloudy", icon: "⛅", precipitation: 15 },
    ],
  },
  "London": {
    city: "London",
    country: "GB",
    temperature: 14,
    feelsLike: 12,
    condition: "Rainy",
    conditionIcon: "🌧️",
    humidity: 85,
    windSpeed: 20,
    windDirection: "SW",
    pressure: 1005,
    uvIndex: 2,
    visibility: 8,
    dewPoint: 11,
    sunrise: "5:55 AM",
    sunset: "8:45 PM",
    hourly: [
      { time: "Now", temperature: 14, condition: "Rain", icon: "🌧️", precipitation: 70 },
      { time: "1PM", temperature: 14, condition: "Rain", icon: "🌧️", precipitation: 65 },
      { time: "2PM", temperature: 15, condition: "Drizzle", icon: "🌦️", precipitation: 40 },
      { time: "3PM", temperature: 15, condition: "Cloudy", icon: "☁️", precipitation: 20 },
      { time: "4PM", temperature: 14, condition: "Cloudy", icon: "☁️", precipitation: 15 },
      { time: "5PM", temperature: 13, condition: "Partly Cloudy", icon: "⛅", precipitation: 10 },
      { time: "6PM", temperature: 13, condition: "Cloudy", icon: "☁️", precipitation: 25 },
      { time: "7PM", temperature: 12, condition: "Rain", icon: "🌧️", precipitation: 55 },
      { time: "8PM", temperature: 11, condition: "Rain", icon: "🌧️", precipitation: 60 },
      { time: "9PM", temperature: 11, condition: "Cloudy", icon: "🌙", precipitation: 30 },
      { time: "10PM", temperature: 10, condition: "Clear", icon: "🌙", precipitation: 5 },
      { time: "11PM", temperature: 10, condition: "Clear", icon: "🌙", precipitation: 0 },
    ],
    daily: [
      { day: "Today", high: 15, low: 10, condition: "Rainy", icon: "🌧️", precipitation: 70 },
      { day: "Tue", high: 16, low: 11, condition: "Cloudy", icon: "☁️", precipitation: 30 },
      { day: "Wed", high: 18, low: 12, condition: "Partly Cloudy", icon: "⛅", precipitation: 15 },
      { day: "Thu", high: 20, low: 13, condition: "Sunny", icon: "☀️", precipitation: 5 },
      { day: "Fri", high: 17, low: 11, condition: "Rain", icon: "🌧️", precipitation: 65 },
      { day: "Sat", high: 15, low: 10, condition: "Rain", icon: "🌧️", precipitation: 80 },
      { day: "Sun", high: 16, low: 11, condition: "Cloudy", icon: "☁️", precipitation: 35 },
    ],
  },
};

export const availableCities = Object.keys(cities);

export function getWeatherData(city: string): WeatherData {
  return cities[city] || cities["San Francisco"];
}
