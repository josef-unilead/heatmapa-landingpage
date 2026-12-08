import { Suspense, lazy } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
// Pozor: /react, ne /next – tohle je Vite SPA. Komponenta si sama odchytává
// změny historie, takže se počítají i přechody mezi routami react-routeru.
import { Analytics } from "@vercel/analytics/react";
import StoryPage from "./components/StoryPage";
import SiteLayout from "./components/SiteLayout";
import ContactPage from "./components/ContactPage";
import TicketsPage from "./components/TicketsPage";
import LangSwitcher from "./components/LangSwitcher";
import FormPageLayout from "./components/FormPageLayout";
import JobApplicationForm from "./components/JobApplicationForm";
import SupportForm from "./components/SupportForm";
import LegalDocs from "./components/LegalDocs";
import ErrorBoundary from "./components/ErrorBoundary";
import EventPage from "./components/event/EventPage";
import ConfirmPage from "./components/event/ConfirmPage";

// Vstupenka si nese knihovnu na kreslení QR kódu, kterou nikde jinde na webu
// nepotřebujeme. Načte se až když na ni někdo přijde.
const TicketPage = lazy(() => import("./components/event/TicketPage"));

// Administraci otevře pár lidí, nemá smysl ji tahat do bundlu všem ostatním.
const AdminPage = lazy(() => import("./components/admin/AdminPage"));

// Čtečka si nese knihovnu na dekódování QR a používá ji hrstka lidí
// u dveří. Načte se až když na ni někdo přijde.
const ScannerPage = lazy(() => import("./components/scanner/ScannerPage"));

function SiteRoute({ children }) {
  return <SiteLayout>{children}</SiteLayout>;
}

function FormRoute({ children }) {
  return <FormPageLayout>{children}</FormPageLayout>;
}

// Administrace i čtečka jsou interní nástroje jen v češtině. Přepínač jazyka
// by na nich nic nepřepnul, jen by překážel a mátl.
const BEZ_PREPINACE = ["/admin", "/scanner"];
const S_VLASTNI_HLAVICKOU = ["/waitlist", "/spoluprace", "/partners", "/support", "/privacy", "/termsofuse", "/privacypolicy", "/kontakt", "/vstupenky"];

export default function App() {
  const { pathname } = useLocation();
  const interniNastroj = BEZ_PREPINACE.some((cesta) => pathname.startsWith(cesta));
  const vlastniHlavicka = pathname === "/" || S_VLASTNI_HLAVICKOU.some((cesta) => pathname === cesta || pathname === `${cesta}/`);

  return (
    <ErrorBoundary>
      {!interniNastroj && !vlastniHlavicka && <LangSwitcher />}
      <Routes>
        <Route path="/" element={<StoryPage />} />
        <Route path="/waitlist" element={<Navigate to="/" replace />} />
        <Route path="/spoluprace" element={<SiteRoute><JobApplicationForm /></SiteRoute>} />
        <Route path="/partners" element={<Navigate to="/spoluprace" replace />} />
        <Route path="/kontakt" element={<SiteRoute><ContactPage /></SiteRoute>} />
        <Route path="/vstupenky" element={<SiteRoute><TicketsPage /></SiteRoute>} />
        <Route path="/support" element={<SiteRoute><SupportForm /></SiteRoute>} />
        <Route path="/privacy" element={<Navigate to="/privacypolicy" replace />} />
        <Route path="/termsofuse" element={<SiteRoute><LegalDocs type="terms" /></SiteRoute>} />
        <Route path="/privacypolicy" element={<SiteRoute><LegalDocs type="privacy" /></SiteRoute>} />

        {/* Guestlist na akce */}
        <Route path="/akce/:slug" element={<FormRoute><EventPage /></FormRoute>} />
        <Route path="/rezervace/potvrdit" element={<FormRoute><ConfirmPage /></FormRoute>} />
        <Route
          path="/admin"
          element={
            <FormRoute>
              <Suspense fallback={<div className="min-h-[60vh]" />}>
                <AdminPage />
              </Suspense>
            </FormRoute>
          }
        />
        <Route
          path="/scanner"
          element={
            <FormRoute>
              <Suspense fallback={<div className="min-h-[60vh]" />}>
                <ScannerPage />
              </Suspense>
            </FormRoute>
          }
        />
        <Route
          path="/t/:token"
          element={
            <FormRoute>
              <Suspense fallback={<div className="min-h-[60vh]" />}>
                <TicketPage />
              </Suspense>
            </FormRoute>
          }
        />
      </Routes>
      <Analytics />
    </ErrorBoundary>
  );
}
