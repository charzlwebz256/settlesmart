import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Mic } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { cn } from '@/lib/utils';
import { playNexaVoice, stopNexaVoice } from '@/lib/nexaVoice';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import ConsentNotice from '@/components/consent/ConsentNotice';
import ConsentChoice from '@/components/consent/ConsentChoice';
import { useConsent } from '@/hooks/useConsent';
import { CONSENT_TYPES } from '@/lib/consent';

const NAVIGATION_MAP = {
  'job search': '/jobs',
  'jobs': '/jobs',
  'job tracker': '/job-tracker',
  'interview': '/interview-prep',
  'resume': '/resume-builder',
  'work': '/work',
  'explore': '/explore',
  'services': '/services',
  'near me': '/near-me',
  'transit': '/transit-map',
  'resources': '/resources',
  'legal': '/legal',
  'news': '/news',
  'events': '/events',
  'checklist': '/checklist',
  'profile': '/profile',
  'emergency': '/emergency',
  'assistant': '/assistant',
  'education': '/education',
  'volunteer': '/volunteer',
  'home': '/',
  'dashboard': '/dashboard',
};

export default function VoiceAssistant() {
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  const [isListening, setIsListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [micNotice, setMicNotice] = useState(false);
  const [nexaAsk, setNexaAsk] = useState(false);
  // No question reaches the AI before an explicit accept.
  const nexaConsent = useConsent(CONSENT_TYPES.NEXA_AI, '/assistant');
  const [siteData, setSiteData] = useState(null);
  const recognitionRef = useRef(null);
  const welcomeShownRef = useRef(false);

  // Initialize speech recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.onstart = () => setIsListening(true);
      recognitionRef.current.onend = () => setIsListening(false);
      recognitionRef.current.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }
        
        setTranscript(interimTranscript || finalTranscript);
        
        if (finalTranscript.trim()) {
          recognitionRef.current.stop();
          handleAsk(finalTranscript.trim());
        }
      };
    }
    
    loadSiteData();

    return () => stopNexaVoice();
  }, []);

  const loadSiteData = async () => {
    try {
      // Only the totals feed the assistant's context, so count on the server
      // instead of loading every service and event record.
      const [services, events] = await Promise.all([
        base44.entities.Service.count(),
        base44.entities.Event.count(),
      ]);
      setSiteData({ services, events });
    } catch (error) {
      console.log('Could not load site data');
    }
  };

  const startListening = () => {
    setTranscript('');
    stopNexaVoice();
    recognitionRef.current?.start();
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      return;
    }
    if (!nexaConsent.granted) {
      setNexaAsk(true);
      return;
    }
    // The explanation comes first, so the browser prompt never appears unannounced.
    setMicNotice(true);
  };

  const handleAsk = async (question) => {
    if (!question.trim() || loading) return;
    setLoading(true);

    try {
      // Check for navigation commands
      const lowerQuestion = question.toLowerCase();
      for (const [keyword, path] of Object.entries(NAVIGATION_MAP)) {
        if (lowerQuestion.includes(keyword)) {
          navigate(path);
          stopNexaVoice();
          playNexaVoice(`Navigating to ${keyword}`);
          setLoading(false);
          setTranscript('');
          return;
        }
      }

      const context = siteData
        ? `Available Services: ${siteData.services || 0} | Available Events: ${siteData.events || 0}`
        : '';

      const { data } = await base44.functions.invoke('nexaChat', {
        message: question,
        siteContext: context,
        language: language.label,
        mode: 'voice',
      });

      stopNexaVoice();
      playNexaVoice(data?.answer || '');
    } catch (error) {
      playNexaVoice('Sorry, I encountered an error. Please try again.');
    } finally {
      setLoading(false);
      setTranscript('');
    }
  };

  return (
    <>
      {nexaAsk && (
        <div className="fixed bottom-36 left-4 right-4 z-40 max-w-xs rounded-2xl border border-border bg-card p-3 shadow-xl md:bottom-24">
          <ConsentNotice
            title={t('consent.nexaTitle')}
            body={t('consent.nexaBody')}
            actions={
              <ConsentChoice
                onAccept={async () => { await nexaConsent.accept(); setNexaAsk(false); setMicNotice(true); }}
                onDecline={async () => { await nexaConsent.decline(); setNexaAsk(false); }}
              />
            }
          />
          {nexaConsent.declined && (
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{t('consent.declineNexa')}</p>
          )}
        </div>
      )}
      {micNotice && (
        <div className="fixed bottom-36 left-4 right-4 z-40 max-w-xs rounded-2xl border border-border bg-card p-3 shadow-xl md:bottom-24">
          <p className="text-[11px] leading-relaxed text-muted-foreground">{t('consent.micExplain')}</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => { setMicNotice(false); startListening(); }}
              className="rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-semibold text-primary-foreground"
            >
              {t('consent.micAllow')}
            </button>
            <button
              type="button"
              onClick={() => setMicNotice(false)}
              className="rounded-lg border border-border/60 px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground"
            >
              {t('consent.micCancel')}
            </button>
          </div>
        </div>
      )}
    <button
      onClick={toggleListening}
      disabled={loading}
      className={cn(
        'fixed bottom-24 left-4 md:bottom-6 md:left-6 z-40 w-10 h-10 rounded-full shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-300 flex items-center justify-center',
        isListening || loading
          ? 'bg-red-500 hover:bg-red-600 text-white'
          : 'bg-primary hover:bg-primary/90 text-primary-foreground'
      )}
      aria-label="Voice assistant"
      title={isListening ? 'Listening...' : loading ? 'Processing...' : 'Press to speak'}
    >
      <div className="relative flex items-center justify-center">
        <Mic className={cn('w-4 h-4', isListening && 'animate-bounce text-red-300')} />
        {isListening && (
          <>
            <div className="absolute inset-0 rounded-full animate-ping bg-red-500/60" />
            <div className="absolute inset-0 rounded-full border-2 border-red-400 animate-pulse opacity-60" />
          </>
        )}
      </div>
    </button>
    </>
  );
}