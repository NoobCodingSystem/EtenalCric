# GullyCrick Pro — Gully Cricket Scoring & Analytics Platform

A responsive React JS web application built specifically for Gully Cricket enthusiasts, combining live ball-by-ball scoring with custom gully rules, player career analytics, head-to-head clashes, captaincy records, and multi-group tournament points tables.

## Key Features

- **Admin Password Protection**:
  - Viewers can freely explore all matches, scorecards, ball-by-ball logs, player databases, head-to-head clashes, charts, and tournament standings.
  - Creating matches, live scoring, modifying/deleting balls, changing squads, creating tournaments, or editing the database requires unlocking **Admin Mode** with the password.
  - Default password: `gully123` (configurable via `VITE_ADMIN_PASSWORD` in `.env` or changed inside **Admin Settings**).
- **Custom Gully Cricket Match Creation**:
  - **Formats**: Limited Over & Test (dynamically shows format-specific rules).
  - **Date-Time Modes**: Fetch real-time match timestamp or manually enter previous match date & time.
  - **Flexible Rules**: Dynamic overs deduction & manual End Innings (Limited Over); dynamic wicket addition/deletion (Test); LBW, Boundary Out, Body Out, Running Between Wickets, One Drop One Hand (ODOH), Side Change After Over, Wide (+1 or 0), No-Ball (+1 or 0), Last Man Batting.
  - **Player Identities & Mid-Match Squad Edits**: Players with a unique Identity are added to the persistent Player Database; players without an identity play in the match without polluting career records. Squads can be updated mid-match.
- **Live Ball-by-Ball Scoring Console**:
  - Standard runs (`0–6`), `Wide`, `No`, and custom Gully **By-runs (`B1`, `B2`, `B3`)** that add runs to both batsman & team without changing strike!
  - Conditional dismissal buttons based on selected match rules.
  - Modify or delete any recorded ball with warning prompt and automatic full scorecard recalculation.
  - Automatic win calculation (`won by X runs / Y wickets`, innings wins, draws, ties).
- **Analytics, Charts & Clashes**:
  - Batting, Bowling, and Captaincy career records with **Overall / Place-wise / Limited Over / Test** filters.
  - Dynamic Batting Position splits (`1st Opener`, `2nd Opener`, `1 Down`, etc.), Ball-phase splits (`First 10 balls` vs `After 10 balls`), and Over-phase splits (`Start Overs`, `Middle Overs`, `Penultimate Over`, `Death Over`).
  - **Player Clash** (Batsman vs Bowler) and **Captaincy Clash** (Captain vs Captain) with clickable links to every source match.
- **Tournaments**:
  - Single-group or multi-group tournaments (`Group A`, `Group B`, etc.), playoffs (`Quarter-Final`, `Semi-Final`, `Final`), automatic NRR points tables, and tournament leaderboards.

## Local Setup

```bash
npm install
npm run dev
```

## Deploying via GitHub + Netlify + Render

1. **Push to GitHub**:
   ```bash
   git init
   git add .
   git commit -m "Initial commit - GullyCrick Pro"
   git branch -M main
   git remote add origin <your-github-repo-url>
   git push -u origin main
   ```
2. **Deploy on Netlify**:
   - Connect your GitHub repo on [Netlify](https://app.netlify.com/).
   - Build command: `npm run build`, Publish directory: `dist` (already configured in `netlify.toml`).
   - Optionally set environment variable `VITE_ADMIN_PASSWORD` in Netlify Site Settings.
3. **Deploy on Render**:
   - Connect your GitHub repo as a **Static Site** on [Render](https://dashboard.render.com/) (already configured in `render.yaml`).
   - Build command: `npm install && npm run build`, Publish directory: `dist`.
   - Optionally set `VITE_ADMIN_PASSWORD` in Render Environment.
