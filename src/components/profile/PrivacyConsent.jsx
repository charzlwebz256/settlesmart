import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { ShieldCheck, Download, Trash2, Loader2, Check, CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { ALL_CONSENT_TYPES, CONSENT_STATUS, answerConsent } from '@/lib/consent';
import { format, parseISO } from 'date-fns';

function prettyDate(value) {
  try {
    return format(parseISO(value), 'MMM d, yyyy');
  } catch (_error) {
    return value || '';
  }
}

// Every consent with its status and date, switchable either way. Changing an
// answer only rewrites that answer: no other record is ever touched.
export default function PrivacyConsent({ onDeleteAccount }) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState('');
  const [downloaded, setDownloaded] = useState(false);

  const { data: rows = [] } = useQuery({
    queryKey: ['myConsents'],
    queryFn: async () => {
      const me = await base44.auth.me();
      if (!me) return [];
      const result = await base44.entities.ConsentLog.filter({ created_by_id: me.id });
      return result || [];
    },
  });

  // The newest answer per type wins.
  const latest = {};
  rows.forEach((row) => {
    const current = latest[row.consent_type];
    if (!current || String(row.granted_at || '') > String(current.granted_at || '')) {
      latest[row.consent_type] = row;
    }
  });

  const decide = async (type, status) => {
    setBusy(type);
    try {
      await answerConsent(type, status, '/profile');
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
      const [profile, checklist, jobs, savedEvents, savedResources, housing, scholarships, consents] = await Promise.all([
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
        consents,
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

      <div className="space-y-2">
        {ALL_CONSENT_TYPES.map((type) => {
          const row = latest[type];
          // A row written before answers had a status was an acceptance.
          const status = row?.status || (row ? CONSENT_STATUS.ACCEPTED : CONSENT_STATUS.PENDING);
          const accepted = status === CONSENT_STATUS.ACCEPTED;
          const declined = status === CONSENT_STATUS.DECLINED;
          return (
            <div key={type} className="flex items-center justify-between gap-3 rounded-xl border border-border/50 px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">{t(`consent.type.${type}`)}</p>
                <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1 font-medium">
                    {accepted && <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
                    {declined && <XCircle className="h-3 w-3 text-red-500" />}
                    {accepted ? t('consent.status.accepted') : declined ? t('consent.status.declined') : t('consent.status.pending')}
                  </span>
                  {row?.granted_at && <span>· {prettyDate(row.granted_at)}</span>}
                </p>
              </div>
              <button
                type="button"
                onClick={() => decide(type, accepted ? CONSENT_STATUS.DECLINED : CONSENT_STATUS.ACCEPTED)}
                disabled={busy === type}
                className="flex-shrink-0 rounded-lg border border-border/60 px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
              >
                {busy === type
                  ? <Loader2 className="h-3 w-3 animate-spin" />
                  : accepted ? t('consent.decline') : t('consent.accept')}
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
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