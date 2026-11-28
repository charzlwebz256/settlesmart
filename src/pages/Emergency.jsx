import { useState } from 'react';
import { Phone, MapPin, Scale, Heart, Home, ExternalLink, AlertTriangle, ChevronDown, Shield, Info } from 'lucide-react';
import { getOrgLogo } from '@/lib/orgLogos';
import { RegionalContacts, get211 } from '@/components/emergency/RegionalContacts';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLocation_ } from '@/lib/LocationContext';

const EMERGENCY = [
  { label: 'Police / Fire / Ambulance', number: '911', tel: '911', color: 'bg-red-500', note: 'For immediate life-threatening emergencies' },
  { label: 'Suicide Crisis Helpline', number: '9-8-8', tel: '988', color: 'bg-rose-600', note: 'Dial 9-8-8 for suicide crisis support, 24/7' },
  { label: '211, Social Services Helpline', number: '211', tel: '211', color: 'bg-blue-500', note: 'Shelter, food, crisis and mental health navigation, 24/7' },
  { label: 'Kids Help Phone', number: '1-800-668-6868', tel: '18006686868', color: 'bg-pink-500', note: 'For youth in crisis, 24/7' },
  { label: 'Crisis Text Line (Canada)', number: 'Text HOME to 686868', sms: '686868', smsBody: 'HOME', color: 'bg-purple-500', note: 'Free, confidential crisis support' },
];

// IRCC is not an emergency service, kept separate on purpose.
const GOVERNMENT = [
  {
    label: 'IRCC, Contact centre',
    url: 'https://www.canada.ca/en/immigration-refugees-citizenship/corporate/contact-ircc.html',
    note: 'General immigration enquiries: 1-888-242-2100 (in Canada). Not for emergencies.',
  },
  {
    label: 'IRCC, Check processing times',
    url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/application/check-processing-times.html',
    note: 'Official current processing times for applications',
  },
  {
    label: 'IRCC, Settlement services finder',
    url: 'https://ircc.canada.ca/english/newcomers/services/index.asp',
    note: 'Find a federally funded settlement agency near you',
  },
  {
    label: 'Service Canada',
    url: 'https://www.canada.ca/en/employment-social-development/corporate/contact.html',
    note: 'SIN, Employment Insurance and federal benefits',
  },
];

const SHELTERS = [
  { label: 'Shelter Finder Canada (Homeless Hub)', url: 'https://www.homelesshub.ca/solutions/emergency-response/emergency-shelters', note: 'National shelter directory' },
  { label: 'YWCA Canada, Women\'s Shelters', url: 'https://www.ywcacanada.ca/', note: 'Women and family emergency housing' },
  { label: 'Salvation Army, Emergency Shelter', url: 'https://www.salvationarmy.ca/what-we-do/emergency-disaster-services/', note: 'National emergency services' },
  { label: 'Refugee Housing (COSTI)', url: 'https://www.costi.org/programs/housing/', note: 'Refugee and newcomer housing support (Ontario)' },
];

const LEGAL_AID = [
  { label: 'Legal Aid Ontario', url: 'https://www.legalaid.on.ca/', note: 'Free legal help in Ontario' },
  { label: 'Legal Aid BC', url: 'https://lss.bc.ca/', note: 'Free legal services in British Columbia' },
  { label: 'Legal Aid Alberta', url: 'https://www.legalaid.ab.ca/', note: 'Free legal help in Alberta' },
  { label: 'RCMP Victim Services', url: 'https://www.rcmp-grc.gc.ca/en/victim-services', note: 'Victim support from federal police' },
  { label: 'Canadian Council for Refugees', url: 'https://ccrweb.ca/', note: 'Advocacy and legal rights for refugees' },
];

