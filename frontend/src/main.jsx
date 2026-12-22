import React from "react";
import ReactDOM from "react-dom/client";
import "@fortawesome/fontawesome-free/css/all.min.css";
import App from "./App.jsx";
import "./index.css";

// Alleen loopback mag de lokale ontwikkelserver of preview via HTTP gebruiken.
if (location.protocol !== "https:" &&
    !(location.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname))) {
  throw new Error("StudyMemora vereist HTTPS.");
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
