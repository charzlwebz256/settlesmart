export const SITE_URL = 'https://mysettlesmart.com';

export const DEFAULT_DESCRIPTION =
  'SettleSmart is a free settlement companion for newcomers to Canada: trusted services, jobs, housing, healthcare, benefits and AI guidance in one place.';

const readMeta = (selector) =>
  document.head.querySelector(selector)?.getAttribute('content') || '';

// The tags in index.html are the fallback for every page, so they are captured
// once before any route changes them, and restored when a page unmounts.
let defaults = null;

const captureDefaults = () => {
  if (defaults) return defaults;
  defaults = {
    title: document.title,
    description: readMeta('meta[name="description"]'),
    ogTitle: readMeta('meta[property="og:title"]'),
    ogDescription: readMeta('meta[property="og:description"]'),
    ogUrl: readMeta('meta[property="og:url"]'),
    twitterTitle: readMeta('meta[name="twitter:title"]'),
    twitterDescription: readMeta('meta[name="twitter:description"]'),
    canonical: document.head.querySelector('link[rel="canonical"]')?.getAttribute('href') || SITE_URL,
  };
  return defaults;
};

const setMeta = (key, content, attribute = 'name') => {
  let tag = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
};

const setCanonical = (href) => {
  let tag = document.head.querySelector('link[rel="canonical"]');
  if (!tag) {
    tag = document.createElement('link');
    tag.setAttribute('rel', 'canonical');
    document.head.appendChild(tag);
  }
  tag.setAttribute('href', href);
};

export const pageUrl = (path = '/') =>
  path === '/' ? SITE_URL : `${SITE_URL}${path}`;

export function applyPageSeo({ title, description, path = '/' }) {
  const base = captureDefaults();
  const pageTitle = title || base.title;
  const pageDescription = description || base.description || DEFAULT_DESCRIPTION;
  const url = pageUrl(path);

  document.title = pageTitle;
  setMeta('description', pageDescription);
  setMeta('og:title', pageTitle, 'property');
  setMeta('og:description', pageDescription, 'property');
  setMeta('og:url', url, 'property');
  setMeta('twitter:title', pageTitle);
  setMeta('twitter:description', pageDescription);
  setCanonical(url);
}

export function restoreSeo() {
  const base = captureDefaults();

  document.title = base.title;
  if (base.description) setMeta('description', base.description);
  if (base.ogTitle) setMeta('og:title', base.ogTitle, 'property');
  if (base.ogDescription) setMeta('og:description', base.ogDescription, 'property');
  if (base.ogUrl) setMeta('og:url', base.ogUrl, 'property');
  if (base.twitterTitle) setMeta('twitter:title', base.twitterTitle);
  if (base.twitterDescription) setMeta('twitter:description', base.twitterDescription);
  setCanonical(base.canonical);
}