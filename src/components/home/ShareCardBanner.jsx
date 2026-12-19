import React from 'react';

export const SHARE_CARD_URL =
  'https://media.base44.com/images/public/69f2dbb716d886c9c4ab31fc/8583b2ce127c58d55d520947fcbc44f0_settlesmart-share.png';

/** The 1200x630 share card, shown on the home page. */
export default function ShareCardBanner() {
  return (
    <section className="max-w-4xl mx-auto px-4 py-6">
      <div className="rounded-2xl overflow-hidden border border-border/60 bg-card">
        <img
          src={SHARE_CARD_URL}
          alt="SettleSmart Canada: your settlement companion in Canada"
          width={1200}
          height={630}
          loading="lazy"
          className="block w-full h-auto"
        />
      </div>
    </section>
  );
}