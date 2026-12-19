import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { cn } from '@/lib/utils';

const ISSUE_TYPES = [
  { value: 'wrong_phone', key: 'report.wrongPhone' },
  { value: 'wrong_address', key: 'report.wrongAddress' },
  { value: 'wrong_hours', key: 'report.wrongHours' },
  { value: 'permanently_closed', key: 'report.closed' },
  { value: 'wrong_website', key: 'report.wrongWebsite' },
  { value: 'other', key: 'report.other' },
];

const SESSION_KEY = 'settlesmart.reported.v1';

function readReported() {
  try {
    const list = JSON.parse(sessionStorage.getItem(SESSION_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (_e) {
    return [];
  }
}

function rememberReported(key) {
  try {
    const list = readReported();
    if (!list.includes(key)) sessionStorage.setItem(SESSION_KEY, JSON.stringify([...list, key]));
  } catch (_e) {
    // A blocked session storage only means the duplicate check is skipped.
  }
}

// One small dialog for every listing on the site. No name, email or phone is
// asked for: a signed-in person is linked to their account automatically.
export default function ListingReportDialog({ open, onOpenChange, listing }) {
  const { t } = useLanguage();
  const [issue, setIssue] = useState('');
  const [details, setDetails] = useState('');
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');

  if (!listing) return null;

  const reportKey = `${listing.id}|${issue}`;

  const reset = () => {
    setIssue('');
    setDetails('');
    setState('idle');
    setError('');
  };

  const handleOpenChange = (next) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!issue) return;
    if (readReported().includes(reportKey)) {
      setState('duplicate');
      return;
    }
    setState('sending');
    setError('');
    try {
      await base44.entities.ListingReport.create({
        listing_id: String(listing.id),
        listing_name: listing.name,
        listing_type: listing.type || 'listing',
        issue_type: issue,
        details: details.trim(),
        page_path: window.location.pathname,
        status: 'new',
      });
      rememberReported(reportKey);
      setState('done');
    } catch (err) {
      setState('idle');
      setError(err?.message || t('report.error'));
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-base leading-snug">{t('report.title')}</DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">{t('report.intro')}</DialogDescription>
        </DialogHeader>

        {state === 'done' ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/5 p-3">
              <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
              <div>
                <p className="text-sm font-semibold text-foreground">{t('report.thanksTitle')}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{t('report.thanksBody')}</p>
              </div>
            </div>
            <Button className="w-full rounded-xl" onClick={() => handleOpenChange(false)}>
              {t('report.close')}
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <fieldset className="space-y-1.5">
              <legend className="sr-only">{t('report.title')}</legend>
              {ISSUE_TYPES.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors',
                    issue === option.value
                      ? 'border-primary bg-primary/10 font-semibold text-primary'
                      : 'border-border/60 text-foreground hover:bg-muted'
                  )}
                >
                  <input
                    type="radio"
                    name="listing-issue"
                    value={option.value}
                    checked={issue === option.value}
                    onChange={() => { setIssue(option.value); setState('idle'); }}
                    className="h-4 w-4 accent-primary"
                  />
                  {t(option.key)}
                </label>
              ))}
            </fieldset>

            <div>
              <label htmlFor="listing-report-details" className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                {t('report.details')}
              </label>
              <Textarea
                id="listing-report-details"
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                maxLength={1000}
                rows={3}
                placeholder={t('report.detailsPlaceholder')}
                className="rounded-xl text-sm"
              />
            </div>

            {state === 'duplicate' && (
              <p className="text-[11px] font-medium leading-relaxed text-amber-950 dark:text-amber-200">
                {t('report.already')}
              </p>
            )}
            {error && <p className="text-[11px] font-medium text-destructive">{error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" className="rounded-xl" onClick={() => handleOpenChange(false)}>
                {t('report.close')}
              </Button>
              <Button type="submit" className="rounded-xl gap-1.5" disabled={!issue || state === 'sending'}>
                {state === 'sending' && <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />}
                {state === 'sending' ? t('report.sending') : t('report.submit')}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}