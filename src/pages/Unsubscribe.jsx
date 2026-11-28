import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Loader2, MailX, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

const LOGO = 'https://media.base44.com/images/public/69f2dbb716d886c9c4ab31fc/e474b1609_SettleSmart.jpg';
const SUPPORT_EMAIL = 'support@settlesmart.ca';

// The web editor frames the page and the native editor serves it from a preview
// host, so the owner can see the real page at /unsubscribe without a token.
const inEditorPreview = () =>
  window.self !== window.top || /^preview(-sandbox)?--/.test(window.location.hostname);

export default function Unsubscribe() {
  const [status, setStatus] = useState('working');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
    if (!token) {
      setStatus(inEditorPreview() ? 'preview' : 'invalid');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const response = await fetch('/api/app-emails/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        if (cancelled) return;
        if (response.ok) setStatus('unsubscribed');
        else if (response.status === 400) setStatus('invalid');
        else setStatus('error');
      } catch (_error) {
        if (!cancelled) setStatus('error');
      }
    })();

    return () => { cancelled = true; };
  }, [attempt]);

  const retry = () => {
    setStatus('working');
    setAttempt((value) => value + 1);
  };

  const heading = {
    working: 'Updating your email preferences',
    unsubscribed: "You're unsubscribed",
    invalid: 'This link is invalid or has expired',
    error: "We couldn't update your preferences",
    preview: "You're unsubscribed",
  }[status];

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-accent/5" />
      <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <img src={LOGO} alt="SettleSmart Canada" className="h-9 w-9 rounded-lg object-cover" />
          <span className="font-heading text-base font-extrabold tracking-tight">SettleSmart Canada</span>
        </div>

        <div className="rounded-2xl border border-border/60 bg-card p-6 text-center shadow-sm sm:p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            {status === 'working' && <Loader2 className="h-6 w-6 animate-spin text-primary" />}
            {status === 'unsubscribed' && <CheckCircle2 className="h-6 w-6 text-primary" />}
            {status === 'preview' && <MailX className="h-6 w-6 text-primary" />}
            {status === 'invalid' && <AlertTriangle className="h-6 w-6 text-accent" />}
            {status === 'error' && <AlertTriangle className="h-6 w-6 text-destructive" />}
          </div>

          {status === 'preview' && (
            <span className="mb-2 inline-block rounded-full border border-border/60 bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Preview
            </span>
          )}

          <h1 className="font-heading text-lg font-bold leading-tight">{heading}</h1>

          {status === 'working' && (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              One moment while we save your choice.
            </p>
          )}

          {(status === 'unsubscribed' || status === 'preview') && (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              We won&apos;t send you marketing emails like our newsletter anymore. You&apos;ll still get
              essential messages about your account, like receipts and password resets.
            </p>
          )}

          {status === 'invalid' && (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Use the unsubscribe link from the most recent email we sent you, or write to{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-primary hover:underline">
                {SUPPORT_EMAIL}
              </a>{' '}
              and we&apos;ll take care of it.
            </p>
          )}

          {status === 'error' && (
            <div className="mt-2 space-y-4">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Something went wrong on our side. Your preferences were not changed.
              </p>
              <Button onClick={retry} className="w-full gap-1.5 rounded-xl font-semibold">
                <RotateCcw className="h-4 w-4" /> Try again
              </Button>
            </div>
          )}
        </div>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          <Link to="/" className="font-semibold text-primary hover:underline">
            Back to SettleSmart
          </Link>
        </p>
      </div>
    </div>
  );
}