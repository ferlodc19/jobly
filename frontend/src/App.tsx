import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { SavedJobsProvider } from './context/SavedJobsContext';
import { ApplicationsProvider } from './context/ApplicationsContext';
import { AuthProvider } from './context/AuthProvider';
import { useAuth } from './context/useAuth';

const HomePage = lazy(() => import('./pages/HomePage').then((module) => ({ default: module.HomePage })));
const JobsPage = lazy(() => import('./pages/JobsPage').then((module) => ({ default: module.JobsPage })));
const SavedJobsPage = lazy(() => import('./pages/SavedJobsPage').then((module) => ({ default: module.SavedJobsPage })));
const AccessPage = lazy(() => import('./pages/AccessPage').then((module) => ({ default: module.AccessPage })));
const CompaniesPage = lazy(() => import('./pages/CompaniesPage').then((module) => ({ default: module.CompaniesPage })));
const CompanyProfilePage = lazy(() => import('./pages/CompanyProfilePage').then((module) => ({ default: module.CompanyProfilePage })));
const HelpPage = lazy(() => import('./pages/InformationPages').then((module) => ({ default: module.HelpPage })));
const PrivacyPage = lazy(() => import('./pages/InformationPages').then((module) => ({ default: module.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/InformationPages').then((module) => ({ default: module.TermsPage })));
const ReviewsPage = lazy(() => import('./pages/ReviewsPage').then((module) => ({ default: module.ReviewsPage })));
const ReviewFormPage = lazy(() => import('./pages/ReviewsPage').then((module) => ({ default: module.ReviewFormPage })));
const InterviewsPage = lazy(() => import('./pages/InterviewPages').then((module) => ({ default: module.InterviewsPage })));
const SalaryFormPage = lazy(() => import('./pages/SalaryPages').then((module) => ({ default: module.SalaryFormPage })));
const SalariesPage = lazy(() => import('./pages/SalaryPages').then((module) => ({ default: module.SalariesPage })));
const SalaryDetailPage = lazy(() => import('./pages/SalaryPages').then((module) => ({ default: module.SalaryDetailPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })));
const AlertsPage = lazy(() => import('./pages/AlertsPage').then((module) => ({ default: module.AlertsPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((module) => ({ default: module.ProfilePage })));
const MyReviewsPage = lazy(() => import('./pages/MyReviewsPage').then((module) => ({ default: module.MyReviewsPage })));
const ForEmployersPage = lazy(() => import('./pages/ForEmployersPage').then((module) => ({ default: module.ForEmployersPage })));
const CompanyDashboardPage = lazy(() => import('./pages/CompanyDashboardPage').then((module) => ({ default: module.CompanyDashboardPage })));
const ModerationPage = lazy(() => import('./pages/ModerationPage').then((module) => ({ default: module.ModerationPage })));

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { account, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="min-h-[50vh] px-4 py-16 text-center text-sm text-ink-2" role="status">Cargando sesión…</div>;
  }

  if (!account) {
    const returnUrl = `${location.pathname}${location.search}`;
    return <Navigate to={`/acceso?returnUrl=${encodeURIComponent(returnUrl)}`} replace />;
  }

  return <>{children}</>;
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function AppLayout() {
  const isAccessPage = useLocation().pathname === '/acceso';

  return (
    <div className={`min-h-screen flex flex-col text-ink ${isAccessPage ? 'bg-field' : 'bg-white'}`}>
      {!isAccessPage && <Navbar />}
      <main className="flex-1">
        <Suspense fallback={<div className="min-h-[50vh] px-4 py-16 text-center text-sm text-ink-2" role="status">Cargando página...</div>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/empleos" element={<JobsPage />} />
            <Route path="/guardados" element={<RequireAuth><SavedJobsPage /></RequireAuth>} />
            <Route path="/alertas" element={<AlertsPage />} />
            <Route path="/empresas" element={<CompaniesPage />} />
            <Route path="/empresas/:slug" element={<CompanyProfilePage />} />
            <Route path="/empresas/:slug/resenas" element={<ReviewsPage />} />
            <Route path="/empresas/:slug/resenas/nueva" element={<ReviewFormPage />} />
            <Route path="/empresas/:slug/entrevistas" element={<InterviewsPage />} />
            <Route path="/sueldos" element={<SalariesPage />} />
            <Route path="/sueldos/agregar" element={<SalaryFormPage />} />
            <Route path="/sueldos/:puesto" element={<SalaryDetailPage />} />
            <Route path="/acceso" element={<AccessPage />} />
            <Route path="/perfil" element={<RequireAuth><ProfilePage /></RequireAuth>} />
            <Route path="/para-empresas" element={<ForEmployersPage />} />
            <Route path="/empresa/panel" element={<RequireAuth><CompanyDashboardPage /></RequireAuth>} />
            <Route path="/mis-resenas" element={<MyReviewsPage />} />
            <Route path="/moderacion" element={<RequireAuth><ModerationPage /></RequireAuth>} />
            <Route path="/privacidad" element={<PrivacyPage />} />
            <Route path="/terminos" element={<TermsPage />} />
            <Route path="/ayuda" element={<HelpPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SavedJobsProvider>
          <ApplicationsProvider>
            <ScrollToTop />
            <AppLayout />
          </ApplicationsProvider>
        </SavedJobsProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
