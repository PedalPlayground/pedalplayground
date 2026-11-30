import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import { startAnalytics } from "../lib/analytics";
import { SupportApp } from "./SupportApp";

startAnalytics();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SupportApp />
  </StrictMode>,
);
