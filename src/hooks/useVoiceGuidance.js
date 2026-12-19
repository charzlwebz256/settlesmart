import { useCallback, useEffect, useRef, useState } from 'react';
import { playNexaVoice, stopNexaVoice } from '@/lib/nexaVoice';

// The studio voice plays in any browser; only a failure of that voice falls
// back to the device's own speech engine.
const isSupported = () => typeof window !== 'undefined';

// Units written short on screen are read out in full by the voice.
function speakable(text) {
  return String(text)
    .replace(/(\d+(?:\.\d+)?)\s?km\b/g, '$1 kilometres')
    .replace(/(\d+)\s?m\b/g, '$1 meters')
    .replace(/\bmin\b/g, 'minutes')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Speaks turn-by-turn directions the way a navigation app does: each new
 * instruction is read aloud once, and nothing is repeated while it stays the same.
 */
export default function useVoiceGuidance() {
  const [voiceOn, setVoiceOn] = useState(true);
  const spokenKeyRef = useRef('');
  const enabledRef = useRef(true);

  enabledRef.current = voiceOn;

  useEffect(() => () => stopNexaVoice(), []);

  const toggleVoice = useCallback(() => {
    setVoiceOn((on) => {
      if (on) stopNexaVoice();
      return !on;
    });
  }, []);

  // `key` identifies the instruction: the same key never speaks twice in a row.
  const announce = useCallback((text, key) => {
    if (!isSupported() || !enabledRef.current || !text) return;
    const id = key || text;
    if (id === spokenKeyRef.current) return;
    spokenKeyRef.current = id;
    playNexaVoice(speakable(text));
  }, []);

  const resetVoice = useCallback(() => {
    spokenKeyRef.current = '';
    stopNexaVoice();
  }, []);

  return { voiceOn: voiceOn && isSupported(), voiceSupported: isSupported(), toggleVoice, announce, resetVoice };
}