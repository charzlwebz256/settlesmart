import React from 'react';

export const SHARE_CARD_URL =
  'https://media.base44.com/images/public/69f2dbb716d886c9c4ab31fc/f6cd2fc0dd765baf29c60be6ba3b2541_generated_image.png?v=20261228';

/** The 1200x630 share card, shown on the home page. */
export default function ShareCardBanner() {
  return (
    <section className="max-w-4xl mx-auto px-4 py-6">
      <div className="rounded-2xl overflow-hidden border border-border/60 bg-card">
        <img
          src={SHARE_CARD_URL}
          alt="SettleSmart Canada: your settlement companion in Canada"
          width={1376}
          height={768}
          loading="lazy"
          className="block w-full h-auto"
        />
      </div>
    </section>
  );
}