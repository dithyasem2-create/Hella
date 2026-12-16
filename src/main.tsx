import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import "./index.css";

registerSW({
  immediate: true,
  onRegisterError() {
    // Offline registration failure should not block rendering
  },
});

createRoot(document.getElementById("root")!).render(<App />);
