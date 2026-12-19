import { useState } from 'react';
import usePageSeo from '@/hooks/usePageSeo';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, MapPin, ChevronRight, Pencil, MessageCircle, Mic, Keyboard, Volume2, ShieldCheck } from 'lucide-react';
import NexaQuickStart from '@/components/assistant/NexaQuickStart';
import StartingPoints from '@/components/assistant/StartingPoints';
import NexaAvatarCall from '@/components/assistant/NexaAvatarCall';
import NexaVoiceChat from '@/components/assistant/NexaVoiceChat';
import NexaChatPanel from '@/components/nexa/NexaChatPanel';
import { useAuth } from '@/lib/AuthContext';
import { useLocation_ } from '@/lib/LocationContext';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import ConsentNotice from '@/components/consent/ConsentNotice';
import ConsentChoice from '@/components/consent/ConsentChoice';
import BlockedPanel from '@/components/consent/BlockedPanel';
import NeverShareNote from '@/components/consent/NeverShareNote';
import { useConsent } from '@/hooks/useConsent';
import { CONSENT_TYPES } from '@/lib/consent';

const STATUS_LABELS = {
  permanent_resident: 'Permanent resident',
  refugee: 'Refugee',
  international_student: 'International student',
  temporary_worker: 'Temporary worker',
  asylum_seeker: 'Asylum seeker',
  citizen: 'Citizen',
  other: 'Newcomer',
};

