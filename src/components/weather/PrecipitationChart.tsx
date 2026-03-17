import { motion } from "framer-motion";
import type { HourlyForecast } from "@/lib/weatherData";

interface Props {
  hourly: HourlyForecast[];
}

export function PrecipitationChart({ hourly }: Props) {
  const maxPrecip = Math.max(...hourly.map(h => h.precipitation), 10);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.85, duration: 0.6 }}
      className="glass-card rounded-2xl p-5"
    >
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-4">
        Precipitation
      </p>
      <div className="flex items-end gap-2 h-24">
        {hourly.map((hour, i) => {
          const height = (hour.precipitation / maxPrecip) * 100;
          return (
            <div key={hour.time} className="flex-1 flex flex-col items-center gap-1">
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: `${Math.max(height, 4)}%` }}
                transition={{ delay: 0.9 + i * 0.04, duration: 0.5 }}
                className="w-full rounded-t-md"
                style={{
                  background: hour.precipitation > 40
                    ? "hsl(200 80% 55%)"
                    : hour.precipitation > 0
                    ? "hsl(200 80% 55% / 0.4)"
                    : "hsl(220 20% 20%)",
                }}
              />
              <span className="text-[9px] text-muted-foreground">{hour.time}</span>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
