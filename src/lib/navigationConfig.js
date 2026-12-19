import {
  Home, Compass, MessageCircle, ListChecks, User,
  Wallet, Search, MapPin, Building2, Heart, Briefcase, Sparkles, GraduationCap,
  LayoutGrid, Newspaper, BookOpen, Bus, Scale, Info, Plug, BarChart3, ShieldAlert,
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

// Explore is grouped, and the same groups and order are used everywhere.
export const EXPLORE_GROUPS = [
  {
    heading: 'Money and Benefits',
    items: [
      { path: '/benefits', label: 'Benefits', icon: Wallet },
      { path: '/services', label: 'Settlement Services', icon: Search },
      { path: '/near-me', label: 'Near Me', icon: MapPin },
    ],
  },
  {
    heading: 'Housing',
    items: [{ path: '/housing', label: 'Housing', icon: Building2 }],
  },
  {
    heading: 'Health',
    items: [{ path: '/healthcare', label: 'Healthcare', icon: Heart }],
  },
  {
    heading: 'Work and Study',
    items: [
      { path: '/jobs', label: 'Job Search', icon: Briefcase },
      { path: '/work', label: 'Career Tools', icon: Sparkles },
      { path: '/scholarships', label: 'Scholarships', icon: GraduationCap },
    ],
  },
];

// The one overflow door: everything that is not one of the five destinations.
export const MORE_GROUPS = [
  {
    heading: 'Resources',
    items: [
      { path: '/more-tools', label: 'More tools', icon: LayoutGrid },
      { path: '/news', label: 'News and Updates', icon: Newspaper },
      { path: '/resources/directory', label: 'National Directory', icon: BookOpen },
      { path: '/transit-map', label: 'Transit Map', icon: Bus },
      { path: '/legal', label: 'Legal and IRCC', icon: Scale },
    ],
  },
  {
    heading: 'About and support',
    items: [
      { path: '/about', label: 'About SettleSmart', icon: Info },
      { path: '/support-us', label: 'Support Us', icon: Heart },
      { path: '/meet-the-developer', label: 'Meet the Developer', icon: Info },
      { path: '/connect', label: 'Connect AI Assistants', icon: Plug },
      { path: '/analytics', label: 'Analytics', icon: BarChart3, adminOnly: true },
    ],
  },
];

// The five destinations, identical on both devices.
export const PRIMARY_TABS = [
  { path: '/', label: 'Home', icon: Home },
  { path: '/explore', label: 'Explore', icon: Compass, groups: EXPLORE_GROUPS },
  { path: '/assistant', label: 'Ask Nexa', icon: MessageCircle },
  { path: '/checklist', label: 'Checklist', icon: ListChecks },
  { path: '/profile', label: 'Profile', icon: User, sheet: true },
];

export const MORE_ENTRY = {
  path: '/more',
  label: 'More',
  icon: LayoutGrid,
  groups: MORE_GROUPS,
};

// Desktop header: the five tabs plus the More door.
export const DESKTOP_NAV = [...PRIMARY_TABS, MORE_ENTRY];

// Mobile Profile sheet: the profile itself, emergency help, then the More door.
export const MOBILE_PROFILE_GROUPS = [
  {
    heading: 'Your account',
    items: [
      { path: '/profile', label: 'My Profile', icon: User },
      EMERGENCY_LINK,
    ],
  },
  ...MORE_GROUPS,
];

// Root pages keep the logo; every other page shows the back button.
export const ROOT_TABS = ['/', '/explore', '/assistant', '/checklist', '/profile', '/more'];

const GROUPED_PATHS = [
  ...PRIMARY_TABS.filter(tab => tab.groups)
    .flatMap(tab => tab.groups.flatMap(group => group.items.map(item => ({ path: item.path, tab: tab.path })))),
  ...MORE_GROUPS.flatMap(group => group.items.map(item => ({ path: item.path, tab: '/more' }))),
];

// Which top-level destination owns the current page.
export function getActiveTab(pathname) {
  const match = GROUPED_PATHS.find(item => item.path === pathname);
  if (match) return match.tab;
  if (pathname === '/resources' || pathname.startsWith('/resources/')) return '/more';
  return pathname;
}

// Drop admin-only entries for everyone else.
export function visibleGroups(groups, user) {
  return groups
    .map(group => ({ ...group, items: group.items.filter(item => !item.adminOnly || user?.role === 'admin') }))
    .filter(group => group.items.length > 0);
}