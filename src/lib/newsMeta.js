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

export function imageForArticle(article, category) {
  return isSafeUrl(article?.image_url) ? article.image_url : topicImage(article?.category || category);
}