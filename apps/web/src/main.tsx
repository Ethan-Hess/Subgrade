import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";
import { DesignSystemGallery } from "./design-system/DesignSystemGallery.js";
import "./design-system/tokens.css";
import "./ui/primitives.css";
import "./App.css";

const isGallery =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("view") === "design-system";

createRoot(document.getElementById("root")!).render(
  <StrictMode>{isGallery ? <DesignSystemGallery /> : <App />}</StrictMode>,
);
