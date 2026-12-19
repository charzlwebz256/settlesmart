import { Link } from 'react-router-dom';
import {
  ArrowRight, ListChecks, MapPin, Sparkles, Users, CheckCircle2,
  AlertTriangle, Phone, MessageSquareText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import BannerWeather from './BannerWeather';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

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
  const { t } = useLanguage();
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

        <div className="grid grid-cols-[1.4fr_1fr] items-center gap-3 sm:gap-5 md:grid-cols-2 md:gap-12">
          <div className="min-w-0">
            <h1 className="font-heading font-extrabold text-[1.35rem] leading-[1.15] text-foreground sm:text-3xl sm:leading-[1.15] md:text-5xl md:leading-[1.1]">
              {t('home.title')}
            </h1>
            <p className="mt-1 font-heading font-extrabold text-base leading-snug text-primary-strong sm:text-xl md:mt-2 md:text-3xl">
              {t('home.subtitle')}
            </p>
            <p className="mt-2 max-w-[52ch] break-words text-[13px] font-medium leading-relaxed text-foreground/80 sm:mt-3 sm:text-base md:mt-4 md:text-lg">
              {t('home.body')}
            </p>
          </div>
          <img
            src="https://liveassets.ca/wp-content/uploads/2022/01/section-planningforcanada-1.png"
            alt="A newcomer family planning their first months in Canada"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="max-h-[160px] w-full object-contain sm:max-h-[340px] md:ml-auto md:mr-0 md:max-h-[480px]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 mt-8">
          <div className="rounded-2xl bg-card border border-border/60 p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <Users className="w-4 h-4" />
              </span>
              <h2 className="font-heading font-bold text-sm">{t('home.who')}</h2>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground break-words">{t('home.whoBody')}</p>
          </div>

          <div className="rounded-2xl bg-card border border-border/60 p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </span>
              <h2 className="font-heading font-bold text-sm">{t('home.what')}</h2>
            </div>
            <ul className="space-y-1 text-xs leading-relaxed text-muted-foreground break-words">
              <li>{t('home.what1')}</li>
              <li>{t('home.what2')}</li>
              <li>{t('home.what3')}</li>
            </ul>
          </div>

          <div className="rounded-2xl bg-card border border-primary/30 p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
                <ArrowRight className="w-4 h-4" />
              </span>
              <h2 className="font-heading font-bold text-sm">{t('home.next')}</h2>
            </div>
            <p className="mb-3 text-xs leading-relaxed text-muted-foreground break-words">{t('home.nextBody')}</p>
            <Button
              onClick={onStartWizard}
              size="sm"
              className="w-full rounded-xl gap-1.5 h-9 bg-primary hover:bg-primary/90 font-semibold"
            >
              <ListChecks className="w-4 h-4" />
              {hasProfile ? t('home.updateChecklist') : t('home.buildChecklist')}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mt-5">
          {hasProfile && (
            <Link to="/checklist">
              <Button size="lg" className="rounded-xl gap-2 h-11 px-5 font-semibold">
                <ListChecks className="w-4 h-4" /> {t('home.continueChecklist')}
              </Button>
            </Link>
          )}
          <Link to="/near-me">
            <Button size="lg" variant="outline" className="rounded-xl gap-2 h-11 px-5 font-semibold">
              <MapPin className="w-4 h-4" /> {t('home.nearMe')}
            </Button>
          </Link>
          <Link to="/assistant">
            <Button size="lg" variant="outline" className="rounded-xl gap-2 h-11 px-5 font-semibold">
              <MessageSquareText className="w-4 h-4" /> {t('home.askNexa')}
            </Button>
          </Link>
        </div>

        {/* Emergency access, straight from the homepage */}
        <div className="mt-7 rounded-2xl border border-red-500/25 bg-red-500/5 p-4">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <span className="text-sm font-bold text-red-700 dark:text-red-300">{t('home.emergencyTitle')}</span>
            <span className="text-xs text-muted-foreground">{t('home.emergencyBody')}</span>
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
          <Sparkles className="w-3.5 h-3.5 flex-shrink-0 text-primary" />
          <span className="min-w-0 break-words">{t('home.disclaimer')}</span>
        </p>
      </div>
    </section>
  );
}