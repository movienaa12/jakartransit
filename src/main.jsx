import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "./index.css";

// Data transit global (window.TRANSIT_DATA, SCHEDULES, GAPEKA, RELASI, TIMETABLES)
// dimuat lebih dulu sebelum App merender peta & perencana rute.
import "../js/data.js";
import "../js/schedules.js";
import "../js/gapeka.js";
import "../js/relasi.js";
import "../js/timetables.js";
import "../js/platforms.js";

import App from "./App.jsx";

registerSW({ immediate: true });

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
