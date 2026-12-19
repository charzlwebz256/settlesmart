import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { X, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import LanguageSwitcher from '@/components/i18n/LanguageSwitcher';
import { navHeading, navText } from '@/lib/navigationConfig';

// Mobile bottom sheet: full-width rows, group headings and order shared with the
// desktop dropdown. Escape closes, Tab is trapped inside, and the panel clears
// the home indicator with safe-area padding.
export default function NavSheet({ open, title, groups, pathname, onClose, onSearch }) {
  const { t } = useLanguage();
  const panelRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll('a[href], button:not([disabled])');
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90] md:hidden">
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            aria-label="Close menu"
            className="absolute inset-0 h-full w-full bg-black/50"
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            className="absolute bottom-0 left-0 right-0 max-h-[80vh] overflow-y-auto rounded-t-2xl border-t border-border bg-card pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl"
          >
            <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-border/40 bg-card/95 px-4 pb-2 pt-3 backdrop-blur">
              <p className="font-heading text-base font-bold">{title}</p>
              <button
                ref={closeRef}
                onClick={onClose}
                aria-label="Close menu"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="px-3 pb-2">
              {onSearch && (
                <div className="border-b border-border/40 px-0 pb-2 pt-2">
                  <button
                    type="button"
                    onClick={onSearch}
                    className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <Search className="h-5 w-5 shrink-0 text-primary/70" />
                    <span>{t('nav.search')}</span>
                  </button>
                </div>
              )}

              {groups.map(group => (
                <div key={group.heading} className="mb-1">
                  <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {navHeading(t, group)}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map(item => {
                      const isActive = pathname === item.path;
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          onClick={onClose}
                          aria-current={isActive ? 'page' : undefined}
                          className={cn(
                            "flex min-h-[48px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                            isActive ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted"
                          )}
                        >
                          <item.icon
                            className={cn(
                              "h-5 w-5 shrink-0",
                              item.tone === 'danger' ? "text-red-500" : "text-primary/70"
                            )}
                          />
                          <span className="truncate">{navText(t, item)}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="mt-2 border-t border-border/40 px-1 pt-3">
                <LanguageSwitcher />
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}