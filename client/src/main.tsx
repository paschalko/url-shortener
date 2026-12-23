import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes } from "react-router";
import "./index.css";
import HomePage from "./pages/HomePage";
import LinkPage from "./pages/LinkPage";
import NotFoundPage from "./pages/NotFoundPage";

/**
 * Where the web app starts. The header is on every page, and the address decides
 * which page goes below it.
 *
 * StrictMode only does something while developing. It runs every effect twice on
 * purpose, which quickly shows you the ones that don't clean up after themselves.
 */
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <header className="page flex h-20 items-center justify-between font-semibold">
        <Link to="/">URL Shortener</Link>
        {/* A plain link, because the browser then does the scrolling for us. */}
        <a href="/#your-links" className="font-medium">
          Your links
        </a>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/links/:slug" element={<LinkPage />} />
          {/* The star matches whatever is left over, so it has to come last. */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </BrowserRouter>
  </StrictMode>,
);
