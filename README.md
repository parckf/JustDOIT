# Just DoIT

**Just DoIT** is a clean, minimal **gym exercise recommendation app and personal gym task checker** built with zero dependencies (pure HTML, CSS, and JavaScript). Plan your weekly training split, discover and swap recommended exercises by muscle group, and check off workouts and movements as you go—with everything saved automatically in your browser.

---

## What It Does

### 1. Gym Exercise Recommendations
- **Pre-built Training Splits:** Start right away with curated routines for **Push / Pull / Legs**, **Upper / Lower**, **4-Day Split**, or build your own **Custom Split**.
- **Smart Exercise Swap Catalog:** Swap any movement in a session with recommended alternatives matched to the same muscle group (Chest, Back, Shoulders, Quads, Hamstrings, Glutes, Arms, Core, Cardio, and Mobility), or add a custom exercise.
- **Preset Targets:** Every recommended exercise comes with suggested sets, reps, target weight, RPE, and rest intervals.

### 2. Personal Gym Task Checker
- **One-Tap Today's Session:** Jump straight into today's workout from the Dashboard and check off individual exercises or mark the entire session complete in one tap.
- **Weekly Timetable (Mon–Sun):** View your full week at a glance with completion checkboxes, time slots, workout focus tags, and filters by session type (`Strength`, `Conditioning`, `Mobility`, `Rest`), muscle group, or status.
- **Built-in Rest Timer:** Launch a floating countdown rest timer directly from any exercise with `+15s` / `−15s` adjustments, pause/resume, and an audio chime when time is up.
- **Progress Tracking:** KPI cards and an interactive **Weekly Volume / Sets dot-matrix chart** update live as you check off tasks or edit your plan.
- **Plan Builder:** Add, edit, reorder, duplicate, or delete sessions and exercises across the week.

### 3. Extra Handy Tools
- **Light & Dark Mode:** Toggle cleanly between the exact Light (`Paper` / `Ink` / `Stone` / `Moss`) and Dark (`Charcoal` / `Linen` / `Slate` / `Sage`) themes from the top bar.
- **Export / Import JSON:** Back up or share your training plan anytime.
- **Print-Friendly Timetable:** Print a clean landscape weekly schedule directly from the app.
- **Automatic Persistence:** All edits, checkmarks, notes, active splits, and theme preferences are saved in `localStorage`.

---

## Colour Tokens

| Role | Light Mode | Dark Mode |
| :--- | :--- | :--- |
| Background / Canvas | Paper `#F3F0E9` | Charcoal `#20221F` |
| Primary Text & Strong Borders | Ink `#242722` | Linen `#EAE6DC` |
| Secondary Surface / Cards / Pills | Stone `#DCD8CE` | Slate `#343832` |
| Primary Accent | Moss `#53796A` | Sage `#91AA91` |

---

## Project Structure

```text
JustDoIT/
├── index.html   # App shell, sidebar navigation, views, drawer, modals & rest timer
├── styles.css   # Design tokens, Light/Dark themes, responsive layout & print styles
├── data.js      # Default training splits & curated exercise recommendation catalog
├── app.js       # Interactive timetable, task checker, chart, timer & localStorage logic
└── README.md    # Project overview and usage guide
```

---

## How to Run

No build tools or package installation required.

- **Option 1 (Direct):** Open `index.html` directly in any modern web browser.
- **Option 2 (Local Server):**
  ```bash
  python -m http.server 8765
  ```
  Then visit `http://localhost:8765`.

## Supabase Authentication Setup

This app uses Supabase Auth's HTTPS endpoints with native `fetch`; no SDK or build step is required.

1. Copy `config.example.js` to `config.js` in this folder.
2. In Supabase Dashboard, open **Project Settings → API** and copy the **Project URL** and **publishable key** into `config.js`.
3. In **Authentication → Providers**, enable Email. If email confirmation is enabled, add your local app URL (for example, `http://localhost:8765/`) to **Authentication → URL Configuration → Redirect URLs**. Email/password sign-up may require confirmation depending on your project settings.
4. Run the app from a local server (for example, `python -m http.server 8765`) and open `http://localhost:8765`. Directly opening the HTML file can cause browser storage and network restrictions.
5. Create an account or sign in. If email confirmation is enabled, follow the message Supabase sends before signing in.

`config.js` is excluded by `.gitignore`. The publishable key is intended for browser use; never put a service-role key or Anthropic key in this file. Authentication tokens are stored in browser local storage. The existing planner key is copied on first sign-in to that user's separate local key and is retained as a backup; signing into a different account will not load that account's plan.

In **Plan Builder**, choose **Add Exercise** to search and filter the Supabase exercise library by muscle, equipment you have, difficulty, and location. Expand a result for instructions and details. The **Swap** picker uses the same database search.
