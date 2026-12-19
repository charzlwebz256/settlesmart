import { useEffect, useState } from 'react';
import { FileText, ArrowLeft, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import ResumeForm from '@/components/resume/ResumeForm';
import ResumePreview from '@/components/resume/ResumePreview';
import CoverLetterGenerator from '@/components/resume/CoverLetterGenerator';
import ConsentNotice from '@/components/consent/ConsentNotice';
import ConsentChoice from '@/components/consent/ConsentChoice';
import ConsentGate from '@/components/consent/ConsentGate';
import BlockedPanel from '@/components/consent/BlockedPanel';
import { useConsent } from '@/hooks/useConsent';
import { CONSENT_TYPES } from '@/lib/consent';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

const TABS = [
  { id: 'build', label: '📝 Build Resume' },
  { id: 'preview', label: '👁 Preview & Export' },
  { id: 'cover', label: '✉️ Cover Letter' },
];

const STORE_KEY = 'settlesmart.resume';

export default function ResumeBuilder() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('build');
  const [resumeData, setResumeData] = useState(null);
  const [deleted, setDeleted] = useState(false);
  const storage = useConsent(CONSENT_TYPES.RESUME_STORAGE, '/resume-builder');
  const ai = useConsent(CONSENT_TYPES.RESUME_AI, '/resume-builder');

  // A saved draft is restored only while storing is accepted.
  useEffect(() => {
    if (!storage.granted) return;
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) setResumeData(JSON.parse(raw));
    } catch (_error) {
      // Nothing usable was stored.
    }
  }, [storage.granted]);

  // The draft is kept only while storing is accepted; declining clears it.
  useEffect(() => {
    try {
      if (storage.granted) {
        if (resumeData) localStorage.setItem(STORE_KEY, JSON.stringify(resumeData));
      } else if (storage.declined) {
        // A decline wipes the draft and everything typed into the form.
        localStorage.removeItem(STORE_KEY);
        setResumeData(null);
      }
    } catch (_error) {
      // Private mode: the resume simply stays in this session.
    }
  }, [resumeData, storage.granted, storage.declined]);

  const deleteResume = () => {
    setResumeData(null);
    try {
      localStorage.removeItem(STORE_KEY);
    } catch (_error) {
      // Nothing stored on this device.
    }
    setActiveTab('build');
    setDeleted(true);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 pb-24 md:pb-8">
      {/* Header */}
      <div className="mb-6">
        <Link to="/jobs" className="flex items-center gap-1 text-sm text-primary font-medium hover:opacity-70 mb-3">
          <ArrowLeft className="w-4 h-4" /> Back to Jobs
        </Link>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="font-heading font-bold text-2xl md:text-3xl">Smart Resume Builder</h1>
              <p className="text-muted-foreground text-sm">Canadian Format, ATS-Optimized, AI-Powered</p>
            </div>
          </div>

          {resumeData && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" className="flex-shrink-0 gap-1.5 rounded-xl text-destructive hover:text-destructive">
                  <Trash2 className="w-3.5 h-3.5" />
                  {t('consent.resumeDelete')}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t('consent.resumeDelete')}</AlertDialogTitle>
                  <AlertDialogDescription>{t('consent.resumeDeleteConfirm')}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="rounded-xl">{t('common.cancel')}</AlertDialogCancel>
                  <AlertDialogAction onClick={deleteResume} className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90">
                    {t('consent.resumeDelete')}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      {deleted && (
        <p className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          {t('consent.resumeDeleted')}
        </p>
      )}

      {/* Two separate answers: saving, and the optional AI writing help */}
      {storage.declined && (
        <BlockedPanel
          className="mb-3"
          message={t('consent.declineResumeStore')}
          onChangeMind={storage.reopen}
          onBack={() => navigate('/jobs')}
        />
      )}

      {!storage.loading && storage.pending && (
        <ConsentNotice
          title={t('consent.storageTitle')}
          body={t('consent.storageBody')}
          className="mb-3"
          actions={<ConsentChoice onAccept={storage.accept} onDecline={storage.decline} />}
        />
      )}

      {ai.declined && (
        <BlockedPanel
          optional
          className="mb-3"
          message={t('consent.declineResumeAi')}
          onChangeMind={ai.reopen}
        />
      )}

      {!ai.loading && ai.pending && (
        <ConsentNotice
          title={t('consent.aiTitle')}
          body={t('consent.aiBody')}
          className="mb-3"
          actions={<ConsentChoice onAccept={ai.accept} onDecline={ai.decline} />}
        />
      )}

      {/* Canadian Standard Notice */}
      <div className="bg-primary/5 border border-primary/20 rounded-xl px-4 py-3 mb-6 flex items-start gap-3">
        <span className="text-lg">🍁</span>
        <div className="text-xs text-muted-foreground leading-relaxed">
          <span className="font-semibold text-foreground">Canadian Standard:</span> This builder follows Canadian hiring norms, no photo, no age, no gender, no marital status. Resumes are ATS-compliant and use action-verb bullet points with measurable achievements.
        </div>
      </div>

      {/* Nothing can be typed or uploaded until saving is answered */}
      {!storage.declined && (
      <>
      {/* Tabs */}
      <div className="flex gap-1.5 mb-6 overflow-x-auto pb-1">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-shrink-0 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeTab === tab.id
                ? 'bg-primary text-primary-foreground'
                : 'bg-card border border-border/50 text-muted-foreground hover:border-primary/30'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'build' && (
        <ConsentGate accepted={storage.granted}>
          <ResumeForm
            key={storage.granted ? 'ready' : 'locked'}
            aiAllowed={ai.granted}
            onSave={(data) => { setResumeData(data); setActiveTab('preview'); }}
          />
        </ConsentGate>
      )}
      {activeTab === 'preview' && (
        <ResumePreview resumeData={resumeData} onEdit={() => setActiveTab('build')} />
      )}
      {activeTab === 'cover' && (
        <CoverLetterGenerator resumeData={resumeData} aiAllowed={ai.granted} />
      )}
      </>
      )}
    </div>
  );
}