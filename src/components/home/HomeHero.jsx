import { Link } from 'react-router-dom';
import {
  ArrowRight, ListChecks, MapPin, Sparkles, Users, CheckCircle2,
  AlertTriangle, Phone, MessageSquareText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import BannerWeather from './BannerWeather';

const STATUS_LABELS = {
  permanent_resident: 'Permanent resident',
  refugee: 'Refugee',
  international_student: 'International student',
  temporary_worker: 'Temporary worker',
  asylum_seeker: 'Asylum seeker',
  citizen: 'Citizen',
  other: 'Newcomer',
};

// The homepage hero answers three questions in order: who this is for, what it
// helps you do, and what to do next. Emergency numbers sit right here so nobody
// has to open a menu to find 911.
export default function HomeHero({ user, profile, city, province, hasProfile, onStartWizard }) {
  const activeCity = city || profile?.city;
  const activeProvince = province || profile?.province;
  const place = [activeCity, activeProvince].filter(Boolean).join(', ');
  const name = (user?.full_name || '').trim().split(' ')[0];
  const status = STATUS_LABELS[profile?.immigration_status];

  return (
    <section className="relative overflow-hidden border-b border-border/50">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/8 via-background to-accent/5" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4" />

      <div className="relative max-w-7xl mx-auto px-4 pt-8 pb-10 md:pt-12 md:pb-14">
        {(name || place || status) && (
          <div className="flex flex-wrap items-center gap-2 mb-4 text-xs font-medium">
            {name && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-card/80 border border-border/60">
                <Users className="w-3.5 h-3.5 text-primary" /> {name}
              </span>
            )}
            {place && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-card/80 border border-border/60">
                <MapPin className="w-3.5 h-3.5 text-primary" /> {place}
              </span>
            )}
            {status && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-card/80 border border-border/60">
                {status}
              </span>
            )}
            {activeCity && <BannerWeather city={activeCity} province={activeProvince} />}
          </div>
        )}

        <div className="grid grid-cols-1 items-center gap-2 md:grid-cols-2 md:gap-12">
          <div className="relative">
            {/* On phones the illustration sits behind the headline instead of below it */}
            <img
              src="https://liveassets.ca/wp-content/uploads/2022/01/section-planningforcanada-1.png"
              alt=""
              aria-hidden="true"
              loading="eager"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-25 md:hidden"
            />
            <div className="relative">
              <h1 className="text-center font-heading font-extrabold text-3xl md:text-left md:text-5xl text-foreground leading-[1.1]">
                Settle smarter, Live better
              </h1>
              <p className="text-center font-heading font-extrabold text-xl md:text-left md:text-3xl text-primary leading-tight mt-1">
                &amp; Thrive in Canada
              </p>
              <p className="text-muted-foreground text-base md:text-lg leading-relaxed mt-4 max-w-2xl">
                Free, verified settlement help for newcomers settling in Canada: your first steps, local
                services by province and city, jobs, housing, health care and benefits. Browsing needs no
                account.
              </p>
            </div>
          </div>
          <img
            src="https://liveassets.ca/wp-content/uploads/2022/01/section-planningforcanada-1.png"
            alt="A newcomer family planning their first months in Canada"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="hidden max-h-[480px] w-auto max-w-full object-contain md:ml-auto md:mr-0 md:block"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 mt-8">
          <div className="rounded-2xl bg-card border border-border/60 p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <Users className="w-4 h-4" />
              </span>
              <h2 className="font-heading font-bold text-sm">Who this is for</h2>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Anyone building a life in Canada: permanent residents, refugees and asylum seekers,
              international students, temporary workers and families.
            </p>
          </div>

          <div className="rounded-2xl bg-card border border-border/60 p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </span>
              <h2 className="font-heading font-bold text-sm">What it helps you do</h2>
            </div>
            <ul className="text-xs text-muted-foreground leading-relaxed space-y-1">
              <li>Get a SIN, health card and bank account</li>
              <li>Find verified services in your province and city</li>
              <li>Look for work, housing and free language classes</li>
            </ul>
          </div>

          <div className="rounded-2xl bg-card border border-primary/30 p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
                <ArrowRight className="w-4 h-4" />
              </span>
              <h2 className="font-heading font-bold text-sm">What to do next</h2>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed mb-3">
              Start with a checklist built around your province, status and arrival date.
            </p>
            <Button
              onClick={onStartWizard}
              size="sm"
              className="w-full rounded-xl gap-1.5 h-9 bg-primary hover:bg-primary/90 font-semibold"
            >
              <ListChecks className="w-4 h-4" />
              {hasProfile ? 'Update my checklist' : 'Build my checklist'}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mt-5">
          {hasProfile && (
            <Link to="/checklist">
              <Button size="lg" className="rounded-xl gap-2 h-11 px-5 font-semibold">
                <ListChecks className="w-4 h-4" /> Continue my checklist
              </Button>
            </Link>
          )}
          <Link to="/near-me">
            <Button size="lg" variant="outline" className="rounded-xl gap-2 h-11 px-5 font-semibold">
              <MapPin className="w-4 h-4" /> Services near me
            </Button>
          </Link>
          <Link to="/assistant">
            <Button size="lg" variant="outline" className="rounded-xl gap-2 h-11 px-5 font-semibold">
              <MessageSquareText className="w-4 h-4" /> Ask Nexa
            </Button>
          </Link>
        </div>

        {/* Emergency access, straight from the homepage */}
        <div className="mt-7 rounded-2xl border border-red-500/25 bg-red-500/5 p-4">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <span className="text-sm font-bold text-red-700 dark:text-red-300">In an emergency</span>
            <span className="text-xs text-muted-foreground">No account, no menu, no waiting.</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="tel:911"
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 transition-colors"
            >
              <Phone className="w-4 h-4" /> Call 911
            </a>
            <a
              href="tel:988"
              className="inline-flex items-center gap-2 rounded-xl bg-card border border-red-500/30 px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-red-50/60 dark:hover:bg-red-900/10 transition-colors"
            >
              <Phone className="w-4 h-4 text-red-600" /> 9-8-8 suicide crisis
            </a>
            <a
              href="tel:211"
              className="inline-flex items-center gap-2 rounded-xl bg-card border border-border/60 px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted transition-colors"
            >
              <Phone className="w-4 h-4 text-primary" /> 211 shelters &amp; food
            </a>
            <Link
              to="/emergency"
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-700 dark:text-red-300 hover:underline"
            >
              All crisis lines <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <p className="mt-4 text-[11px] text-muted-foreground inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-primary" />
          Nexa gives general settlement guidance, not legal, immigration or medical advice.
        </p>
      </div>
    </section>
  );
}