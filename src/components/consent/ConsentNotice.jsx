import { ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// One inline notice for every consent surface: an icon, a short explanation and
// whatever controls the surface needs (a checkbox, Allow / Not now buttons).
export default function ConsentNotice({ title, body, children, actions, icon: Icon = ShieldCheck, className }) {
  const { t } = useLanguage();
  return (
    <div className={cn('rounded-2xl border border-primary/25 bg-primary/5 p-4', className)}>
      <div className="flex items-start gap-3">
        <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary/15">
          <Icon className="h-4 w-4 text-primary" />
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          {title && <h3 className="font-heading text-sm font-bold leading-snug text-foreground">{title}</h3>}
          {body && <p className="text-xs leading-relaxed text-muted-foreground">{body}</p>}
          {children}
          <p className="text-[11px] text-muted-foreground">
            <Link to="/terms" className="underline underline-offset-2 hover:text-primary">{t('consent.terms')}</Link>
            <span className="px-1">·</span>
            <Link to="/privacy" className="underline underline-offset-2 hover:text-primary">{t('consent.privacy')}</Link>
          </p>
          {actions && <div className="flex flex-wrap gap-2 pt-1">{actions}</div>}
        </div>
      </div>
    </div>
  );
}