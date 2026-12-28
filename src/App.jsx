import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import React, { useEffect, useState } from 'react';
import PageNotFound from './lib/PageNotFound';
import ErrorBoundary from '@/components/ErrorBoundary';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { LocationProvider } from '@/lib/LocationContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import Home from './pages/Home';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import Services from './pages/Services';
import Explore from './pages/Explore';
import ExploreGroup from './pages/ExploreGroup';
import Work from './pages/Work';
import Resources from './pages/Resources';
import NationalDirectory from './pages/NationalDirectory';
import TimeZones from './pages/TimeZones';
import Assistant from './pages/Assistant';
import Checklist from './pages/Checklist';
import Profile from './pages/Profile';
import Analytics from './pages/Analytics';
import TransitMap from './pages/TransitMap';
import Events from './pages/Events';
import Jobs from './pages/Jobs';
import Legal from './pages/Legal';
import Emergency from './pages/Emergency';
import NearMe from './pages/NearMe';
import CanadianNewsUpdates from './pages/CanadianNewsUpdates';
import Deadlines from './pages/Deadlines';
import About from './pages/About';
import Contact from './pages/Contact';
import Education from './pages/Education';
import Housing from './pages/Housing';
import Healthcare from './pages/Healthcare';
import Benefits from './pages/Benefits';
import PrivacyPolicy from './pages/PrivacyPolicy';
import Terms from './pages/Terms';
import Faq from './pages/Faq';
import Volunteer from './pages/Volunteer';
import ResumeBuilder from './pages/ResumeBuilder';
import JobTracker from './pages/JobTracker';
import InterviewPrep from './pages/InterviewPrep';
import ShopSmart from './pages/ShopSmart';
import SmartPlay from './pages/SmartPlay';
import FlySmart from './pages/FlySmart';
import SupportUs from './pages/SupportUs';
import MeetTheDeveloper from './pages/MeetTheDeveloper';
import Connect from './pages/Connect';
import MoreTools from './pages/MoreTools';
import JobCoach from './pages/JobCoach';
import CareerSupport from './pages/CareerSupport';
import WorkplaceRights from './pages/WorkplaceRights';
import Scholarships from './pages/Scholarships';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Mfa from './pages/Mfa';
import OAuthConsent from './pages/OAuthConsent';
import Unsubscribe from './pages/Unsubscribe';
import ProtectedSignInPrompt from '@/components/ProtectedSignInPrompt';
import LoadingScreen from '@/components/LoadingScreen';
import RemindersStop from './pages/RemindersStop';
import { LanguageProvider } from '@/lib/i18n/LanguageProvider';
import { applyTheme, storedTheme } from '@/lib/theme';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError } = useAuth();
  const [minLoading, setMinLoading] = useState(true);

  // Ensure the loading screen shows for at least 3 seconds on initial open
  useEffect(() => {
    const t = setTimeout(() => setMinLoading(false), 3000);
    return () => clearTimeout(t);
  }, []);

  // Show loading spinner while checking app public settings or auth (min 3s)
  if (isLoadingPublicSettings || isLoadingAuth || minLoading) {
    return <LoadingScreen />;
  }

  // Only block the whole app for unregistered users. An "auth_required" app
  // state just means the visitor isn't signed in, public pages stay
  // accessible; protected routes show a sign-in prompt via ProtectedRoute.
  if (authError?.type === 'user_not_registered') {
    return <UserNotRegisteredError />;
  }

  // Render the main app
  return (
    <React.Suspense fallback={null}>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/mfa" element={<Mfa />} />
      {/* MCP OAuth consent, must stay outside any auth guard */}
      <Route path="/oauth/consent" element={<OAuthConsent />} />
      {/* Email unsubscribe link target: public, signed out, outside the app nav */}
      <Route path="/unsubscribe" element={<Unsubscribe />} />
      {/* One-click stop link from an event reminder email: public, no nav */}
      <Route path="/reminders/stop" element={<RemindersStop />} />
      <Route element={<AppLayout />}>
        {/* Publicly browseable without sign-in */}
        <Route path="/" element={<Home />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/explore/:group" element={<ExploreGroup />} />
        <Route path="/work" element={<Work />} />
        <Route path="/career-support" element={<CareerSupport />} />
        <Route path="/workplace-rights" element={<WorkplaceRights />} />
        <Route path="/resources" element={<Resources />} />
        <Route path="/directory" element={<NationalDirectory />} />
        <Route path="/resources/directory" element={<NationalDirectory />} />
        <Route path="/time-zones" element={<TimeZones />} />
        <Route path="/assistant" element={<Assistant />} />
        <Route path="/transit-map" element={<TransitMap />} />
        <Route path="/events" element={<Events />} />
        <Route path="/legal" element={<Legal />} />
        <Route path="/emergency" element={<Emergency />} />
        <Route path="/near-me" element={<NearMe />} />
        <Route path="/news" element={<CanadianNewsUpdates />} />
        <Route path="/deadlines" element={<Deadlines />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/education" element={<Education />} />
        <Route path="/housing" element={<Housing />} />
        <Route path="/healthcare" element={<Healthcare />} />
        <Route path="/benefits" element={<Benefits />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/faq" element={<Faq />} />
        <Route path="/volunteer" element={<Volunteer />} />
        <Route path="/shop-smart" element={<ShopSmart />} />
        <Route path="/smart-play" element={<SmartPlay />} />
        <Route path="/fly-smart" element={<FlySmart />} />
        <Route path="/support-us" element={<SupportUs />} />
        <Route path="/meet-the-developer" element={<MeetTheDeveloper />} />
        <Route path="/connect" element={<Connect />} />
        <Route path="/more-tools" element={<MoreTools />} />

        {/* Open to everyone: browsing is free, signing in is only needed to save */}
        <Route path="/services" element={<Services />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/checklist" element={<Checklist />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/scholarships" element={<Scholarships />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/resume-builder" element={<ResumeBuilder />} />
        <Route path="/job-tracker" element={<JobTracker />} />
        <Route path="/interview-prep" element={<InterviewPrep />} />
        <Route path="/job-coach" element={<JobCoach />} />

        {/* Admin stays restricted to signed-in admins */}
        <Route element={<ProtectedRoute unauthenticatedElement={<ProtectedSignInPrompt />} />}>
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/admin" element={<Navigate to="/analytics" replace />} />
        </Route>
      </Route>
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
    </React.Suspense>
  );
};


function App() {
  useEffect(() => {
    // A theme the person picked with the header switch wins over the system one.
    const saved = storedTheme();
    if (saved) {
      applyTheme(saved);
      return undefined;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = (e) => {
      if (storedTheme()) return;
      document.documentElement.classList.toggle('dark', e.matches);
    };
    apply(mq);
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <QueryClientProvider client={queryClientInstance}>
          <LanguageProvider>
            <LocationProvider>
              <Router>
                <AuthenticatedApp />
              </Router>
              <Toaster />
            </LocationProvider>
          </LanguageProvider>
        </QueryClientProvider>
      </AuthProvider>
    </ErrorBoundary>
  )
}

export default App