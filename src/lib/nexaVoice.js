import { base44 } from '@/api/base44Client';
import { speechCodeFor } from '@/lib/i18n/languages';

// One warm, natural speaking voice for everything Nexa says out loud.
const VOICE = 'honey';
const LANGUAGE_KEY = 'settlesmart.language';

// The voice speaks the language the app is set to, not an English accent.
function voiceLanguage() {
  try {
    return speechCodeFor(localStorage.getItem(LANGUAGE_KEY) || 'en');
  } catch (_e) {
    return 'en';
  }
}

const cache = new Map();
let currentAudio = null;
let playToken = 0;

export const plainSpeech = (text) =>
  String(text || '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#*_`>]/g, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);

export function stopNexaVoice() {
  playToken += 1;
  try {
    currentAudio?.pause();
  } catch (_e) {
    // Nothing playing.
  }
  currentAudio = null;
  try {
    window.speechSynthesis?.cancel();
  } catch (_e) {
    // No browser speech to stop.
  }
}

// Holds the current sentence where it is, so it can be picked up again.
export function pauseNexaVoice() {
  try {
    currentAudio?.pause();
  } catch (_e) {
    // Nothing playing.
  }
  try {
    window.speechSynthesis?.pause();
  } catch (_e) {
    // No browser speech to pause.
  }
}

export function resumeNexaVoice() {
  try {
    currentAudio?.play();
  } catch (_e) {
    // Nothing to resume.
  }
  try {
    window.speechSynthesis?.resume();
  } catch (_e) {
    // No browser speech to resume.
  }
}

// The most natural English voice the device offers, so the backup still sounds
// like a person rather than a machine.
const NATURAL_VOICE = /natural|neural|google|aria|jenny|sonia|samantha|karen|moira/i;
const FEMALE_VOICE = /female|woman|aria|jenny|sonia|samantha|karen|moira|zira|victoria|susan|libby|emma|olivia/i;

function pickNaturalVoice(voices) {
  const english = (voices || []).filter((v) => /^en/i.test(v.lang));
  if (!english.length) return null;
  const natural = english.filter((v) => NATURAL_VOICE.test(v.name));
  const pool = natural.length
    ? natural
    : [
        ...english.filter((v) => /^en[-_]CA/i.test(v.lang)),
        ...english.filter((v) => /^en[-_]US/i.test(v.lang)),
      ];
  const usable = pool.length ? pool : english;
  return usable.find((v) => FEMALE_VOICE.test(v.name)) || usable[0];
}

function browserFallback(plain, handlers) {
  const synth = window.speechSynthesis;
  if (!synth) {
    handlers.onEnd?.();
    return;
  }
  let started = false;
  const speak = () => {
    if (started) return;
    started = true;
    const voice = pickNaturalVoice(synth.getVoices());
    const utterance = new SpeechSynthesisUtterance(plain);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || 'en-CA';
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.onend = () => handlers.onEnd?.();
    utterance.onerror = () => handlers.onEnd?.();
    synth.speak(utterance);
  };
  // Some browsers hand over their voice list a moment after the first call.
  if ((synth.getVoices() || []).length === 0) {
    const timer = setTimeout(speak, 400);
    synth.addEventListener?.(
      'voiceschanged',
      () => {
        clearTimeout(timer);
        speak();
      },
      { once: true }
    );
  } else {
    speak();
  }
}

// A refused play() is usually the browser's autoplay guard, so try once more
// after a short pause instead of going quiet.
async function playAudio(audio) {
  try {
    await audio.play();
    return true;
  } catch (_e) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    try {
      await audio.play();
      return true;
    } catch (_e2) {
      return false;
    }
  }
}

// Speaks text in the studio-quality Nexa voice, falling back to the browser voice.
export async function playNexaVoice(text, handlers = {}) {
  const plain = plainSpeech(text);
  if (!plain) {
    handlers.onEnd?.();
    return;
  }
  stopNexaVoice();
  const token = playToken;
  const language = voiceLanguage();
  const cacheKey = `${language}:${plain}`;
  handlers.onStart?.();
  try {
    let url = cache.get(cacheKey);
    if (!url) {
      // Speech is generated on the server: the platform refuses it from the page.
      const { data } = await base44.functions.invoke('nexaSpeech', {
        text: plain,
        voice: VOICE,
        language_code: language,
      });
      url = data?.url;
      if (url) cache.set(cacheKey, url);
    }
    if (token !== playToken) return;
    if (!url) throw new Error('No audio returned');
    const audio = new Audio(url);
    currentAudio = audio;
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      handlers.onEnd?.();
    };
    audio.onerror = () => {
      if (currentAudio === audio) currentAudio = null;
      handlers.onEnd?.();
    };
    const started = await playAudio(audio);
    if (!started) {
      if (currentAudio === audio) currentAudio = null;
      if (token !== playToken) return;
      browserFallback(plain, handlers);
    }
  } catch (_e) {
    if (token !== playToken) return;
    browserFallback(plain, handlers);
  }
}