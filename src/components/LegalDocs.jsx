import { useLang } from "../lib/i18n";
import { Go } from "./site/parts";

const DOCS = {
  terms: {
    titleKey: "legalTermsTitle",
    versions: [
      { label: "Čeština", name: "Obchodní podmínky", href: "/legal/termsofuse-cs.html" },
      { label: "English", name: "Terms of Use", href: "/legal/termsofuse-en.html" },
    ],
  },
  privacy: {
    titleKey: "legalPrivacyTitle",
    versions: [
      { label: "Čeština", name: "Zásady zpracování osobních údajů", href: "/legal/privacypolicy-cs.html" },
      { label: "English", name: "Privacy Policy", href: "/legal/privacypolicy-en.html" },
    ],
  },
};

export default function LegalDocs({ type }) {
  const { t } = useLang();
  const doc = DOCS[type];

  return (
    <div className="page">
      <div className="page-intro">
        <h1 className="page-title">{t[doc.titleKey]}</h1>
        <p className="page-lead">{t.legalChoose}</p>
      </div>

      <div className="page-body">
        <div className="panel rows">
          {doc.versions.map((version) => (
            <a key={version.href} className="row" href={version.href} target="_blank" rel="noopener noreferrer">
              <span className="row-text">
                <span className="row-title">{version.label}</span>
                <span className="row-desc">{version.name}</span>
              </span>
              <Go />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
