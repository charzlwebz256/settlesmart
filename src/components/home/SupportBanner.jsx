import { Link } from 'react-router-dom';
import { HeartHandshake } from 'lucide-react';

const BANNER_URL = 'https://base44.app/api/apps/69f2dbb716d886c9c4ab31fc/files/mp/public/69f2dbb716d886c9c4ab31fc/2ee6c563c1c222fdedb38dcdef870ea9_settlesmart-support-banner.jpg';

export default function SupportBanner() {
  return (
    <section className="mx-auto max-w-5xl px-4 py-6">
      <Link
        to="/support-us"
        className="block overflow-hidden rounded-2xl border border-border/50 bg-card transition-transform active:scale-[0.99]"
        aria-label="Support our mission"
      >
        <img
          src={BANNER_URL}
          alt="SettleSmart: help build SettleSmart and support our mission on GoFundMe"
          className="w-full object-cover"
          loading="lazy"
        />
        <div className="flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-primary">
          <HeartHandshake className="h-4 w-4" />
          Help build SettleSmart
        </div>
      </Link>
    </section>
  );
}