import { Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import NavSheet from '@/components/layout/NavSheet';
import { NAV_BAR, visibleGroups, navText } from '@/lib/navigationConfig';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// Mobile bar: the same four buttons as the desktop header, read from the shared
// navigation config. Home, Explore and Nexa go straight to their pages; More
// opens a bottom sheet with the full list.
export default function MobileBottomNav({ activeTab, location, user, onSearch }) {
  const { t } = useLanguage();
  const [openSheet, setOpenSheet] = useState(null);

  // Any route change closes the sheet.
  useEffect(() => {
    setOpenSheet(null);
  }, [location.pathname]);

  const sheetTab = openSheet ? NAV_BAR.find(tab => tab.path === openSheet) : null;
  const sheetGroups = sheetTab ? visibleGroups(sheetTab.groups || [], user) : [];

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 safe-area-bottom select-none">
      <NavSheet
        open={!!sheetTab}
        title={sheetTab ? navText(t, sheetTab) : t('nav.more')}
        groups={sheetGroups}
        pathname={location.pathname}
        onClose={() => setOpenSheet(null)}
        onSearch={onSearch ? () => { setOpenSheet(null); onSearch(); } : undefined}
      />

      <nav className="bg-card/90 backdrop-blur-xl border-t border-border/50">
        <div className="flex items-center justify-around gap-0.5 px-1.5 py-1">
          {NAV_BAR.map(item => {
            const isActive = activeTab === item.path;
            const isOpen = openSheet === item.path;
            const tabClass = cn(
              "nav-pulse-btn flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-medium transition-colors",
              isActive || isOpen ? "text-primary" : "text-muted-foreground"
            );
            const content = (
              <>
                <item.icon className={cn("w-5 h-5", (isActive || isOpen) && "stroke-[2.5]")} />
                <span className="text-[11px] leading-none">{navText(t, item)}</span>
              </>
            );

            if (item.groups) {
              return (
                <button
                  key={item.path}
                  onClick={() => setOpenSheet(prev => (prev === item.path ? null : item.path))}
                  aria-label={navText(t, item)}
                  aria-haspopup="dialog"
                  aria-expanded={isOpen}
                  className={tabClass}
                >
                  {content}
                </button>
              );
            }

            return (
              <Link
                key={item.path}
                to={item.path}
                aria-label={navText(t, item)}
                aria-current={isActive ? 'page' : undefined}
                className={tabClass}
              >
                {content}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}