const MENTAL_HEALTH = [
  { label: 'Canadian Mental Health Association', url: 'https://cmha.ca/', note: 'Mental health resources and support across Canada' },
  { label: 'Newcomer & Refugee Mental Health (Canada.ca)', url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/settle-canada/health-care/mental-health.html', note: 'Free mental health resources for newcomers and refugees' },
  { label: 'CAMH, Centre for Addiction & Mental Health', url: 'https://www.camh.ca/', note: "Canada's largest mental health teaching hospital" },
  { label: 'CAMH, Access services', url: 'https://www.camh.ca/en/patients-and-families/access-camh', note: 'How to access CAMH programs and support' },
];

function LinkList({ items }) {
  return (
    <div className="space-y-2">
      {items.map(item => {
        const logo = getOrgLogo(item.label);
        return (
          <a
            key={item.url}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-3 p-3 rounded-xl bg-muted/50 hover:bg-muted transition-colors group"
          >
            {logo ? (
              <img src={logo} alt={item.label} className="w-6 h-6 rounded object-contain flex-shrink-0 mt-0.5" onError={e => { e.target.style.display='none'; }} />
            ) : (
              <ExternalLink className="w-4 h-4 text-primary/50 flex-shrink-0 mt-0.5 group-hover:text-primary" />
            )}
            <div>
              <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">{item.label}</p>
              <p className="text-xs text-muted-foreground">{item.note}</p>
            </div>
          </a>
        );
      })}
    </div>
  );
}

const PROVINCES = [
  'Alberta', 'British Columbia', 'Manitoba', 'New Brunswick',
  'Newfoundland and Labrador', 'Northwest Territories', 'Nova Scotia',
  'Nunavut', 'Ontario', 'Prince Edward Island', 'Quebec', 'Saskatchewan', 'Yukon',
];

export default function Emergency() {
  const [selectedProvince, setSelectedProvince] = useState('');
  const [showProvinceMenu, setShowProvinceMenu] = useState(false);
  const { province: detectedProvince } = useLocation_();

  const { data: profile } = useQuery({
    queryKey: ['myProfile'],
    queryFn: async () => {
      const user = await base44.auth.me();
      const results = await base44.entities.UserProfile.filter({ created_by_id: user.id });
      return results[0] || null;
    },
  });

  // Profile province first, then the province picked on this page.
  const activeProvince = selectedProvince || profile?.province || detectedProvince || '';
  const local211 = get211(activeProvince);

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-24 md:pb-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl md:text-3xl mb-1 flex items-center gap-2">
          <AlertTriangle className="w-6 h-6 text-red-500" />
          Emergency Support
        </h1>
        <p className="text-muted-foreground text-sm">Crisis hotlines, shelters, legal aid and immediate support for newcomers</p>
        <p className="text-[11px] text-muted-foreground/80 mt-1">
          Canadian services only · reviewed November 2026 · 911 needs no account and no sign-in
        </p>
      </div>

      {/* Emergency Numbers */}
      <div className="bg-red-500/5 border border-red-500/20 rounded-2xl p-5 mb-6">
        <h2 className="font-heading font-bold text-base mb-4 flex items-center gap-2 text-red-700">
          <Phone className="w-5 h-5" /> Emergency Hotlines
        </h2>
        <div className="space-y-3">
          {EMERGENCY.map(e => {
            const href = e.tel ? `tel:${e.tel}` : e.sms ? `sms:${e.sms}${e.smsBody ? `?body=${encodeURIComponent(e.smsBody)}` : ''}` : null;
            const Inner = (
              <>
                <div className={`${e.color} text-white px-3 py-1.5 rounded-lg text-sm font-bold font-mono flex-shrink-0 min-w-[80px] text-center`}>
                  {e.number}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold">{e.label}</p>
                  <p className="text-xs text-muted-foreground">{e.note}</p>
                </div>
                <Phone className="w-4 h-4 text-muted-foreground/50 flex-shrink-0" />
              </>
            );
            return href ? (
              <a key={e.label} href={href} className="flex items-center gap-3 p-3 rounded-xl bg-white/60 dark:bg-card border border-red-100 dark:border-border hover:border-red-300 hover:bg-red-50/50 dark:hover:bg-red-900/10 transition-colors active:scale-[0.98]">
                {Inner}
              </a>
            ) : (
              <div key={e.label} className="flex items-center gap-3 p-3 rounded-xl bg-white/60 dark:bg-card border border-red-100 dark:border-border">
                {Inner}
              </div>
            );
          })}
        </div>
        <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground mt-3 leading-snug">
          <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
          These lines are for crisis and emergencies. Immigration and IRCC enquiries are listed separately below, they are not emergency services.
        </p>
      </div>

      {/* Shelters */}
      <div className="bg-card rounded-2xl border border-border/50 p-5 mb-5">
        <h2 className="font-heading font-bold text-base mb-1 flex items-center gap-2">
          <Home className="w-5 h-5 text-emerald-600" /> Shelters & Emergency Housing
        </h2>
        <p className="text-xs text-muted-foreground mb-4">
          {activeProvince
            ? `Your provincial line is shown first for ${activeProvince}, followed by national directories that cover every province.`
            : 'Pick your province in Regional Resources below to get the provincial shelter line. The national directories cover all of Canada.'}
        </p>
        <LinkList items={[local211, ...SHELTERS]} />
        <p className="mt-3 text-[11px] text-muted-foreground leading-snug">
          Every listing on this page is a Canadian service. If a shelter is full, call 211: they will find the
          nearest bed that is open tonight.
        </p>
      </div>

      {/* Government contacts (not emergency) */}
      <div className="bg-card rounded-2xl border border-border/50 p-5 mb-5">
        <h2 className="font-heading font-bold text-base mb-1 flex items-center gap-2">
          <Shield className="w-5 h-5 text-teal-600" /> Government & Immigration Contacts
        </h2>
        <p className="text-xs text-muted-foreground mb-4">For questions about your application, documents or benefits, not for emergencies.</p>
        <LinkList items={GOVERNMENT} />
      </div>

      {/* Legal Aid */}
      <div className="bg-card rounded-2xl border border-border/50 p-5 mb-5">
        <h2 className="font-heading font-bold text-base mb-4 flex items-center gap-2">
          <Scale className="w-5 h-5 text-purple-600" /> Legal Aid & Victim Support
        </h2>
        <LinkList items={LEGAL_AID} />
      </div>

      {/* Mental Health */}
      <div className="bg-card rounded-2xl border border-border/50 p-5 mb-5">
        <h2 className="font-heading font-bold text-base mb-4 flex items-center gap-2">
          <Heart className="w-5 h-5 text-rose-600" /> Mental Health Support
        </h2>
        <LinkList items={MENTAL_HEALTH} />
      </div>

      {/* Regional Resources */}
      <div className="bg-card rounded-2xl border border-border/50 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading font-bold text-base flex items-center gap-2">
            <MapPin className="w-5 h-5 text-primary" /> Regional Resources
          </h2>
          {/* Province selector */}
          <div className="relative">
            <button
              onClick={() => setShowProvinceMenu(p => !p)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border/60 text-xs font-medium bg-muted/50 hover:bg-muted transition-colors"
            >
              {activeProvince || 'Select Province'}
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showProvinceMenu ? 'rotate-180' : ''}`} />
            </button>
            {showProvinceMenu && (
              <div className="absolute right-0 top-full mt-1 w-52 max-h-72 overflow-y-auto bg-card border border-border/60 rounded-xl shadow-lg z-20">
                {PROVINCES.map(p => (
                  <button
                    key={p}
                    onClick={() => { setSelectedProvince(p); setShowProvinceMenu(false); }}
                    className={`w-full text-left px-4 py-2 text-xs font-medium hover:bg-muted transition-colors ${activeProvince === p ? 'text-primary bg-primary/5' : 'text-foreground'}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {activeProvince ? (
          <RegionalContacts province={activeProvince} />
        ) : (
          <div className="text-center py-8">
            <MapPin className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Select your province to see local crisis lines and settlement services</p>
          </div>
        )}
      </div>
    </div>
  );
}