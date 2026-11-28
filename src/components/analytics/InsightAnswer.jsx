import React from 'react';

/** Renders Nexa's answer: bullets, Watch/Next lines and plain sentences. */
export default function InsightAnswer({ text }) {
  const lines = String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="space-y-1.5">
      {lines.map((line, index) => {
        const bullet = line.startsWith('- ');
        const body = bullet ? line.slice(2) : line;
        const marked = /^(Watch|Next):/i.test(body);
        const [label, ...rest] = marked ? body.split(':') : [];
        return (
          <p
            key={index}
            className={bullet ? 'flex gap-2 text-xs leading-relaxed text-foreground' : 'text-xs leading-relaxed text-foreground'}
          >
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
    </div>
  );
}