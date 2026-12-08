import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { FlickeringGrid } from "./ui/flickering-grid";
import { useLang } from "../lib/i18n";
import "../site.css";

const LOGO_GRID = { color: "#FF7A18", maxOpacity: 0.8, flickerChance: 0.18, squareSize: 1.5, gridGap: 1.5 };

let heatScript = null;

function loadHeat() {
  if (!heatScript) {
    heatScript = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/story/heat.js";
      script.onload = resolve;
      script.onerror = reject;
      document.body.appendChild(script);
    });
  }
  return heatScript;
}

export default function SiteLayout({ children }) {
  const { t, lang, setLang } = useLang();
  const canvas = useRef(null);
  const footer = useRef(null);

  useEffect(() => {
    let stop = null;
    let gone = false;
    loadHeat()
      .then(() => {
        if (gone || !window.heatField) return;
        stop = window.heatField({
          canvas: canvas.current,
          footer: footer.current,
          quiet: () => [...document.querySelectorAll(".site .page-intro")].map((element) => [element, 0.28, 30]),
        });
      })
      .catch(() => {});
    return () => {
      gone = true;
      if (stop) stop();
    };
  }, []);

  return (
    <div className="site">
      <canvas className="site-heat" ref={canvas} aria-hidden="true" />

      <header className="site-nav">
        <a className="site-logo" href="/" aria-label="Heatmapa">
          <img src="/story/assets/brand/wordmark.svg" alt="" />
        </a>
        <div className="site-nav-side">
          <button type="button" className="site-lang" onClick={() => setLang(lang === "cs" ? "en" : "cs")} aria-label={t.siteLangSwitch}>
            {lang === "cs" ? "CZ" : "EN"}
          </button>
          <Link className="site-cta" to="/spoluprace">{t.siteCta}</Link>
        </div>
      </header>

      <main className="site-main">{children}</main>

      <footer className="site-footer" ref={footer}>
        <div className="site-footer-inner">
          <div className="site-footer-top">
            <div className="site-footer-brand">
              <div className="site-footer-logo" aria-hidden="true">
                <FlickeringGrid {...LOGO_GRID} />
              </div>
              <a href="mailto:info@heatmapa.com">info@heatmapa.com</a>
              <span>heatmapa s.r.o.</span>
              <span>{t.footerCompanyId} 244 19 010</span>
            </div>
            <div className="site-footer-links">
              <nav className="site-footer-col" aria-label="Heatmapa">
                <h3>Heatmapa</h3>
                <a href="/">{t.siteNavApp}</a>
                <Link to="/vstupenky">{t.siteNavTickets}</Link>
                <Link to="/spoluprace">{t.siteNavPartners}</Link>
                <Link to="/kontakt">{t.siteNavContact}</Link>
              </nav>
              <nav className="site-footer-col" aria-label={t.siteFooterLegal}>
                <h3>{t.siteFooterLegal}</h3>
                <Link to="/termsofuse">{t.footerTerms}</Link>
                <Link to="/privacypolicy">{t.footerPrivacy}</Link>
                <Link to="/support">{t.footerSupport}</Link>
                <a href="https://www.instagram.com/heatmapa/" target="_blank" rel="noopener noreferrer">Instagram</a>
              </nav>
            </div>
          </div>
          <div className="site-footer-bottom">
            <span>© {new Date().getFullYear()} heatmapa s.r.o. {t.footerCopyright}.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
