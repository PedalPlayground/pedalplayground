import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import { startAnalytics } from "../lib/analytics";
import { rememberFirstTouch } from "../lib/emailPrefs";
import { SupportApp } from "./SupportApp";

rememberFirstTouch();
startAnalytics();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SupportApp />
  </StrictMode>,
);
