# Velocity — Typing Drag Race

A polished, responsive typing game where every correct keystroke accelerates your car toward the finish line. Built with vanilla HTML, CSS and JavaScript — no framework, build tool, backend, or dependencies required.

## Play locally

Open `index.html` in a modern browser. You can also serve the folder with any static HTTP server.

## Gameplay

- Type the displayed passage to move your car across the track.
- Live words-per-minute (WPM), elapsed time, accuracy, and race distance.
- Rookie, Pro, and Expert passage difficulty.
- Live character highlighting for correct and incorrect input.
- Restart and new-passage controls.
- Optional typing sounds.
- End-of-race summary and locally stored personal-best WPM.
- Responsive layout for desktop, tablet, and mobile.
- Reduced-motion support and accessible input labels.

## Deploy with GitHub Pages

1. Open the repository **Settings → Pages**.
2. Under **Build and deployment**, select **GitHub Actions** (as the publishing source).
3. The included workflow at `.github/workflows/pages.yml` deploys the static site on every push to `main`.
4. Wait for the GitHub Actions deployment to finish. The site will be available at:

   https://afthashkk.github.io/Car_drag_race/

## Tech

- Semantic HTML
- CSS gradients, responsive layout, and custom CSS car/track artwork
- Vanilla JavaScript
- Browser localStorage for personal-best persistence
- Web Audio API for optional sound effects

## License

No license has been added yet.

## Online multiplayer

Five racers per room: connected people take seats first and AI bots fill every remaining seat. To enable online rooms, configure Supabase using [MULTIPLAYER_SETUP.md](MULTIPLAYER_SETUP.md) and your project's anon/publishable key in [supabase-config.js](supabase-config.js).
