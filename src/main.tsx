import { createRoot } from "react-dom/client";
import { setBaseUrl } from "@/api-client";

import App from "./App";
import "./index.css";

// Keep browser API calls same-origin. Vercel routes /api and /uploads
// to the matching backend deployment so Safari can persist HttpOnly sessions.
setBaseUrl("");

createRoot(document.getElementById("root")!).render(<App />);
