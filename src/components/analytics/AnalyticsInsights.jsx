import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Sparkles, Loader2, RefreshCw, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Nexa reads the numbers already on this page and explains them in plain
 * language: what stands out, what to watch, and what to do next.
 */
export default function AnalyticsInsights({ summary, rangeLabel }) {
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [at, setAt] = useState('');

  const explain = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await base44.functions.invoke('explainAnalytics', { summary });
      const answer = String(data?.explanation || '').trim();
      if (!answer) throw new Error('The explanation came back empty.');
      setText(answer);
      setAt(new Date().toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' }));
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'The explanation could not be generated.');
    } finally {
      setLoading(false);
    }
  };

  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);

  return (
    <section className="rounded-2xl border border-primary/25 bg-primary/[0.04] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-heading text-sm font-bold">Nexa explains these numbers</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Reads the dashboard for {rangeLabel} and says what stands out. She only uses the figures on this page.
            </p>
          </div>
        </div>
        <Button
          onClick={explain}
          disabled={loading || !summary}
          size="sm"
          className="gap-1.5 rounded-xl"
          variant={text ? 'outline' : 'default'}
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : text ? <RefreshCw className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
          {loading ? 'Reading the dashboard' : text ? 'Explain again' : 'Explain these numbers'}
        </Button>
      </div>

      {error && (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-2.5 text-[11px] text-destructive">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" /> {error}
        </p>
      )}

      {!text && !error && !loading && (
        <p className="mt-3 text-xs text-muted-foreground">
          Tap explain for a plain-language reading of your analytics: the patterns worth knowing, the one thing to
          watch, and a next step for this week.
        </p>
      )}

      {loading && !text && (
        <div className="mt-3 space-y-2">
          <div className="h-3 w-4/5 animate-pulse rounded bg-primary/15" />
          <div className="h-3 w-3/5 animate-pulse rounded bg-primary/15" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-primary/15" />
        </div>
      )}

      {text && (
        <div className="mt-3 space-y-1.5">
          {lines.map((line, index) => {
            const bullet = line.startsWith('- ');
            const body = bullet ? line.slice(2) : line;
            const marked = /^(Watch|Next):/i.test(body);
            const [label, ...rest] = marked ? body.split(':') : [];
            return (
              <p key={index} className={bullet ? 'flex gap-2 text-xs leading-relaxed text-foreground' : 'text-xs leading-relaxed text-foreground'}>
                {bullet && <span className="mt-1.5 h-1 w-1 flex-shrink-0 rounded-full bg-primary" />}
                <span>
                  {marked ? (
                    <>
                      <span className="font-bold text-primary">{label}:</span>
                      {rest.join(':')}
                    </>
                  ) : (
                    body
                  )}
                </span>
              </p>
            );
          })}
          {at && <p className="pt-1 text-[10px] text-muted-foreground">Explained at {at} from the figures above.</p>}
        </div>
      )}
    </section>
  );
}