import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { Workspace } from "./components/workspace";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Workspace />
  </StrictMode>,
);
