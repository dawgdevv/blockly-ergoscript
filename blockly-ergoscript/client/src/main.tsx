import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import * as Blockly from "blockly";
import App from "./App";
import "./index.css";

// Make Blockly available globally for export/import operations
window.Blockly = Blockly;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
