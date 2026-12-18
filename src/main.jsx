import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "./index.css";

// Data topologi transit global (window.TRANSIT_DATA) dimuat lebih dulu.
// Jadwal (schedules, gapeka, relasi, timetables, platforms) dimuat lazy lewat ensureSchedulesLoaded().
import "../js/data.js";

import App from "./App.jsx";

registerSW({ immediate: true });

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
