import { createClientFromRequest } from 'npm:@base44/sdk@0.8.63';

// Nexa's spoken replies and the transit map's spoken directions are generated
// here, on the server: the platform blocks speech generation from the browser.
const VOICES = ['river', 'honey', 'sunny', 'storm', 'spark'];
const LANGUAGES = [
  'ar', 'bg', 'cs', 'da', 'de', 'el', 'en', 'es', 'fi', 'fil', 'fr', 'hi', 'hr',
  'id', 'it', 'ja', 'ko', 'ms', 'nl', 'pl', 'pt', 'ro', 'ru', 'sk', 'sv', 'ta',
  'tr', 'uk', 'zh',
];
// A spoken reply is a sentence or two; anything longer is cut, so one request
// can never run up a large bill.
const MAX_CHARS = 1000;
const GUEST_MAX_CHARS = 400;

// Cuts at the end of a sentence rather than mid-word.
function clip(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  return end > 40 ? cut.slice(0, end + 1) : cut;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));

    const text = String(body?.text || '').trim().slice(0, MAX_CHARS);
    if (!text) return Response.json({ error: 'text is required' }, { status: 400 });

    // Signed-in people hear the whole reply; a visitor who never signed in gets
    // a shorter one, which keeps the free pages working without an open bill.
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    const spoken = user ? text : clip(text, GUEST_MAX_CHARS);

    const voice = VOICES.includes(body?.voice) ? body.voice : 'honey';
    const language = LANGUAGES.includes(body?.language_code) ? body.language_code : undefined;

    const result = await base44.asServiceRole.integrations.Core.GenerateSpeech({
      text: spoken,
      voice,
      ...(language ? { language_code: language } : {}),
    });
    if (!result?.url) return Response.json({ error: 'No audio was returned' }, { status: 502 });

    return Response.json({ url: result.url });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}