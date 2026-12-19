import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, ListChecks, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// Settlement roadmap: how far the person has come through their milestones,
// and the three steps waiting for them next. Driven by the Checklist items.
export default function SettlementRoadmap({ items = [] }) {
  const { t } = useLanguage();

  const total = items.length;
  const done = items.filter((item) => item.is_completed).length;
  const progress = total > 0 ? (done / total) * 100 : 0;
  const next = items
    .filter((item) => !item.is_completed)
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .slice(0, 3);

  // Not started: a short, friendly prompt instead of an empty bar.
  if (total === 0) {
    return (
      <div className="bg-card rounded-2xl border border-border/50 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <ListChecks className="h-4 w-4 text-primary" />
          </span>
          <h2 className="font-heading text-sm font-bold sm:text-base">{t('checklist.progress')}</h2>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {t('checklist.generateBody')}
        </p>
        <Link to="/checklist" className="mt-3 block">
          <Button size="sm" className="w-full gap-1.5 rounded-xl text-xs">
            <Sparkles className="h-3.5 w-3.5" />
            {t('checklist.generate')}
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-2xl border border-border/50 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <ListChecks className="h-4 w-4 text-primary" />
          </span>
          <div className="min-w-0">
            <h2 className="font-heading text-sm font-bold leading-tight sm:text-base">
              {t('checklist.progress')}
            </h2>
            <p className="text-[11px] text-muted-foreground">
              {done} / {total} {t('checklist.done')}
            </p>
          </div>
        </div>
        <Link to="/checklist" className="flex-shrink-0">
          <Button variant="outline" size="sm" className="gap-1 rounded-lg px-2 text-[11px]">
            {t('nav.checklist')}
            <ArrowRight className="h-3 w-3" />
          </Button>
        </Link>
      </div>

      <Progress value={progress} className="mt-3 h-2" />

      {next.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {next.map((item) => (
            <li key={item.id} className="flex items-center gap-2 rounded-lg bg-muted/50 px-2.5 py-1.5">
              <Circle className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground/40" />
              <span className="min-w-0 truncate text-xs font-medium">{item.title}</span>
            </li>
          ))}
        </ul>
      )}

      {next.length === 0 && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-primary">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {done} / {total} {t('checklist.done')}
        </p>
      )}
    </div>
  );
}