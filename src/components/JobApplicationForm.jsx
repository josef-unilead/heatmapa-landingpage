import { useState, useRef } from "react";
import { useLang } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import { Consent, Done, Field } from "./site/parts";

function sanitize(str, maxLength = 200) {
  return str.trim().slice(0, maxLength);
}

export default function JobApplicationForm() {
  const { t } = useLang();
  const [form, setForm] = useState({ name: "", email: "", phone: "", brand: "", message: "", website: "", gdpr: false });
  const [honeypot, setHoneypot] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const lastSubmit = useRef(0);

  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  async function handleSubmit(e) {
    e.preventDefault();

    if (honeypot) return;

    const now = Date.now();
    if (now - lastSubmit.current < 3000) {
      setError(t.jfErrRate || "Počkej chvíli před dalším odesláním.");
      return;
    }
    lastSubmit.current = now;

    const name = sanitize(form.name, 100);
    const email = sanitize(form.email, 200).toLowerCase();
    const phone = sanitize(form.phone, 30).replace(/[\s().-]/g, "");
    const brand = sanitize(form.brand, 200);
    const message = sanitize(form.message, 2000);
    const website = sanitize(form.website, 500);

    if (!name) { setError(t.jfErrName); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError(t.jfErrEmail); return; }
    if (!/^\+?\d{9,15}$/.test(phone)) { setError(t.jfErrPhone); return; }
    if (!brand) { setError(t.jfErrPos); return; }
    if (!message) { setError(t.jfErrMsg); return; }
    if (website && !/^www\.[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(website)) { setError(t.jfErrWebsite); return; }
    if (!form.gdpr) { setError(t.gdprError); return; }

    setError("");
    setLoading(true);

    const row = { name, email, brand, website: website || null };
    let { error: dbError } = await supabase.from("partner_inquiries").insert([{ ...row, phone, message }]);
    if (dbError) {
      ({ error: dbError } = await supabase.from("partner_inquiries").insert([{ ...row, message: `${message.slice(0, 1960)}\n\nTelefon: ${phone}` }]));
    }

    setLoading(false);

    if (dbError) {
      setError(t.jfErrGeneral || "Něco se pokazilo. Zkus to znovu.");
      return;
    }

    setSubmitted(true);
  }

  return (
    <div className="page">
      <div className="page-intro">
        <h1 className="page-title">{`${t.jfTitle1} ${t.jfHighlight}`}</h1>
        <p className="page-lead">{t.jfSub}</p>
      </div>

      <div className="page-body">
        {submitted ? (
          <Done title={t.jfSuccess} text={t.jfSuccessDesc} />
        ) : (
          <form className="panel form" onSubmit={handleSubmit} noValidate>
            <input className="trap" type="text" name="company" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" />

            <Field label={t.jfName}>
              <input className="input" type="text" autoComplete="name" value={form.name} onChange={set("name")} placeholder={t.jfNamePlaceholder} maxLength={100} />
            </Field>
            <Field label={t.jfEmail}>
              <input className="input" type="email" inputMode="email" autoComplete="email" value={form.email} onChange={set("email")} placeholder={t.jfEmailPlaceholder} maxLength={200} />
            </Field>
            <Field label={t.jfPhone}>
              <input className="input" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} placeholder={t.jfPhonePlaceholder} maxLength={30} />
            </Field>
            <Field label={t.jfPosition}>
              <input className="input" type="text" autoComplete="organization" value={form.brand} onChange={set("brand")} placeholder={t.jfPositionPlaceholder} maxLength={200} />
            </Field>
            <Field label={t.jfPortfolio} hint={t.jfPortfolioOpt}>
              <input className="input" type="text" inputMode="url" value={form.website} onChange={set("website")} placeholder={t.jfWebsitePlaceholder} maxLength={500} />
            </Field>
            <Field label={t.jfAbout}>
              <textarea className="input" value={form.message} onChange={set("message")} placeholder={t.jfAboutPlaceholder} rows={4} maxLength={2000} />
            </Field>

            <Consent checked={form.gdpr} onChange={(gdpr) => setForm({ ...form, gdpr })} text={t.gdprConsent} linkText={t.gdprLink} />

            {error && <p className="alert" role="alert">{error}</p>}
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? t.jfSubmitting : t.jfSubmit}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
