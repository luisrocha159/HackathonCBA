import { createRoot } from "react-dom/client";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/bricolage-grotesque/latin-700.css";
import "./base.css";
import App from "./App";

async function start() {
  if (
    import.meta.env.LOCAL_DESIGN_PREVIEW &&
    ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
  ) {
    const theme = new URLSearchParams(location.search).get("tema");
    if (theme && ["a", "b", "c", "d"].includes(theme)) {
      await import("./design-preview.css");
      document.documentElement.dataset.tema = theme;
    }
  }
  createRoot(document.getElementById("root")!).render(<App />);
}

void start();
