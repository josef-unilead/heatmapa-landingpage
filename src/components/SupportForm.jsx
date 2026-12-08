import { useState, useRef } from "react";
import Turnstile from "./event/Turnstile";
import { useLang } from "../lib/i18n";
import { LIMITS, validateSupportRequest } from "../lib/support/validation";
import { Consent, Done, Field } from "./site/parts";

export default function SupportForm() {
  const { t, lang } = useLang();
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "", gdpr: false });
  const [honeypot, setHoneypot] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const lastSubmit = useRef(0);

  const fieldMessage = (code) =>
    ({
      required: t.supErrRequired,
      invalid: t.supErrInvalid,
      tooLong: t.supErrTooLong,
    })[code] ?? t.supErrInvalid;

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (honeypot) return;

    const now = Date.now();
    if (now - lastSubmit.current < 3000) {
      setError(t.supErrRate);
      return;
    }
    lastSubmit.current = now;

    const payload = {
      name: form.name,
      email: form.email,
      subject: form.subject,
      message: form.message,
      consentGdpr: form.gdpr,
      lang,
    };

    const { valid, errors } = validateSupportRequest(payload);
    if (!valid) {
      setFieldErrors(errors);
      setError(errors.consentGdpr ? t.gdprError : "");
      return;
    }

    setFieldErrors({});
    setError("");
    setLoading(true);

    let response;
    try {
      response = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, turnstileToken, company: honeypot }),
      });
    } catch {
      setLoading(false);
      setError(t.supErrGeneral);
      return;
    }

    setLoading(false);

    if (!response.ok) {
      setTurnstileToken(null);
      setTurnstileReset((n) => n + 1);
    }

    if (response.ok) {
      setSubmitted(true);
      return;
    }

    const data = await response.json().catch(() => ({}));
    switch (data.error) {
      case "rate_limited":
        setError(t.supErrRate);
        break;
      case "challenge_failed":
        setError(t.supErrChallenge);
        break;
      case "validation":
        setFieldErrors(data.fields ?? {});
        break;
      default:
        setError(t.supErrGeneral);
    }
  }

  const problem = (name) => (fieldErrors[name] ? fieldMessage(fieldErrors[name]) : null);
  const tone = (name) => (fieldErrors[name] ? "input bad" : "input");

  return (
    <div className="page">
      <div className="page-intro">
        <h1 className="page-title">{`${t.supTitle1} ${t.supHighlight}`}</h1>
        <p className="page-lead">{t.supSub}</p>
        <p className="page-note">
          {t.supDirect} <a href="mailto:support@heatmapa.com">support@heatmapa.com</a>
        </p>
      </div>

      <div className="page-body">
        {submitted ? (
          <Done title={t.supSuccess} text={t.supSuccessDesc} />
        ) : (
          <form className="panel form" onSubmit={handleSubmit} noValidate>
            <input className="trap" type="text" name="company" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" />

            <Field label={t.supName} error={problem("name")}>
              <input className={tone("name")} type="text" autoComplete="name" value={form.name} onChange={(e) => update("name", e.target.value)} placeholder={t.supNamePlaceholder} maxLength={LIMITS.name} />
            </Field>
            <Field label={t.supEmail} error={problem("email")}>
              <input className={tone("email")} type="email" inputMode="email" autoComplete="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder={t.supEmailPlaceholder} maxLength={LIMITS.email} />
            </Field>
            <Field label={t.supSubject} error={problem("subject")}>
              <input className={tone("subject")} type="text" value={form.subject} onChange={(e) => update("subject", e.target.value)} placeholder={t.supSubjectPlaceholder} maxLength={LIMITS.subject} />
            </Field>
            <Field label={t.supMessage} error={problem("message")}>
              <textarea className={tone("message")} value={form.message} onChange={(e) => update("message", e.target.value)} placeholder={t.supMessagePlaceholder} rows={5} maxLength={LIMITS.message} />
            </Field>

            <Consent checked={form.gdpr} onChange={(gdpr) => update("gdpr", gdpr)} text={t.gdprConsent} linkText={t.gdprLink} />

            <Turnstile onToken={setTurnstileToken} onExpire={() => setTurnstileToken(null)} resetKey={turnstileReset} />

            {error && <p className="alert" role="alert">{error}</p>}
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? t.supSubmitting : t.supSubmit}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
