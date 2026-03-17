import { motion } from "framer-motion";
import type { HourlyForecast as HourlyType } from "@/lib/weatherData";

interface Props {
  hourly: HourlyType[];
}

export function HourlyForecast({ hourly }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5, duration: 0.6 }}
      className="glass-card rounded-2xl p-5"
    >
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-4">
        Hourly Forecast
      </p>
      <div className="flex gap-5 overflow-x-auto scrollbar-hide pb-1">
        {hourly.map((hour, i) => (
          <motion.div
            key={hour.time}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 + i * 0.05 }}
            className="flex flex-col items-center gap-2 min-w-[50px]"
          >
            <span className="text-xs text-muted-foreground font-medium">{hour.time}</span>
            <span className="text-2xl">{hour.icon}</span>
            <span className="text-sm font-semibold text-foreground">{hour.temperature}°</span>
            {hour.precipitation > 0 && (
              <span className="text-[10px] text-accent font-medium">{hour.precipitation}%</span>
            )}
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
