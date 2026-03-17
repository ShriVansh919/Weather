import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, MapPin, Loader2 } from "lucide-react";
import { searchCities, type GeoCity } from "@/lib/weatherApi";

interface Props {
  currentCity: string;
  onCitySelect: (city: GeoCity) => void;
}

export function CitySearch({ currentCity, onCitySelect }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeoCity[]>([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  const containerRef = useRef<HTMLDivElement>(null);

  const doSearch = useCallback(async (q: string) => {
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const cities = await searchCities(q);
      setResults(cities);
    } catch {
      setResults([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(query), 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, doSearch]);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => setOpen(!open)}
        className="glass-card rounded-2xl px-4 py-3 flex items-center gap-3 w-full"
      >
        <Search className="w-4 h-4 text-muted-foreground" />
        <span className="text-sm text-muted-foreground truncate">
          {currentCity || "Search city..."}
        </span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="absolute top-full mt-2 left-0 right-0 z-50 glass-card rounded-2xl p-3 border border-border"
          >
            <div className="flex items-center gap-2 px-2 py-2 border-b border-border mb-2">
              <Search className="w-3.5 h-3.5 text-muted-foreground" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any city worldwide..."
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
              />
              {loading && <Loader2 className="w-3.5 h-3.5 text-muted-foreground animate-spin" />}
            </div>
            <div className="max-h-56 overflow-y-auto space-y-0.5">
              {results.map((city) => (
                <button
                  key={city.id}
                  onClick={() => {
                    onCitySelect(city);
                    setOpen(false);
                    setQuery("");
                    setResults([]);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-sm flex items-center gap-2 transition-colors text-foreground/80 hover:bg-secondary"
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {city.name}
                    {city.admin1 && <span className="text-muted-foreground">, {city.admin1}</span>}
                    <span className="text-muted-foreground"> — {city.country}</span>
                  </span>
                </button>
              ))}
              {!loading && query.length >= 2 && results.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">No cities found</p>
              )}
              {query.length < 2 && (
                <p className="text-xs text-muted-foreground text-center py-4">Type at least 2 characters to search</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
