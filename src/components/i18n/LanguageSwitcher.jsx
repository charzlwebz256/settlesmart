import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { LANGUAGES } from '@/lib/i18n/languages';
import { cn } from '@/lib/utils';

// Plain buttons rather than a popover: this sits inside the navigation panels,
// where a portal would render underneath them.
export default function LanguageSwitcher({ className, label = true }) {
  const { lang, setLanguage, t } = useLanguage();

  return (
    <div className={cn('min-w-0', className)}>
      {label && (
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {t('nav.language')}
        </p>
      )}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('nav.language')}>
        {LANGUAGES.map((language) => {
          const active = language.code === lang;
          return (
            <button
              key={language.code}
              type="button"
              onClick={() => setLanguage(language.code)}
              aria-pressed={active}
              lang={language.code}
              className={cn(
                'min-h-[36px] rounded-lg border px-2.5 text-xs font-medium transition-colors',
                active
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border/60 text-muted-foreground hover:border-primary/30 hover:text-foreground'
              )}
            >
              {language.native}
            </button>
          );
        })}
      </div>
    </div>
  );
}