import { motion } from "framer-motion";
import type { DailyForecast as DailyType } from "@/lib/weatherData";

interface Props {
  daily: DailyType[];
}

export function DailyForecast({ daily }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.7, duration: 0.6 }}
      className="glass-card rounded-2xl p-5"
    >
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-4">
        7-Day Forecast
      </p>
      <div className="space-y-3">
        {daily.map((day, i) => {
          const range = day.high - day.low;
          const maxRange = Math.max(...daily.map(d => d.high)) - Math.min(...daily.map(d => d.low));
          const barWidth = (range / maxRange) * 100;
          const barOffset = ((day.low - Math.min(...daily.map(d => d.low))) / maxRange) * 100;

          return (
            <motion.div
              key={day.day}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.8 + i * 0.07 }}
              className="flex items-center gap-3"
            >
              <span className="text-sm font-medium text-foreground/80 w-12">{day.day}</span>
              <span className="text-xl w-8 text-center">{day.icon}</span>
              <span className="text-sm text-muted-foreground w-8 text-right">{day.low}°</span>
              <div className="flex-1 h-1.5 bg-secondary rounded-full relative mx-2">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${barWidth}%` }}
                  transition={{ delay: 1 + i * 0.07, duration: 0.5 }}
                  className="absolute h-full rounded-full"
                  style={{
                    left: `${barOffset}%`,
                    background: `linear-gradient(90deg, hsl(200 80% 55%), hsl(38 95% 60%))`,
                  }}
                />
              </div>
              <span className="text-sm font-semibold text-foreground w-8">{day.high}°</span>
              {day.precipitation > 0 && (
                <span className="text-[10px] text-accent font-medium w-8">{day.precipitation}%</span>
              )}
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}
