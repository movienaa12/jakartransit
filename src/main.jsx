import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "./index.css";

// Data topologi transit global (window.TRANSIT_DATA) dimuat lebih dulu.
// Jadwal (schedules, gapeka, relasi, timetables, platforms) dimuat lazy lewat ensureSchedulesLoaded().
import "../js/data.js";

import App from "./App.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";

const PRELOAD_RELOAD_KEY = "ptj-preload-reload-at";
const PRELOAD_RELOAD_COOLDOWN_MS = 30_000;
const SW_UPDATE_CHECK_COOLDOWN_MS = 60_000;

window.addEventListener("vite:preloadError", (event) => {
  if (navigator.onLine === false) return;
  try {
    const lastReloadAt = Number(sessionStorage.getItem(PRELOAD_RELOAD_KEY) || 0);
    if (Number.isFinite(lastReloadAt) && Date.now() - lastReloadAt < PRELOAD_RELOAD_COOLDOWN_MS) {
      return;
    }
    sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(Date.now()));
  } catch {
    // Hindari reload loop jika sessionStorage diblokir.
    return;
  }
  event.preventDefault();
  window.location.reload();
});

let swRegistration = null;
let lastSwCheckAt = 0;

const updateServiceWorker = registerSW({
  immediate: true,
  onNeedRefresh() {
    window.__PTJ_UPDATE_SW__ = () => updateServiceWorker(true);
    window.dispatchEvent(new CustomEvent("ptj:sw-need-refresh"));
  },
  onRegisteredSW(_swUrl, registration) {
    swRegistration = registration || null;
  },
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  if (!swRegistration || navigator.onLine === false) return;
  const now = Date.now();
  if (now - lastSwCheckAt < SW_UPDATE_CHECK_COOLDOWN_MS) return;
  lastSwCheckAt = now;
  swRegistration.update().catch(() => {});
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
