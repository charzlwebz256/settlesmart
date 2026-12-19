import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import LanguageSwitcher from '@/components/i18n/LanguageSwitcher';
import { navHeading, navText } from '@/lib/navigationConfig';
import useOverlayFocus from '@/hooks/useOverlayFocus';

// Desktop dropdown panel: one column per group, headings identical to the
// mobile sheet because both read the same config.
export default function NavDropdown({ title, groups, pathname, onClose }) {
  const { t } = useLanguage();
  const panelRef = useRef(null);
  // Opens with the focus inside, keeps Tab in the panel, closes on Escape and
  // hands the focus back to the button that opened it.
  useOverlayFocus(true, panelRef, { onClose });

  return (
    <motion.div
      ref={panelRef}
      role="group"
      aria-label={title}
      initial={{ opacity: 0, y: -4, x: '-50%' }}
      animate={{ opacity: 1, y: 0, x: '-50%' }}
      exit={{ opacity: 0, y: -4, x: '-50%' }}
      transition={{ duration: 0.12 }}
      className="absolute left-1/2 top-full z-[80] mt-2 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover p-4 shadow-2xl"
    >
      {title && (
        <p className="mb-2 px-2 font-heading text-sm font-bold text-foreground">{title}</p>
      )}
      <div className="flex flex-wrap justify-center gap-5">
        {groups.map(group => (
          <div key={group.heading} className="min-w-[10rem] max-w-[13rem]">
            <p className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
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
                      "flex min-h-[44px] items-center gap-2 whitespace-normal rounded-lg px-2 text-left text-sm font-medium leading-snug transition-colors",
                      isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <item.icon className="h-4 w-4 shrink-0 text-primary/60" />
                    <span>{navText(t, item)}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* The language door lives with the navigation list, on every device. */}
      <div className="mt-3 border-t border-border/40 px-2 pt-3">
        <LanguageSwitcher />
      </div>
    </motion.div>
  );
}