import { Info } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { cn } from '@/lib/utils';

// Directory listings and articles are English-only for now: say so plainly,
// and say nothing at all when the app is already in English.
export default function EnglishOnlyNote({ className }) {
  const { t, isEnglish } = useLanguage();
  if (isEnglish) return null;

  return (
    <p
      className={cn(
        'mt-2 inline-flex items-start gap-1.5 rounded-lg bg-muted px-2.5 py-1.5 text-[11px] leading-snug text-muted-foreground',
        className
      )}
    >
      <Info className="mt-0.5 h-3 w-3 flex-shrink-0 text-primary" />
      <span>{t('note.englishOnly')}</span>
    </p>
  );
}