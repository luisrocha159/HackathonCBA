import { createRoot } from "react-dom/client";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/bricolage-grotesque/latin-700.css";
import "./base.css";
import App from "./App";
import { UpdateNotice } from "./UpdateNotice";
createRoot(document.getElementById("root")!).render(<><UpdateNotice/><App/></>);
