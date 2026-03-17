import { motion } from "framer-motion";
import { Droplets, Wind, Sun, Gauge, Eye, Thermometer, Sunrise, Sunset } from "lucide-react";
import type { WeatherData } from "@/lib/weatherData";

interface Props {
  data: WeatherData;
}

interface MetricCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail?: string;
  index: number;
}

function MetricCard({ icon, label, value, detail, index }: MetricCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.9 + index * 0.08, duration: 0.4 }}
      className="glass-card rounded-2xl p-4 flex flex-col gap-3"
    >
      <div className="flex items-center gap-2">
        <div className="metric-icon">{icon}</div>
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</span>
      </div>
      <div>
        <p className="text-2xl font-display font-bold text-foreground">{value}</p>
        {detail && <p className="text-xs text-muted-foreground mt-0.5">{detail}</p>}
      </div>
    </motion.div>
  );
}

export function WeatherMetrics({ data }: Props) {
  const metrics = [
    {
      icon: <Droplets className="w-5 h-5 text-accent" />,
      label: "Humidity",
      value: `${data.humidity}%`,
      detail: `Dew point ${data.dewPoint}°`,
    },
    {
      icon: <Wind className="w-5 h-5 text-accent" />,
      label: "Wind",
      value: `${data.windSpeed} km/h`,
      detail: `Direction: ${data.windDirection}`,
    },
    {
      icon: <Sun className="w-5 h-5 text-primary" />,
      label: "UV Index",
      value: `${data.uvIndex}`,
      detail: data.uvIndex <= 2 ? "Low" : data.uvIndex <= 5 ? "Moderate" : data.uvIndex <= 7 ? "High" : "Very High",
    },
    {
      icon: <Gauge className="w-5 h-5 text-accent" />,
      label: "Pressure",
      value: `${data.pressure} hPa`,
      detail: "Standard",
    },
    {
      icon: <Eye className="w-5 h-5 text-foreground/60" />,
      label: "Visibility",
      value: `${data.visibility} km`,
      detail: data.visibility > 10 ? "Clear" : "Reduced",
    },
    {
      icon: <Thermometer className="w-5 h-5 text-primary" />,
      label: "Feels Like",
      value: `${data.feelsLike}°`,
      detail: data.feelsLike < data.temperature ? "Cooler than actual" : "Warmer than actual",
    },
    {
      icon: <Sunrise className="w-5 h-5 text-primary" />,
      label: "Sunrise",
      value: data.sunrise,
      detail: "Golden hour",
    },
    {
      icon: <Sunset className="w-5 h-5 text-primary" />,
      label: "Sunset",
      value: data.sunset,
      detail: "Blue hour",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {metrics.map((m, i) => (
        <MetricCard key={m.label} {...m} index={i} />
      ))}
    </div>
  );
}
