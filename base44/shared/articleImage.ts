// Reads the lead image a news article publishes about itself, so each story
// carries the picture from its own original source.

const MAX_HTML = 400000;
const TIMEOUT_MS = 5000;

// Only ordinary public web pages are fetched: no localhost, no private ranges.
function isPublicHttpUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local')) return false;
  if (/^(0\.|10\.|127\.|169\.254\.|192\.168\.)/.test(host)) return false;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
  if (host === '::1' || host.startsWith('[')) return false;
  return true;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&#38;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'");
}

function metaContent(html: string, keys: string[]): string {
  for (const key of keys) {
    const pattern = new RegExp(
      `<meta[^>]+(?:property|name|itemprop)\\s*=\\s*["']${key}["'][^>]*>`,
      'i'
    );
    const tag = html.match(pattern)?.[0];
    if (!tag) continue;
    const content = tag.match(/content\s*=\s*["']([^"']+)["']/i)?.[1];
    if (content) return content;
  }
  return '';
}

export async function fetchArticleImage(articleUrl: string): Promise<string> {
  if (!isPublicHttpUrl(articleUrl)) return '';
  try {
    const res = await fetch(articleUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
        accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok) return '';
    if (!(res.headers.get('content-type') || '').includes('text/html')) return '';
    const html = (await res.text()).slice(0, MAX_HTML);
    const raw = metaContent(html, ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']);
    if (!raw) return '';
    const absolute = new URL(decodeEntities(raw), articleUrl).toString();
    return isPublicHttpUrl(absolute) ? absolute : '';
  } catch {
    return '';
  }
}