export default function Assistant() {
  usePageSeo({
    title: 'Nexa, your AI settlement guide — SettleSmart',
    description: 'Ask Nexa anything about settling in Canada, in your language, free.',
    path: '/assistant',
  });
  const { isAuthenticated, user } = useAuth();
  const { city: detectedCity, province: detectedProvince } = useLocation_();
  const { t, isEnglish } = useLanguage();
  const [guest, setGuest] = useState(null);
  const [mode, setMode] = useState('talk');
  const [noticeOpen, setNoticeOpen] = useState(false);
  const navigate = useNavigate();
  const nexaConsent = useConsent(CONSENT_TYPES.NEXA_AI, '/assistant');

  const useChat = (withVoice) => setMode(withVoice ? 'voice' : 'type');

  const { data: profile } = useQuery({
    queryKey: ['myProfile'],
    enabled: isAuthenticated,
    queryFn: async () => {
      const me = await base44.auth.me();
      const results = await base44.entities.UserProfile.filter({ created_by_id: me.id });
      return results[0] || null;
    },
  });

  const resetGuest = () => setGuest(null);

  const place = [profile?.city || (isAuthenticated ? detectedCity : guest?.city), profile?.province || (isAuthenticated ? detectedProvince : guest?.province)]
    .filter(Boolean)
    .join(', ');
  const statusLabel = profile?.immigration_status ? STATUS_LABELS[profile.immigration_status] : null;
  const firstName = (user?.full_name || '').trim().split(' ')[0];

  // Signed-out visitors start with the three questions, not a blank call
  if (!isAuthenticated && !guest) {
    return <NexaQuickStart defaultProvince={detectedProvince} defaultCity={detectedCity} onComplete={setGuest} />;
  }

  const guestContext = guest
    ? { city: guest.city, province: guest.province, immigration_status: guest.role, interests: [guest.goal] }
    : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 pb-24 md:pb-10">
      {/* Header */}
      <div className="mb-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0">
              <h1 className="font-heading text-lg font-bold leading-tight">{t('nexa.title')}</h1>
              <p className="truncate text-xs text-muted-foreground">{t('nexa.subtitle')}</p>
            </div>
          </div>

          {isAuthenticated ? (
            <Link
              to="/profile"
              className="flex flex-shrink-0 items-center gap-2 rounded-xl border border-border/50 bg-card py-1 pl-2 pr-1 transition-colors hover:border-primary/30"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
                {(firstName || 'U').charAt(0).toUpperCase()}
              </span>
              <span className="hidden text-left leading-tight sm:block">
                <span className="block max-w-[120px] truncate text-xs font-semibold">{user?.full_name || 'My account'}</span>
                <span className="block text-[10px] text-muted-foreground">View profile</span>
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          ) : (
            <button
              onClick={resetGuest}
              className="flex flex-shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              <Pencil className="h-3.5 w-3.5" /> Change answers
            </button>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 text-primary" />
          {isAuthenticated ? (
            <>
              <span>{place ? `Personalised for ${place}` : 'Add your city in your profile'}</span>
              {statusLabel && <span className="opacity-40">·</span>}
              {statusLabel && <span>{statusLabel}</span>}
            </>
          ) : (
            <span>
              Personalised for {[guest.city, guest.province].filter(Boolean).join(', ')} · {guest.roleLabel} · {guest.goalLabel}
            </span>
          )}
          <button
            type="button"
            onClick={() => setNoticeOpen((prev) => !prev)}
            className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
          >
            <ShieldCheck className="h-3 w-3" /> {t('consent.nexaNoticeLink')}
          </button>
        </div>
      </div>

      {noticeOpen && (
        <ConsentNotice
          className="mb-4"
          title={t('consent.nexaTitle')}
          body={t('consent.nexaBody')}
          actions={
            <button
              type="button"
              onClick={() => setNoticeOpen(false)}
              className="rounded-lg border border-border/60 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground"
            >
              {t('consent.dismiss')}
            </button>
          }
        >
          <NeverShareNote />
        </ConsentNotice>
      )}

      <div className="mb-4 inline-flex rounded-xl border border-border/50 bg-card p-1">
        <button
          onClick={() => setMode('talk')}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            mode === 'talk' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Mic className="h-3.5 w-3.5" /> {t('nexa.talk')}
        </button>
        <button
          onClick={() => setMode('voice')}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            mode === 'voice' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Volume2 className="h-3.5 w-3.5" /> {t('nexa.voiceChat')}
        </button>
        <button
          onClick={() => setMode('type')}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            mode === 'type' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Keyboard className="h-3.5 w-3.5" /> {t('nexa.type')}
        </button>
      </div>

      {/* The live call speaks English only, so a non-English visitor is offered
          the text chat in their own language instead. */}
      {!isEnglish && mode === 'talk' && (
        <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
          <p className="text-xs font-medium leading-relaxed text-foreground">{t('nexa.liveEnglish')}</p>
          <button
            onClick={() => setMode('type')}
            className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <Keyboard className="h-3.5 w-3.5" />
            {t('nexa.useTextChat')}
          </button>
        </div>
      )}

      {nexaConsent.loading ? (
        <div className="h-40 animate-pulse rounded-2xl border border-border/50 bg-muted/30" />
      ) : nexaConsent.declined ? (
        <BlockedPanel
          message={t('consent.declineNexa')}
          onChangeMind={nexaConsent.reopen}
          onBack={() => navigate('/')}
        />
      ) : !nexaConsent.granted ? (
        <ConsentNotice
          title={t('consent.nexaTitle')}
          body={t('consent.nexaBody')}
          actions={<ConsentChoice onAccept={() => nexaConsent.accept()} onDecline={() => nexaConsent.decline()} />}
        >
          <NeverShareNote />
        </ConsentNotice>
      ) : mode === 'talk' ? (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,20rem)_1fr] md:items-start">
        <NexaAvatarCall guest={guestContext} onUseChat={useChat} />

        <div className="space-y-4">
          <div className="rounded-2xl border border-border/50 bg-card p-4">
            <h2 className="mb-1 flex items-center gap-1.5 font-heading text-sm font-bold">
              <MessageCircle className="h-4 w-4 text-primary" />
              {firstName ? `Welcome back, ${firstName}` : 'How this works'}
            </h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Press start and speak naturally. Nexa hears you, answers out loud with her face in view, and can stop and
              listen at any time. She knows {place ? `you are in ${place}` : 'the basics of settling in Canada'} and will
              point you to the right page of SettleSmart when a local detail matters.
            </p>
          </div>

          {guest && <StartingPoints goal={guest.goal} province={guest.province} />}
        </div>
      </div>
      ) : mode === 'voice' ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,20rem)_1fr] md:items-start">
          <NexaVoiceChat guest={guestContext} profile={profile} />

          <div className="space-y-4">
            <div className="rounded-2xl border border-border/50 bg-card p-4">
              <h2 className="mb-1 flex items-center gap-1.5 font-heading text-sm font-bold">
                <Volume2 className="h-4 w-4 text-primary" />
                Hands-free voice chat
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Press start and speak. Nexa hears you, answers out loud and keeps listening, so there is nothing to type.
                She knows {place ? `you are in ${place}` : 'the basics of settling in Canada'} and will point you to the
                right page of SettleSmart when a local detail matters.
              </p>
            </div>

            {guest && <StartingPoints goal={guest.goal} province={guest.province} />}
          </div>
        </div>
      ) : (
        <NexaChatPanel
          guest={guestContext}
          profile={profile}
          className="h-[calc(100vh-20rem)] min-h-[420px]"
        />
      )}
    </div>
  );
}