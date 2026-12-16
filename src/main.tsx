import { createRoot } from "react-dom/client";
import { ErrorBoundary } from "./components/ErrorBoundary";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

// Register service worker after load and once the main thread is idle so
// Workbox precaching never competes with initial load or user interaction.
if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  const startSw = () => {
    void import("virtual:pwa-register").then(({ registerSW }) => {
      registerSW({
        immediate: true,
        onRegisterError() {
          // Offline registration failure should not block rendering
        },
      });
    });
  };
  const scheduleSw = () => {
    const ric = (
      window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
      }
    ).requestIdleCallback;
    if (ric) {
      ric(() => window.setTimeout(startSw, 2500), { timeout: 4000 });
    } else {
      window.setTimeout(startSw, 4000);
    }
  };
  if (document.readyState === "complete") {
    scheduleSw();
  } else {
    window.addEventListener("load", scheduleSw, { once: true });
  }
}
