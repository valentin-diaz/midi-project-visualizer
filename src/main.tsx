import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import "./styles/interface-theme.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("index.html must contain an element with the id 'root'.");
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
