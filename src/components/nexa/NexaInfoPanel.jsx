import { useMemo, useState } from 'react';
import { Check, Copy, MapPin, Phone, Globe, Clock, Mail, Building2 } from 'lucide-react';

const ICONS = {
  Organization: Building2,
  Address: MapPin,
  Phone: Phone,
  Email: Mail,
  Website: Globe,
  Hours: Clock,
};

function unique(list, limit = 3) {
  return [...new Set(list.map((item) => item.trim()).filter(Boolean))].slice(0, limit);
}

// Pulls the concrete facts out of Nexa's latest answer: the office, where it is,
// how to reach it and when it is open. Nothing is added that she did not say.
export function extractDetails(text) {
  const body = String(text || '');
  if (!body) return [];

  const phones = body.match(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4}/g) || [];
  const emails = body.match(/[\w.+-]+@[\w-]+\.[\w.]{2,}/g) || [];
  const urls = body.match(/https?:\/\/[^\s)\].,]+/g) || [];
  const postal = body.match(/\b[ABCEGHJKLMNPRSTVXY]\d[ABCEGHJKLMNPRSTVWXYZ][ -]?\d[ABCEGHJKLMNPRSTVWXYZ]\d\b/gi) || [];
  const street = body.match(
    /\b\d{1,6}\s+[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,5}\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Way|Crescent|Cres|Trail|Lane|Ln|Place|Pl|Court|Ct)\b[^.\n]{0,40}/i
  );
  const hours =
    body.match(
      /(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\.?\s*(?:to|-|–|,)?\s*){1,3}[^.\n]{0,50}\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)[^.\n]{0,30}/gi
    ) || [];
  const org = body.match(/\*\*([^*\n]{3,60})\*\*/)?.[1];

  const rows = [];
  if (org) rows.push({ label: 'Organization', value: org });
  if (street) {
    const withPostal = postal.length && !street.includes(postal[0]) ? `${street.trim()}, ${postal[0].toUpperCase()}` : street.trim();
    rows.push({ label: 'Address', value: withPostal.replace(/[,.]$/, '') });
  } else if (postal.length) {
    rows.push({ label: 'Postal code', value: postal[0].toUpperCase() });
  }
  if (phones.length) rows.push({ label: 'Phone', value: unique(phones, 2).join(' · ') });
  if (emails.length) rows.push({ label: 'Email', value: unique(emails, 2).join(' · ') });
  if (urls.length) rows.push({ label: 'Website', value: unique(urls, 2).join(' · ') });
  if (hours.length) rows.push({ label: 'Hours', value: unique(hours, 2).join(' · ') });

  return rows;
}

export default function NexaInfoPanel({ text }) {
  const [copied, setCopied] = useState('');
  const rows = useMemo(() => extractDetails(text), [text]);

  if (rows.length === 0) return null;

  const all = rows.map((row) => `${row.label}: ${row.value}`).join('\n');

  const copy = async (value, key) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(''), 1600);
    } catch {
      setCopied('');
    }
  };

  return (
    <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-primary">
          <MapPin className="h-3 w-3" /> Details Nexa shared
        </p>
        <button
          type="button"
          onClick={() => copy(all, 'all')}
          className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-card px-2 py-1 text-[10px] font-semibold text-primary transition-colors hover:bg-primary/10"
        >
          {copied === 'all' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied === 'all' ? 'Copied' : 'Copy all'}
        </button>
      </div>

      <div className="space-y-1.5">
        {rows.map((row) => {
          const Icon = ICONS[row.label] || MapPin;
          return (
            <div key={row.label} className="flex items-start gap-2 rounded-xl bg-card px-2.5 py-2">
              <Icon className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{row.label}</p>
                <p className="break-words text-[11px] leading-snug text-foreground">{row.value}</p>
              </div>
              <button
                type="button"
                aria-label={`Copy ${row.label}`}
                onClick={() => copy(row.value, row.label)}
                className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
              >
                {copied === row.label ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}