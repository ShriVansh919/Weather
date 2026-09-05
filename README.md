# 🌤️ SkyCast — Professional Weather Dashboard

A modern, premium weather application built with React, TypeScript, and Tailwind CSS. Features a beautiful dark theme with glassmorphism effects, real-time weather data from Open-Meteo, and a responsive design that works on mobile and desktop.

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
- Playwright test suite included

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
| Testing | Playwright + Vitest |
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
  playwright.config.ts
  package.json
```

## Testing

This project includes:
- **Vitest** for unit and component tests
- **Playwright** for end-to-end browser testing

## API

Weather data is sourced from [Open-Meteo](https://open-meteo.com/) — a free, open-source weather API that requires no API key.

## License

MIT
