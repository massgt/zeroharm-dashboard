import { createRoot } from "react-dom/client";
import { setBaseUrl } from "@/api-client";

import App from "./App";
import "./index.css";

// Keep browser API calls same-origin. Vercel routes /api and /uploads
// to the matching backend deployment so Safari can persist HttpOnly sessions.
setBaseUrl("");

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("Service Worker registration failed:", error);
    });
  });
}

createRoot(document.getElementById("root")!).render(<App />);
