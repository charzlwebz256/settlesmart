import {
  Home, Compass, MessageCircle,
  Wallet, Search, MapPin, Building2, Heart, Briefcase, Sparkles, GraduationCap, BookOpen,
  LayoutGrid, Newspaper, Bus, Scale, Info, Plug, BarChart3, ShieldAlert,
  ListChecks, User, CalendarDays,
} from 'lucide-react';

// Single source of truth for navigation. The desktop header (AppLayout) and the
// mobile bottom bar (MobileBottomNav) both read from this file, so the two can
// never drift apart again.

export const EMERGENCY_LINK = {
  path: '/emergency',
  label: 'Emergency',
  icon: ShieldAlert,
  tone: 'danger',
};

// Explore is a hub of five grouped cards, each with its own page at
// /explore/<slug>. The same groups feed the hub, the group pages and the counts.
export const EXPLORE_GROUPS = [
  {
    slug: 'money-benefits',
    title: 'Money and Benefits',
    description: 'Payments you may qualify for, free services near you, and where to get help with money.',
    icon: Wallet,
    items: [
      {
        path: '/benefits',
        label: 'Benefits',
        icon: Wallet,
        description: 'Federal and provincial payments, and what to bring when you apply.',
      },
      {
        path: '/services',
        label: 'Settlement Services',
        icon: Search,
        description: 'Verified free help near you, from language classes to legal advice.',
      },
      {
        path: '/near-me',
        label: 'Near Me',
        icon: MapPin,
        description: 'Food banks, clinics, libraries and settlement offices around you.',
      },
    ],
  },
  {
    slug: 'housing',
    title: 'Housing',
    description: 'Search rentals, track every application, and find help with rent and deposits.',
    icon: Building2,
    items: [
      {
        path: '/housing',
        label: 'Housing',
        icon: Building2,
        description: 'The major rental sites in one place, an application tracker and rent programs.',
      },
    ],
  },
  {
    slug: 'health',
    title: 'Health',
    description: 'Health cards, family doctors, and free or low-cost care in your province.',
    icon: Heart,
    items: [
      {
        path: '/healthcare',
        label: 'Healthcare',
        icon: Heart,
        description: 'How to get a health card, find a doctor and reach mental health support.',
      },
    ],
  },
  {
    slug: 'work-study',
    title: 'Work and Study',
    description: 'Jobs, career tools, scholarships and schools for you and your family.',
    icon: Briefcase,
    items: [
      {
        path: '/jobs',
        label: 'Job Search',
        icon: Briefcase,
        description: 'Newcomer-friendly openings near you, with alerts for new roles.',
      },
      {
        path: '/work',
        label: 'Career Tools',
        icon: Sparkles,
        description: 'Resume builder, job tracker, interview prep and workplace rights.',
      },
      {
        path: '/scholarships',
        label: 'Scholarships',
        icon: GraduationCap,
        description: 'Grants and awards for newcomers, students and refugees.',
      },
      {
        path: '/education',
        label: 'Education',
        icon: BookOpen,
        description: 'Schools, language classes and credential recognition across Canada.',
      },
    ],
  },
  {
    slug: 'community',
    title: 'Community',
    description: 'Events, workshops and ways to meet people and give back.',
    icon: CalendarDays,
    items: [
      {
        path: '/events',
        label: 'Events',
        icon: CalendarDays,
        description: 'Community events, workshops and gatherings near you, with a calendar view.',
      },
      {
        path: '/volunteer',
        label: 'Volunteering',
        icon: Heart,
        description: 'Find volunteer roles that build Canadian experience and references.',
      },
    ],
  },
];

// The one overflow door: everything that is not Home, Explore or Nexa.
// Every label carries a dictionary key, translated at render time.
export const MORE_GROUPS = [
  {
    heading: 'Your account',
    headingKey: 'nav.account',
    items: [
      { path: '/checklist', label: 'Checklist', labelKey: 'nav.checklist', icon: ListChecks },
      { path: '/profile', label: 'Profile', labelKey: 'nav.profile', icon: User },
    ],
  },
  {
    heading: 'Resources',
    headingKey: 'nav.resources',
    items: [
      { path: '/more-tools', label: 'SmartLife', labelKey: 'nav.smartlife', icon: Sparkles },
      { path: '/news', label: 'News and Updates', labelKey: 'nav.news', icon: Newspaper },
      { path: '/deadlines', label: '2027 Deadlines', icon: CalendarDays },
      { path: '/resources/directory', label: 'National Directory', labelKey: 'nav.directory', icon: BookOpen },
      { path: '/transit-map', label: 'Transit Map', labelKey: 'nav.transit', icon: Bus },
      { path: '/legal', label: 'Legal and IRCC', labelKey: 'nav.legal', icon: Scale },
    ],
  },
  {
    heading: 'About and support',
    headingKey: 'nav.aboutGroup',
    items: [
      { path: '/about', label: 'About SettleSmart', labelKey: 'nav.about', icon: Info },
      { path: '/support-us', label: 'Support Us', labelKey: 'nav.support', icon: Heart },
      { path: '/meet-the-developer', label: 'Meet the Developer', labelKey: 'nav.developer', icon: Info },
      { path: '/connect', label: 'Connect AI Assistants', labelKey: 'nav.connect', icon: Plug },
      { path: '/analytics', label: 'Analytics', labelKey: 'nav.analytics', icon: BarChart3, adminOnly: true },
    ],
  },
];

// The three destinations that are always one tap away.
export const PRIMARY_TABS = [
  { path: '/', label: 'Home', labelKey: 'nav.home', icon: Home },
  { path: '/explore', label: 'Explore', labelKey: 'nav.explore', icon: Compass },
  { path: '/assistant', label: 'Nexa', labelKey: 'nav.nexa', icon: MessageCircle },
];

// The fourth button, on both devices. It only ever opens its list.
export const MORE_ENTRY = {
  path: '/more',
  label: 'More',
  labelKey: 'nav.more',
  icon: LayoutGrid,
  groups: MORE_GROUPS,
};

// Four buttons, identical on desktop and mobile.
export const NAV_BAR = [...PRIMARY_TABS, MORE_ENTRY];

// Root pages keep the logo; every other page shows the back button.
export const ROOT_TABS = ['/', '/explore', '/assistant', '/more'];

// Which top-level destination owns the current page.
export function getActiveTab(pathname) {
  if (pathname === '/explore' || pathname.startsWith('/explore/')) return '/explore';
  if (MORE_GROUPS.some(group => group.items.some(item => item.path === pathname))) return '/more';
  return pathname;
}

export function findExploreGroup(slug) {
  return EXPLORE_GROUPS.find(group => group.slug === slug) || null;
}

// A navigation label in the chosen language, falling back to the English label.
export function navText(t, entry) {
  if (!entry) return '';
  if (entry.labelKey && typeof t === 'function') return t(entry.labelKey);
  return entry.label || '';
}

export function navHeading(t, group) {
  if (!group) return '';
  if (group.headingKey && typeof t === 'function') return t(group.headingKey);
  return group.heading || '';
}

// Drop admin-only entries for everyone else.
export function visibleGroups(groups, user) {
  return groups
    .map(group => ({ ...group, items: group.items.filter(item => !item.adminOnly || user?.role === 'admin') }))
    .filter(group => group.items.length > 0);
}