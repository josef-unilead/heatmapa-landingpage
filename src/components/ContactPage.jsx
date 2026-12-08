import { Link } from "react-router-dom";
import { useLang } from "../lib/i18n";
import { Go } from "./site/parts";

export default function ContactPage() {
  const { t } = useLang();

  return (
    <div className="page">
      <div className="page-intro">
        <h1 className="page-title">{t.contactTitle}</h1>
        <p className="page-lead">{t.contactLead}</p>
      </div>

      <div className="page-body">
        <div className="panel rows">
          <Link className="row" to="/support">
            <span className="row-text">
              <span className="row-title">{t.contactHelpTitle}</span>
              <span className="row-desc">{t.contactHelpText}</span>
            </span>
            <Go />
          </Link>
          <Link className="row" to="/spoluprace">
            <span className="row-text">
              <span className="row-title">{t.contactPartnerTitle}</span>
              <span className="row-desc">{t.contactPartnerText}</span>
            </span>
            <Go />
          </Link>
        </div>

        <div className="panel rows">
          <a className="row plain" href="mailto:info@heatmapa.com">
            <span className="row-text">
              <span className="row-title">info@heatmapa.com</span>
            </span>
            <Go />
          </a>
          <a className="row plain" href="https://www.instagram.com/heatmapa/" target="_blank" rel="noopener noreferrer">
            <span className="row-text">
              <span className="row-title">Instagram @heatmapa</span>
            </span>
            <Go />
          </a>
          <div className="row plain">
            <span className="row-text">
              <span className="row-title">heatmapa s.r.o.</span>
              <span className="row-desc">{t.footerCompanyId} 244 19 010</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
