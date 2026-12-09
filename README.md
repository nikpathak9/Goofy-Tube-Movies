# Goofy Tube

A responsive movie and series discovery experience powered by TMDB and YouTube. Goofy Tube combines cinematic browsing, regional watch availability, custom trailer playback, and a per-profile watch list in one dark streaming interface.

[Explore the live website](https://goofy-tube.netlify.app/)

![Goofy Tube homepage](docs/screenshots/home.jpg)

## Features

- Cinematic homepage carousel with trailer playback and synchronized progress
- Poster cards with compact metadata, two-line hover descriptions, and watch-list actions without shifting neighboring cards
- Infinite-scrolling Movies and Series pages with genre and sorting controls
- Dedicated search page with debounced queries, suggestions, filters, sorting, and results
- Cinematic movie and series details with a two-line synopsis, Read more, cast and gallery rails, recommendations, and trailers
- Stable floating navigation with collection-aware active states, keyboard search shortcuts, and an accessible mobile menu
- Regional OTT availability from TMDB and JustWatch, defaulting to India
- Custom Video.js player with seeking, volume, keyboard shortcuts, fullscreen, and PiP
- Native fullscreen where supported and an iPhone-safe full-window fallback
- Native PiP for compatible media, with an in-app floating-player fallback for YouTube
- Local profile authentication and a user-specific watch list
- Responsive layouts, visible focus states, reduced-motion support, and accessible controls

## Screenshots

These captures show the current local UI. Titles, artwork, ratings, and availability come from TMDB and may change over time.

### Movies and Series

Collection headers, genre filters, sorting, and responsive poster grids share the same design. More titles load as the user reaches the end of the collection.

![Movies collection with genre and sorting controls](docs/screenshots/movies.jpg)

![Series collection with responsive poster cards](docs/screenshots/series.jpg)

### Search

Search has its own page with title suggestions, media-type filters, sorting, and responsive results. Open it from the navbar or with `⌘K`, `Ctrl+K`, or `/`.

![Dedicated search page showing results for Dune](docs/screenshots/search.jpg)

### Title details

A cinematic hero brings together the poster, title, rating, two-line synopsis, trailer, and authenticated watch-list actions. Streaming availability and the About panel sit directly below it.

![Dune Part Two details with streaming availability and film information](docs/screenshots/details.jpg)

### Watch availability

Provider availability is grouped by streaming, free, ad-supported, rental, and purchase options when listings exist. India is selected by default; users can choose another region. The watch-options link opens TMDB's regional availability page.

![India watch-provider availability](docs/screenshots/watch-providers.jpg)

### Trailer player

The contained 16:9 player includes touch-friendly playback controls, a mini-player fallback, fullscreen, a two-line expandable synopsis, authenticated watch-list actions, and keyboard-shortcut help.

![Custom trailer player](docs/screenshots/player.jpg)

### Authentication

![Sign-in page](docs/screenshots/sign-in.jpg)

### Mobile navigation

The mobile menu keeps the main collections, search, and account access within reach. It supports keyboard focus containment, Escape to close, and reduced motion.

<img src="docs/screenshots/mobile-menu.jpg" alt="Mobile navigation with Home, Movies, Series, search, and sign-in controls" width="390" />

## Tech stack

- React 19 and React Router
- Redux Toolkit
- Vite
- Tailwind CSS 4 with shared design tokens
- Video.js with the YouTube tech
- Lucide icons
- TMDB API for metadata, artwork, recommendations, trailers, and watch providers
- JustWatch-powered regional availability through TMDB

## Getting started

1. Clone the repository and enter the project directory.

   ```bash
   git clone https://github.com/nikpathak9/Goofy-Tube-Movies.git
   cd Goofy-Tube-Movies
   ```

2. Install dependencies.

   ```bash
   npm install
   ```

3. Copy the environment template, then replace the placeholder token with your TMDB API Read Access Token.

   ```bash
   cp .env.example .env
   ```

   Set `VITE_SITE_URL` to your canonical public URL. For the current deployment this is `https://goofy-tube.netlify.app`. Configure the same values in Netlify's build environment and redeploy when they change. Local `.env` files are ignored by Git; `.env.example` contains placeholders only.

   Vite's `VITE_*` values are embedded in the browser bundle. Use only client-appropriate API credentials, never server-only secrets.

4. Start the development server.

   ```bash
   npm run dev
   ```

## Available scripts

```bash
npm run dev      # Start the Vite development server
npm run lint     # Run ESLint
npm test         # Run the automated tests
npm run build    # Create a production build
npm run preview  # Preview the production build
```

The production build runs the sitemap generator first. It uses `VITE_SITE_URL` for canonical URLs and the configured TMDB credential for title discovery.

## Data and playback notes

- OTT availability varies by country and may change over time.
- TMDB watch-provider responses do not include direct per-service deep links. Provider cards open TMDB's regional watch page, which supplies the available destination links.
- Watch-provider data requires JustWatch attribution.
- Trailers are YouTube embeds. Browser autoplay, native fullscreen, and native PiP behavior can vary by device and browser policy.
- Authentication is a frontend demonstration stored in browser `localStorage`; it is not production-grade account security. Do not use real passwords.
