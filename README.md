# Laptop Setup Agent

React (Vite) front end for the laptop setup agent API.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## Backend

The API base URL defaults to `http://127.0.0.1:8000` and can be changed in the sidebar (saved in localStorage).
The backend must allow CORS from `http://localhost:5173`.

Endpoints used:

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/conversation` | create a thread |
| GET | `/api/conversation/get/:thread_id` | refresh thread info |
| POST | `/api/chat/send` | optional chat message |
| POST | `/api/agent/run/` | start the scan / install flow |
| POST | `/api/user/approval/` | approve (`yes`) or skip (`no`) an install |

## Structure

```
src/
  App.jsx               state, API calls, layout
  styles.css            all styles (light/dark themes)
  lib/catalog.js        supported software, name matching helpers
  lib/interpret.js      turns API responses into UI messages
  components/Msg.jsx    chat message cards (scan, approval, progress, report)
  components/Badge.jsx  Badge and Mark
  components/Icon.jsx   SVG icons
```
