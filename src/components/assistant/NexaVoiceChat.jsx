import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { AlertCircle, Mic, Pause, PhoneOff, Play } from 'lucide-react';
import { NEXA_PORTRAIT } from '@/data/nexaPortrait';
import { pauseNexaVoice, playNexaVoice, resumeNexaVoice, stopNexaVoice } from '@/lib/nexaVoice';
import { MIC_DENIED_MESSAGE, MIC_FAILED_MESSAGE, requestMicrophone } from '@/lib/micPermission';
import { HeartbeatDot } from '@/components/nexa/Heartbeat';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

const STATUS_TEXT = {
  listening: 'Listening',
  speaking: 'Nexa is speaking',
  paused: 'Paused',
};

const SILENCE_MS = 30000;

const TIP_PROMPT =
  'The person has been quiet for a while. Do not repeat anything you already said. Open the conversation again with one short, practical SettleSmart tip about settling in Canada, in one or two spoken sentences, and name the SettleSmart page that helps if it fits.';

const BUSY_PROMPT =
  'The person has not said anything yet. Do not repeat yourself. Ask one short, friendly question about what is keeping them busy right now, such as work, school, housing, paperwork or family, and nothing else. Two short spoken sentences at most.';

// Hands-free voice conversation: speak straight to Nexa, she answers out loud.
export default function NexaVoiceChat({ guest = null, profile = null, className, onAnswer }) {
  const { pathname } = useLocation();
  const { language, t } = useLanguage();
  const historyRef = useRef([]);
  const [status, setStatus] = useState('idle');
  const [youSpeaking, setYouSpeaking] = useState(false);
  const [error, setError] = useState(null);
  const [paused, setPaused] = useState(false);
  const [micNotice, setMicNotice] = useState(false);
  const activeRef = useRef(false);
  const speakingRef = useRef(false);
  const pausedRef = useRef(false);
  const recognitionRef = useRef(null);
  const idleTimerRef = useRef(null);
  const silenceCountRef = useRef(0);
  const supported = typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const clearIdle = () => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = null;
  };

  const stop = () => {
    activeRef.current = false;
    speakingRef.current = false;
    pausedRef.current = false;
    setPaused(false);
    clearIdle();
    try {
      recognitionRef.current?.abort();
    } catch (_e) {
      // Already stopped.
    }
    stopNexaVoice();
    setYouSpeaking(false);
    setStatus('idle');
  };

  useEffect(() => stop, []);

  const ask = async (question) => {
    clearIdle();
    setError(null);
    // A new question drops whatever she had paused and answers from here.
    if (pausedRef.current) {
      pausedRef.current = false;
      setPaused(false);
      stopNexaVoice();
    }
    const history = historyRef.current.slice(-6);
    try {
      const res = await base44.functions.invoke('nexaChat', {
        message: question,
        history,
        profile,
        city: profile?.city || guest?.city,
        province: profile?.province || guest?.province,
        pageContext: `SettleSmart page: ${pathname}`,
        language: language.label,
        mode: 'voice',
      });
      const answer = res?.data?.answer;
      if (!answer) throw new Error('No answer');
      const unprompted = question === TIP_PROMPT || question === BUSY_PROMPT;
      const turn = unprompted
        ? [{ role: 'assistant', content: answer }]
        : [{ role: 'user', content: question }, { role: 'assistant', content: answer }];
      historyRef.current = [...historyRef.current, ...turn].slice(-12);
      onAnswer?.(answer);
      speakReply(answer);
    } catch (_err) {
      activeRef.current = false;
      setStatus('idle');
      setError('Nexa could not answer just now. Check your connection and try again.');
    }
  };

  // The first quiet stretch asks what is keeping them busy, later ones offer a tip.
  const offerTip = () => {
    if (!activeRef.current || speakingRef.current || pausedRef.current) return;
    const prompt = silenceCountRef.current === 0 ? BUSY_PROMPT : TIP_PROMPT;
    silenceCountRef.current += 1;
    ask(prompt);
  };

  // Pause holds Nexa mid-sentence but keeps the microphone open, so speaking
  // again starts a new question instead of waiting for her.
  const pause = () => {
    pausedRef.current = true;
    setPaused(true);
    clearIdle();
    pauseNexaVoice();
    listenForUser();
    setStatus('paused');
  };

  const resume = () => {
    pausedRef.current = false;
    setPaused(false);
    if (speakingRef.current) {
      resumeNexaVoice();
      setStatus('speaking');
      return;
    }
    setStatus('listening');
    armIdle();
    listenForUser();
  };

  // After a quiet stretch Nexa picks the conversation back up with an advice.
  const armIdle = () => {
    clearIdle();
    idleTimerRef.current = setTimeout(offerTip, SILENCE_MS);
  };

  function listenForUser() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition || !activeRef.current) return;
    try {
      recognitionRef.current?.abort();
    } catch (_e) {
      // Starting a fresh turn anyway.
    }
    const recognition = new Recognition();
    recognition.lang = 'en-CA';
    recognition.continuous = false;
    recognition.interimResults = true;
    let said = '';

    recognition.onresult = (event) => {
      let heard = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) said += result[0].transcript;
        heard += result[0].transcript;
      }
      if (!heard.trim()) return;
      setYouSpeaking(true);
      clearIdle();
    };
    recognition.onspeechend = () => setYouSpeaking(false);
    recognition.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      activeRef.current = false;
      setStatus('idle');
      setYouSpeaking(false);
      setError('Your browser could not use the microphone. Allow microphone access for this site, then try again.');
    };
    recognition.onend = () => {
      setYouSpeaking(false);
      if (!activeRef.current) return;
      const question = said.trim();
      if (question) {
        ask(question);
        return;
      }
      listenForUser();
    };

    recognitionRef.current = recognition;
    if (!speakingRef.current) setStatus('listening');
    try {
      recognition.start();
    } catch (_e) {
      // The next turn restarts it.
    }
  }

  function speakReply(text) {
    speakingRef.current = true;
    setStatus('speaking');
    playNexaVoice(text, {
      onEnd: () => {
        speakingRef.current = false;
        if (pausedRef.current) {
          setStatus('paused');
          return;
        }
        if (!activeRef.current) {
          setStatus('idle');
          return;
        }
        setStatus('listening');
        armIdle();
        // She always finishes her answer, then listens again.
        listenForUser();
      },
    });
  }

  const start = async () => {
    if (!supported) return;
    setMicNotice(false);
    setError(null);
    const mic = await requestMicrophone();
    if (!mic.ok) {
      setError(mic.reason === 'denied' ? MIC_DENIED_MESSAGE : MIC_FAILED_MESSAGE);
      return;
    }
    activeRef.current = true;
    silenceCountRef.current = 0;
    armIdle();
    listenForUser();
  };

  const live = status !== 'idle';
  const talking = status === 'speaking' || youSpeaking;

  return (
    <div className={cn('overflow-hidden rounded-2xl border border-border/50 bg-card', className)}>
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-foreground/90">
        <img
          src={NEXA_PORTRAIT}
          alt="Nexa"
          className={cn(
            'absolute inset-0 h-full w-full object-cover',
            status === 'speaking' && 'heartbeat-image'
          )}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/25" />

        {live && (
          <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/50 px-2.5 py-1 backdrop-blur">
            <HeartbeatDot
              active={talking}
              tone={youSpeaking ? 'you' : 'nexa'}
              className="h-3 w-3"
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', youSpeaking ? 'bg-accent' : 'bg-emerald-400')} />
            </HeartbeatDot>
            <span className="text-[10px] font-semibold text-white">
              {youSpeaking ? 'You' : STATUS_TEXT[status] || 'Live'}
            </span>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 space-y-2 p-4 text-center">
          {!live ? (
            <div className="space-y-2">
              <p className="font-heading text-base font-bold text-white">Talk with Nexa by voice</p>
              <p className="mx-auto max-w-[17rem] text-xs leading-relaxed text-white/80">
                Just speak. She hears you and answers out loud, then listens again when she is finished.
              </p>
              {micNotice ? (
                <div className="mx-auto mt-1 w-full max-w-[18rem] rounded-xl bg-black/65 p-3 text-left backdrop-blur">
                  <p className="text-[11px] leading-relaxed text-white/85">{t('consent.micExplain')}</p>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" onClick={start} className="gap-1.5 rounded-lg text-xs">
                      <Mic className="h-3.5 w-3.5" /> {t('consent.micAllow')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setMicNotice(false)}
                      className="rounded-lg border-white/40 bg-transparent text-xs text-white hover:bg-white/10 hover:text-white"
                    >
                      {t('consent.micCancel')}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <Button onClick={() => setMicNotice(true)} className="mt-1 gap-1.5 rounded-xl" disabled={!supported}>
                    <Mic className="h-4 w-4" />
                    Start voice chat
                  </Button>
                  <p className="text-[10px] text-white/70">
                    {supported
                      ? 'Microphone access is needed. Your camera stays off.'
                      : 'This browser cannot use the microphone. Try Chrome, Edge or Safari.'}
                  </p>
                </>
              )}
            </div>
          ) : (
            <p className="text-[11px] font-medium text-white/85">
              {status === 'speaking'
                ? 'Nexa is answering, she will listen again in a moment.'
                : status === 'paused'
                  ? 'Paused, but still listening. Speak to start a new question.'
                  : 'Go ahead, I am listening.'}
            </p>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 border-t border-border/50 bg-destructive/10 px-3 py-2">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-destructive" />
          <p className="text-[11px] leading-relaxed text-destructive">{error}</p>
        </div>
      )}

      {live && (
        <div className="flex items-center justify-between gap-2 border-t border-border/50 px-3 py-2">
          <span className="text-[10px] font-medium text-muted-foreground">
            {status === 'paused'
              ? 'Paused, still listening to you'
              : status === 'listening'
                ? 'Your microphone is on'
                : 'Hands-free, just speak'}
          </span>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={paused ? resume : pause}
              className="h-8 gap-1.5 rounded-lg px-2.5 text-xs"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? 'Resume' : 'Pause'}
            </Button>
            <Button size="sm" variant="destructive" onClick={stop} className="h-8 gap-1.5 rounded-lg px-2.5 text-xs">
              <PhoneOff className="h-3.5 w-3.5" />
              End
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}