// Brand colours for the publishers the news feed draws from.
export const SOURCE_STYLES = {
  BBC: 'bg-[#BB1919] text-white',
  'BBC News': 'bg-[#BB1919] text-white',
  CNN: 'bg-[#CC0000] text-white',
  'Al Jazeera': 'bg-[#009B4D] text-white',
  Reuters: 'bg-[#FF7300] text-white',
  CBC: 'bg-[#D02B2B] text-white',
  'CBC News': 'bg-[#D02B2B] text-white',
  CTV: 'bg-[#1A56DB] text-white',
  'CTV News': 'bg-[#1A56DB] text-white',
  'AP News': 'bg-[#121212] text-white',
  AP: 'bg-[#121212] text-white',
  'The Guardian': 'bg-[#052962] text-white',
  'Globe and Mail': 'bg-[#1A1A2E] text-white',
  IRCC: 'bg-[#D4000F] text-white',
  'CIC News': 'bg-[#7C3AED] text-white',
  'National Post': 'bg-[#0A2E52] text-white',
  'Toronto Star': 'bg-[#D22B2B] text-white',
  'Global News': 'bg-[#3B3B8C] text-white',
  'BNN Bloomberg': 'bg-[#F26E22] text-white',
  Bloomberg: 'bg-[#F26E22] text-white',
};

export function getSourceStyle(source) {
  if (!source) return 'bg-muted text-muted-foreground';
  if (SOURCE_STYLES[source]) return SOURCE_STYLES[source];
  const key = Object.keys(SOURCE_STYLES).find((k) => source.toLowerCase().includes(k.toLowerCase()));
  return key ? SOURCE_STYLES[key] : 'bg-slate-700 text-white';
}

export function isSafeUrl(url) {
  if (!url) return false;
  return /^https?:\/\//i.test(url) || url.startsWith('/');
}

export function isRecent(timeAgo) {
  if (!timeAgo) return false;
  const t = timeAgo.toLowerCase();
  return t.includes('min') || t.includes('hr') || t.includes('hour') || t.includes('just now');
}

// The original publication date, written out; the relative age is kept
// alongside it as a second line rather than instead of the date.
export function formatPublishedDate(article) {
  const raw = article?.published_date;
  if (raw) {
    const date = new Date(raw);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
    }
  }
  return article?.time_ago || null;
}

// Topic imagery, used when an article has no verified picture of its own.
const TOPIC_IMAGES = {
  breaking: 'https://media.base44.com/images/public/69f2dbb716d886c9c4ab31fc/83a1828fc4146c6798f6c9752ddcfbcb_generated_image.png',
  world: 'https://media.base44.com/images/public/69f2dbb716d886c9c4ab31fc/83a1828fc4146c6798f6c9752ddcfbcb_generated_image.png',
  immigration: 'https://media.base44.com/images/public/69f2dbb716d886c9c4ab31fc/d8c20af43d3370c8ee9a20b010375354_generated_image.png',
  jobs: 'https://media.base44.com/images/public/69f2dbb716d886c9c4ab31fc/ea4aae0c5ccdbbc4e93b347e37444d17_generated_image.png',
  housing: 'https://media.base44.com/images/public/69f2dbb716d886c9c4ab31fc/0bc6fd1cdd28f73501456686f90c5d7c_generated_image.png',
  health: 'https://media.base44.com/images/public/69f2dbb716d886c9c4ab31fc/c79c1140186169ebfd50c296a8e2440a_generated_image.png',
};

export function topicImage(category) {
  return TOPIC_IMAGES[category] || TOPIC_IMAGES.breaking;
}

// The story's own topic first, then the topic being read.
export function fallbackImage(article, category) {
  return TOPIC_IMAGES[article?.category] || TOPIC_IMAGES[category] || TOPIC_IMAGES.breaking;
}

export function imageForArticle(article, category) {
  return isSafeUrl(article?.image_url) ? article.image_url : fallbackImage(article, category);
}

// Recognised publishers and the domains their stories live on.
const PUBLISHER_DOMAINS = {
  bbc: ['bbc.com', 'bbc.co.uk'],
  'bbc news': ['bbc.com', 'bbc.co.uk'],
  cnn: ['cnn.com'],
  'al jazeera': ['aljazeera.com'],
  reuters: ['reuters.com'],
  cbc: ['cbc.ca'],
  'cbc news': ['cbc.ca'],
  ctv: ['ctvnews.ca'],
  'ctv news': ['ctvnews.ca'],
  'ap news': ['apnews.com'],
  ap: ['apnews.com'],
  'the guardian': ['theguardian.com'],
  'globe and mail': ['theglobeandmail.com'],
  ircc: ['canada.ca', 'cic.gc.ca'],
  'cic news': ['cicnews.com'],
  'national post': ['nationalpost.com'],
  'toronto star': ['thestar.com'],
  'global news': ['globalnews.ca'],
  'bnn bloomberg': ['bnnbloomberg.ca'],
  bloomberg: ['bloomberg.com'],
  'statistics canada': ['statcan.gc.ca'],
  'health canada': ['canada.ca'],
  'financial post': ['financialpost.com'],
  who: ['who.int'],
};

// Verified means a recognised publisher AND a link on that publisher's domain.
export function isVerifiedSource(article) {
  if (!isSafeUrl(article?.url)) return false;
  const source = (article?.source || '').toLowerCase().trim();
  if (!source) return false;
  const match = PUBLISHER_DOMAINS[source] ||
    Object.entries(PUBLISHER_DOMAINS).find(([name]) => source.includes(name))?.[1];
  if (!match) return false;
  let host = '';
  try {
    host = new URL(article.url).hostname.toLowerCase();
  } catch {
    return false;
  }
  return match.some((domain) => host === domain || host.endsWith(`.${domain}`));
}