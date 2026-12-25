# SkyCast

**Live: https://shrivansh-skycast.netlify.app**

A weather dashboard for any city: the weather now, the next 12 hours and the week ahead. Built with React, TypeScript and Tailwind CSS, with data from Open-Meteo.

![SkyCast showing the current weather, hourly forecast and 7-day forecast for New Delhi](docs/skycast.webp)

## Features

- Real-time weather data from Open-Meteo API
- 7-day forecast with temperature ranges
- Hourly forecast with precipitation probability
- City search with autocomplete
- Responsive design for mobile and desktop
- Glassmorphism UI with smooth animations
- Dark gradient theme
- React Query for efficient data fetching and caching
- Radix UI primitives for accessible components
- Unit tests for city search and forecast data

## Tech Stack

| Category | Technology |
|----------|-----------|
| Frontend | React 18 + TypeScript |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| UI Components | Radix UI |
| Data Fetching | TanStack Query (React Query) |
| Icons | Lucide React |
| Animations | Framer Motion |
| Testing | Vitest |
| Linting | ESLint |

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run tests
npm test

# Build for production
npm run build

# Preview production build
npm run preview
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run test suite |
| `npm run test:watch` | Run tests in watch mode |

## Project Structure

```
Weather/
  src/
    components/
      ui/                   # Radix UI component primitives
      NavLink.tsx           # Navigation component
    pages/
      Index.tsx             # Main weather dashboard
      NotFound.tsx           # 404 page
    App.tsx                  # Router configuration + providers
    App.css                  # Global styles
  public/
  tailwind.config.ts
  vite.config.ts
  vitest.config.ts
  package.json
```

## Testing

`npm test` checks the city search and how Open-Meteo's answers become the forecast: rounding, conditions, icons, wind direction and missing values.

## API

Weather data is sourced from [Open-Meteo](https://open-meteo.com/) — a free, open-source weather API that requires no API key.
