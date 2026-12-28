import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { Menu, X, ChevronLeft, ChevronDown, Moon, Sun, LogIn, LogOut, ShieldAlert, Search } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import MobileBottomNav from '@/components/layout/MobileBottomNav';
import SiteFooter from '@/components/layout/SiteFooter';
import { useLocation_ } from '@/lib/LocationContext';

import GlobalSearch from '@/components/search/GlobalSearch';
import NavDropdown from '@/components/layout/NavDropdown';
import useOverlayFocus from '@/hooks/useOverlayFocus';
import { NAV_BAR, ROOT_TABS, getActiveTab, visibleGroups, EMERGENCY_LINK, navText } from '@/lib/navigationConfig';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { flushQueuedConsents } from '@/lib/consent';
import { applyTheme, saveTheme } from '@/lib/theme';

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [navMenu, setNavMenu] = useState(null);
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));
  const menuRef = useRef(null);
  const navRef = useRef(null);
  const { city: detectedCity, province: detectedProvince } = useLocation_();
  const { user, isAuthenticated, logout, navigateToLogin } = useAuth();
  const { t } = useLanguage();
  const activeTab = getActiveTab(location.pathname);
  const isRootTab = ROOT_TABS.includes(location.pathname);
  const openNav = NAV_BAR.find(item => item.path === navMenu);
  const accountMenuRef = useRef(null);
  // The account menu takes the focus, keeps Tab inside it, closes on Escape and
  // gives the focus back to the account button.
  useOverlayFocus(menuOpen, accountMenuRef, { onClose: () => setMenuOpen(false) });

  // Scroll to top on every route change; any open dropdown closes with the page
  useEffect(() => {
    window.scrollTo(0, 0);
    setNavMenu(null);
  }, [location.pathname]);

  // One record per app load, so the owner can see the total number of visits.
  useEffect(() => {
    base44.entities.AppVisit.create({ path: window.location.pathname }).catch(() => {});
  }, []);

  // A Google sign-up queues its terms consent before leaving the page; it is
  // written here as soon as the person lands back signed in.
  useEffect(() => {
    if (isAuthenticated) flushQueuedConsents();
  }, [isAuthenticated]);

  // Close the nav dropdown on an outside click or Escape
  useEffect(() => {
    if (!navMenu) return;
    const handler = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) setNavMenu(null);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setNavMenu(null);
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', onKey);
    };
  }, [navMenu]);

  // Open global search with Cmd/Ctrl + K
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Close menu when clicking outside
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('touchstart', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('touchstart', handler);
    };
  }, [menuOpen]);

  const toggleTheme = () => {
    const next = isDark ? 'light' : 'dark';
    applyTheme(next);
    saveTheme(next);
    setIsDark(next === 'dark');
  };

  const { data: profile } = useQuery({
    queryKey: ['myProfile'],
    queryFn: async () => {
      try {
        const user = await base44.auth.me();
        const results = await base44.entities.UserProfile.filter({ created_by_id: user.id }, '-updated_date');
        if (!results || results.length === 0) return null;
        // Prefer the completed onboarding profile (your original saved info);
        // fall back to the most recently updated record.
        return results.find(p => p.onboarding_completed) || results[0];
      } catch {
        return null;
      }
    },
  });

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-background flex flex-col">
      {/* The first thing the keyboard reaches: straight past the header. */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-xl focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-foreground focus:shadow-lg"
      >
        {t('a11y.skip')}
      </a>
      {/* Top Bar */}
      <header ref={menuRef} className="sticky top-0 z-50 bg-card/80 backdrop-blur-xl border-b border-border/50 safe-top select-none overflow-x-clip">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          {!isRootTab ? (
            <button
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="flex items-center gap-1 text-sm font-medium text-primary hover:opacity-70 transition-opacity min-w-[44px] min-h-[44px]"
            >
              <ChevronLeft className="w-5 h-5" />
              Back
            </button>
          ) : (
            <Link to="/" aria-label="SettleSmart, home" className="flex min-w-0 shrink-0 items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center overflow-hidden">
                <img src="https://media.base44.com/images/public/69f2dbb716d886c9c4ab31fc/v1/fit/w_72,h_72,q_90,enc_auto/34a7de8f6_generated_image.png" alt="SettleSmart logo" className="w-9 h-9 object-cover" />
              </div>
              <div className="hidden sm:block">
                <h1 className="font-heading font-bold text-base leading-tight text-foreground">SettleSmart</h1>
                <p className="text-[10px] font-medium text-muted-foreground tracking-wider uppercase">Canada</p>
              </div>
            </Link>
          )}

          {/* Desktop Nav: Home, Explore and Nexa, plus the single More door */}
          <nav ref={navRef} className="hidden md:flex min-w-0 items-center gap-0.5">
            {NAV_BAR.map(item => {
              const isActive = activeTab === item.path;
              if (item.groups) {
                return (
                  <button
                    key={item.path}
                    onClick={() => setNavMenu(prev => (prev === item.path ? null : item.path))}
                    aria-expanded={navMenu === item.path}
                    aria-haspopup="true"
                    className={cn(
                      "nav-pulse-btn flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-[13px] font-medium transition-all duration-200 lg:px-3 lg:text-sm",
                      isActive || navMenu === item.path ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <item.icon className="w-4 h-4" />
                    {navText(t, item)}
                    <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", navMenu === item.path && "rotate-180")} />
                  </button>
                );
              }
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    "nav-pulse-btn flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg px-2 text-[13px] font-medium transition-all duration-200 lg:px-3 lg:text-sm",
                    isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <item.icon className="w-4 h-4" />
                  {navText(t, item)}
                </Link>
              );
            })}
            <AnimatePresence>
              {openNav?.groups && (
                <NavDropdown
                  key={openNav.path}
                  title={navText(t, openNav)}
                  groups={visibleGroups(openNav.groups, user)}
                  pathname={location.pathname}
                  onClose={() => setNavMenu(null)}
                />
              )}
            </AnimatePresence>
          </nav>

          {/* Right side: search + emergency + theme + language + account */}
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <button
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
              className="flex min-w-[44px] min-h-[44px] items-center justify-center rounded-lg transition-colors hover:bg-muted"
            >
              <Search className="w-5 h-5" />
            </button>
            <Link
              to={EMERGENCY_LINK.path}
              aria-label={EMERGENCY_LINK.label}
              title="Emergency help"
              className="flex min-w-[44px] min-h-[44px] items-center justify-center rounded-lg text-red-600 transition-colors hover:bg-red-500/10 dark:text-red-400"
            >
              <ShieldAlert className="w-5 h-5" />
            </Link>
            <button
              onClick={toggleTheme}
              className="flex min-w-[44px] min-h-[44px] items-center justify-center rounded-lg p-2 hover:bg-muted"
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              className="p-2 rounded-lg hover:bg-muted min-w-[44px] min-h-[44px] flex items-center justify-center"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? 'Close account menu' : 'Open account menu'}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Slide-in right side menu */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              ref={accountMenuRef}
              aria-label="Account"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ duration: 0.18 }}
              className="absolute top-full right-0 w-72 border border-border/50 rounded-bl-2xl bg-card/95 backdrop-blur-xl shadow-xl p-3 z-50"
            >
              {/* Account only: navigation lives in the header tabs and the More menu */}
              <div className="px-4 pb-2 pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Account</p>
                <p className="mt-1 truncate text-sm font-semibold text-foreground">
                  {isAuthenticated ? (user?.full_name || user?.email) : 'Browsing as a guest'}
                </p>
              </div>

              {/* Sign in / Sign out */}
              <div className="border-t border-border/40 pt-1.5 mt-1">
                {isAuthenticated ? (
                  <button
                    onClick={() => { setMenuOpen(false); logout(false); navigate('/'); }}
                    className="w-full flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
                  >
                    <LogOut className="w-4 h-4" />
                    Log Out
                  </button>
                ) : (
                  <button
                    onClick={() => { setMenuOpen(false); navigateToLogin(); }}
                    className="w-full flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-medium text-primary hover:bg-primary/10 transition-all"
                  >
                    <LogIn className="w-4 h-4" />
                    Log In
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 overflow-x-hidden md:pb-0 pb-[calc(5rem+env(safe-area-inset-bottom))]"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: 'easeInOut' }}
            className="overflow-x-hidden"
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Site footer */}
      <div className="pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
        <SiteFooter />
      </div>

      {/* Mobile Bottom Nav */}
      <MobileBottomNav
        activeTab={activeTab}
        location={location}
        user={user}
        onSearch={() => setSearchOpen(true)}
      />

      {/* Global Search */}
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />

    </div>
    </MotionConfig>
  );
}