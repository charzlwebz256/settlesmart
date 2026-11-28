import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { AlertTriangle, Loader2, RefreshCw, Send, Sparkles, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  MobileSelect as Select,
  MobileSelectContent as SelectContent,
  MobileSelectItem as SelectItem,
  MobileSelectTrigger as SelectTrigger,
  MobileSelectValue as SelectValue,
} from '@/components/ui/mobile-select';
import { PROVINCES, PROVINCE_CITIES, citiesFor } from '@/data/canadaLocations';
import InsightAnswer from '@/components/analytics/InsightAnswer';

const ALL_CITIES = [...new Set(Object.values(PROVINCE_CITIES).flat())].sort((a, b) => a.localeCompare(b));

const FOCUS = [
  { id: 'overview', label: 'The whole picture', prompt: '' },
  { id: 'growth', label: 'Growth and retention', prompt: 'growth, new registrations and retention' },
  { id: 'engagement', label: 'Engagement', prompt: 'page visits and active users' },
  { id: 'settlement', label: 'Settlement progress', prompt: 'checklist steps and completion rates' },
  { id: 'directory', label: 'Directory quality', prompt: 'directory records, verification and correction reports' },
  { id: 'jobs', label: 'Job tracker', prompt: 'job applications and outcomes' },
];

export default function AnalyticsInsightsDialog({ open, onOpenChange, summary, rangeLabel, province, city, onProvince, onCity }) {
  const [focus, setFocus] = useState('overview');
  const [explanation, setExplanation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [thread, setThread] = useState([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState('');

  const focusPrompt = FOCUS.find((item) => item.id === focus)?.prompt || '';
  const cityOptions = province ? citiesFor(province) : ALL_CITIES;
  const place = [city, province].filter(Boolean).join(', ') || 'all of Canada';

  // A new place, focus or refresh rewrites the reading and clears the thread,
  // so every answer on screen belongs to the numbers on screen.
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setLoading(true);
    setError('');
    setExplanation('');
    setThread([]);
    setAskError('');
    base44.functions
      .invoke('explainAnalytics', { summary, focus: focusPrompt })
      .then(({ data }) => {
        if (!alive) return;
        const answer = String(data?.answer || '').trim();
        if (!answer) throw new Error('The explanation came back empty.');
        setExplanation(answer);
      })
      .catch((err) => {
        if (alive) setError(err?.response?.data?.error || err?.message || 'The explanation could not be generated.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open, focus, province, city, rangeLabel, reloadKey]);

  const ask = async (event) => {
    event.preventDefault();
    const text = question.trim();
    if (!text || asking) return;
    setAsking(true);
    setAskError('');
    try {
      const { data } = await base44.functions.invoke('explainAnalytics', {
        summary,
        focus: focusPrompt,
        question: text,
        history: thread.slice(-4),
      });
      const answer = String(data?.answer || '').trim();
      if (!answer) throw new Error('Nexa did not answer that one. Try asking again.');
      setThread((items) => [...items, { question: text, answer }]);
      setQuestion('');
    } catch (err) {
      setAskError(err?.response?.data?.error || err?.message || 'That question could not be answered.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading text-base">
            <Sparkles className="h-4 w-4 text-primary" /> Nexa explains your analytics
          </DialogTitle>
          <DialogDescription className="text-xs">
            {rangeLabel}, showing {place}. She reads only the numbers on this page, and answers your own follow-up
            questions.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={province || 'all'} onValueChange={(value) => onProvince(value === 'all' ? '' : value)}>
            <SelectTrigger className="h-9 w-full rounded-xl text-xs sm:w-48">
              <SelectValue placeholder="All provinces" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All provinces and territories</SelectItem>
              {PROVINCES.map((name) => (
                <SelectItem key={name} value={name}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={city || 'all'} onValueChange={(value) => onCity(value === 'all' ? '' : value)}>
            <SelectTrigger className="h-9 w-full rounded-xl text-xs sm:w-44">
              <SelectValue placeholder="All cities" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All cities</SelectItem>
              {cityOptions.map((name) => (
                <SelectItem key={name} value={name}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={focus} onValueChange={setFocus}>
            <SelectTrigger className="h-9 w-full rounded-xl text-xs sm:w-48">
              <SelectValue placeholder="Whole picture" />
            </SelectTrigger>
            <SelectContent>
              {FOCUS.map((item) => (
                <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            variant="ghost"
            size="icon"
            className="ml-auto h-9 w-9 rounded-xl"
            title="Explain again"
            onClick={() => setReloadKey((key) => key + 1)}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        <div className="max-h-[52vh] space-y-3 overflow-y-auto pr-1">
          {loading && (
            <div className="space-y-2">
              <div className="h-3 w-4/5 animate-pulse rounded bg-primary/15" />
              <div className="h-3 w-3/5 animate-pulse rounded bg-primary/15" />
              <div className="h-3 w-2/3 animate-pulse rounded bg-primary/15" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-primary/15" />
            </div>
          )}

          {error && (
            <p className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-2.5 text-[11px] text-destructive">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" /> {error}
            </p>
          )}

          {explanation && !loading && (
            <div className="rounded-xl border border-border/50 bg-muted/30 p-3">
              <InsightAnswer text={explanation} />
            </div>
          )}

          {thread.map((item, index) => (
            <div key={index} className="space-y-2">
              <p className="flex items-start gap-2 rounded-xl bg-primary/10 p-2.5 text-xs font-semibold text-foreground">
                <User className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-primary" /> {item.question}
              </p>
              <div className="rounded-xl border border-border/50 p-3">
                <InsightAnswer text={item.answer} />
              </div>
            </div>
          ))}

          {asking && (
            <p className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" /> Nexa is checking the numbers
            </p>
          )}

          {askError && (
            <p className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-2.5 text-[11px] text-destructive">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" /> {askError}
            </p>
          )}
        </div>

        <form onSubmit={ask} className="flex items-center gap-2 border-t border-border/50 pt-3">
          <Input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask about these numbers, e.g. which province is growing fastest?"
            className="h-9 rounded-xl text-xs"
            maxLength={400}
          />
          <Button type="submit" size="sm" className="gap-1.5 rounded-xl" disabled={asking || !question.trim()}>
            {asking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Ask
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}