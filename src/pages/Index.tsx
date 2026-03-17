import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import type { WeatherData } from "@/lib/weatherData";
import { fetchWeatherData, type GeoCity } from "@/lib/weatherApi";
import { CurrentWeather } from "@/components/weather/CurrentWeather";
import { HourlyForecast } from "@/components/weather/HourlyForecast";
import { DailyForecast } from "@/components/weather/DailyForecast";
import { WeatherMetrics } from "@/components/weather/WeatherMetrics";
import { CitySearch } from "@/components/weather/CitySearch";
import { PrecipitationChart } from "@/components/weather/PrecipitationChart";
import { Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const defaultCity: GeoCity = {
  id: 1261481,
  name: "New Delhi",
  country: "India",
  admin1: "Delhi",
  latitude: 28.6139,
  longitude: 77.209,
};

const Index = () => {
  const [city, setCity] = useState<GeoCity>(defaultCity);
  const [data, setData] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchWeatherData(city).then((result) => {
      if (!cancelled) {
        setData(result);
        setLoading(false);
      }
    }).catch(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [city]);

  const handleCitySelect = (selected: GeoCity) => {
    setCity(selected);
  };

  return (
    <div className="weather-bg min-h-screen relative">
      <div className="relative z-10 max-w-5xl mx-auto px-4 py-8">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center justify-between mb-6"
        >
          <h2 className="font-display text-lg font-bold gradient-text-aurora">
            SkyCast
          </h2>
          <div className="w-72">
            <CitySearch currentCity={`${city.name}, ${city.country}`} onCitySelect={handleCitySelect} />
          </div>
        </motion.header>

        {loading || !data ? (
          <div className="space-y-4">
            {/* Current weather skeleton */}
            <div className="glass rounded-3xl p-8 text-center mb-6">
              <Skeleton className="h-4 w-32 mx-auto mb-2" />
              <Skeleton className="h-16 w-16 mx-auto mb-2 rounded-full" />
              <Skeleton className="h-20 w-40 mx-auto mb-1" />
              <Skeleton className="h-6 w-24 mx-auto mb-1" />
              <Skeleton className="h-4 w-48 mx-auto" />
            </div>

            {/* Dashboard grid skeleton */}
            <div className="space-y-4">
              <Skeleton className="h-32 rounded-2xl glass" />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Skeleton className="h-64 rounded-2xl glass" />
                <Skeleton className="h-64 rounded-2xl glass" />
              </div>
              <Skeleton className="h-48 rounded-2xl glass" />
            </div>
          </div>
        ) : (
          <>
            {/* Current weather hero */}
            <CurrentWeather data={data} />

            {/* Dashboard grid */}
            <div className="space-y-4 mt-6">
              <HourlyForecast hourly={data.hourly} />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <DailyForecast daily={data.daily} />
                <PrecipitationChart hourly={data.hourly} />
              </div>
              <WeatherMetrics data={data} />
            </div>
          </>
        )}

        {/* Footer */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.5 }}
          className="text-center text-xs text-muted-foreground mt-10 pb-6"
        >
          Powered by Open-Meteo · Built with SkyCast
        </motion.p>
      </div>
    </div>
  );
};

export default Index;
