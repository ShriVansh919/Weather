import { motion } from "framer-motion";
import type { WeatherData } from "@/lib/weatherData";

interface Props {
  data: WeatherData;
}

export function CurrentWeather({ data }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      className="glass rounded-3xl p-8 text-center mb-6"
    >
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="text-muted-foreground text-sm font-medium tracking-widest uppercase mb-2"
      >
        {data.city}, {data.country}
      </motion.p>

      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.3, type: "spring", stiffness: 200, damping: 20 }}
        className="text-7xl mb-2 animate-float"
      >
        {data.conditionIcon}
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.6 }}
        className="text-8xl font-display font-bold gradient-text-warm leading-none mb-1"
      >
        {data.temperature}°
      </motion.h1>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="text-foreground/80 text-lg font-medium"
      >
        {data.condition}
      </motion.p>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="text-muted-foreground text-sm mt-1"
      >
        Feels like {data.feelsLike}° · H:{data.daily[0]?.high}° L:{data.daily[0]?.low}°
      </motion.p>
    </motion.div>
  );
}
