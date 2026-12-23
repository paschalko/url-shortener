import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes } from "react-router";
import "./index.css";
import HomePage from "./pages/HomePage";
import LinkPage from "./pages/LinkPage";
import NotFoundPage from "./pages/NotFoundPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <header className="bg-ink">
        <div className="mx-auto max-w-4xl px-4 py-4">
          <Link to="/" className="text-xl font-semibold text-sign focus-visible:outline-sign">
            URL Shortener
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/links/:slug" element={<LinkPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </BrowserRouter>
  </StrictMode>,
);
