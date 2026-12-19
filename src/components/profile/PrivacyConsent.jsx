import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { ShieldCheck, Download, Trash2, Loader2, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { withdrawConsent } from '@/lib/consent';
import { format, parseISO } from 'date-fns';

function prettyDate(value) {
  try {
    return format(parseISO(value), 'MMM d, yyyy');
  } catch (_error) {
    return value || '';
  }
}

// Lists every consent the person gave, lets each be withdrawn, and carries the
// two data controls. Withdrawing only stamps revoked_at: no record is deleted.
export default function PrivacyConsent({ onDeleteAccount }) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState('');
  const [downloaded, setDownloaded] = useState(false);

  const { data: consents = [] } = useQuery({
    queryKey: ['myConsents'],
    queryFn: async () => {
      const me = await base44.auth.me();
      if (!me) return [];
      const rows = await base44.entities.ConsentLog.filter({ created_by_id: me.id });
      return (rows || []).sort((a, b) => String(b.granted_at || '').localeCompare(String(a.granted_at || '')));
    },
  });

  const active = consents.filter((row) => !row.revoked_at);
  const withdrawn = consents.filter((row) => row.revoked_at);

  const withdraw = async (id) => {
    setBusy(id);
    try {
      await withdrawConsent(id);
      await queryClient.invalidateQueries({ queryKey: ['myConsents'] });
    } finally {
      setBusy('');
    }
  };

  const download = async () => {
    setBusy('download');
    setDownloaded(false);
    try {
      const me = await base44.auth.me();
      const mine = { created_by_id: me.id };
      const [profile, checklist, jobs, savedEvents, savedResources, housing, scholarships, consentRows] = await Promise.all([
        base44.entities.UserProfile.filter(mine),
        base44.entities.ChecklistItem.filter(mine),
        base44.entities.JobApplication.filter(mine),
        base44.entities.SavedEvent.filter(mine),
        base44.entities.SavedResource.filter(mine),
        base44.entities.HousingApplication.filter(mine),
        base44.entities.SavedScholarship.filter(mine),
        base44.entities.ConsentLog.filter(mine),
      ]);
      const payload = {
        exported_at: new Date().toISOString(),
        account: { email: me.email, full_name: me.full_name },
        profile,
        checklist,
        job_applications: jobs,
        saved_events: savedEvents,
        saved_resources: savedResources,
        housing_applications: housing,
        saved_scholarships: scholarships,
        consents: consentRows,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'settlesmart-my-data.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setDownloaded(true);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="bg-card rounded-2xl border border-border/50 p-6">
      <h3 className="font-heading font-bold text-base mb-1 flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-primary" />
        {t('consent.privacyTitle')}
      </h3>
      <p className="text-xs text-muted-foreground mb-4 leading-relaxed">{t('consent.privacyBody')}</p>

      {active.length === 0 && withdrawn.length === 0 && (
        <p className="text-xs text-muted-foreground mb-4">{t('consent.none')}</p>
      )}

      <div className="space-y-2">
        {active.map((row) => (
          <div key={row.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/50 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">{t(`consent.type.${row.consent_type}`)}</p>
              <p className="text-[11px] text-muted-foreground">{t('consent.givenOn')} {prettyDate(row.granted_at)}</p>
            </div>
            <button
              type="button"
              onClick={() => withdraw(row.id)}
              disabled={busy === row.id}
              className="flex-shrink-0 rounded-lg border border-border/60 px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive disabled:opacity-50"
            >
              {busy === row.id ? <Loader2 className="h-3 w-3 animate-spin" /> : t('consent.withdraw')}
            </button>
          </div>
        ))}
        {withdrawn.map((row) => (
          <div key={row.id} className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-border/50 px-3 py-2.5 opacity-70">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-muted-foreground line-through">{t(`consent.type.${row.consent_type}`)}</p>
              <p className="text-[11px] text-muted-foreground">{prettyDate(row.revoked_at)}</p>
            </div>
            <span className="flex-shrink-0 text-[11px] font-semibold text-muted-foreground">{t('consent.withdrawn')}</span>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" size="sm" className="rounded-xl gap-2">
              <Download className="w-3.5 h-3.5" />
              {t('consent.downloadData')}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('consent.downloadData')}</AlertDialogTitle>
              <AlertDialogDescription>{t('consent.downloadConfirm')}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="rounded-xl">{t('common.cancel')}</AlertDialogCancel>
              <AlertDialogAction onClick={download} disabled={busy === 'download'} className="rounded-xl">
                {busy === 'download' ? <Loader2 className="w-4 h-4 animate-spin" /> : t('consent.downloadData')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" size="sm" className="rounded-xl gap-2 text-destructive hover:text-destructive">
              <Trash2 className="w-3.5 h-3.5" />
              {t('consent.deleteAccount')}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('profile.deleteAccount')}</AlertDialogTitle>
              <AlertDialogDescription>{t('profile.dangerBody')}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="rounded-xl">{t('common.cancel')}</AlertDialogCancel>
              <AlertDialogAction onClick={onDeleteAccount} className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {t('consent.deleteAccount')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {downloaded && (
        <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-emerald-600">
          <Check className="w-3.5 h-3.5" /> {t('consent.downloadData')}
        </p>
      )}
    </div>
  );
}