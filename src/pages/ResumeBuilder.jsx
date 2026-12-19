import { useState } from 'react';
import { FileText, ArrowLeft, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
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
import ConsentCheckbox from '@/components/consent/ConsentCheckbox';
import { useConsent } from '@/hooks/useConsent';
import { CONSENT_TYPES } from '@/lib/consent';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

const TABS = [
  { id: 'build', label: '📝 Build Resume' },
  { id: 'preview', label: '👁 Preview & Export' },
  { id: 'cover', label: '✉️ Cover Letter' },
];

export default function ResumeBuilder() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState('build');
  const [resumeData, setResumeData] = useState(null);
  const [agreed, setAgreed] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const resumeConsent = useConsent(CONSENT_TYPES.RESUME_PROCESSING, '/resume-builder');

  // Ticking the box is the agreement, and it is written to the consent log once.
  const onAgree = async (value) => {
    setAgreed(value);
    if (value) await resumeConsent.accept();
  };

  const deleteResume = () => {
    setResumeData(null);
    try {
      localStorage.removeItem('settlesmart.resume');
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

      {/* Consent before any AI generation or upload */}
      {!resumeConsent.granted && !resumeConsent.loading && (
        <ConsentNotice title={t('consent.resumeTitle')} body={t('consent.resumeBody')} className="mb-6">
          <ConsentCheckbox
            id="resume-consent"
            checked={agreed}
            onChange={onAgree}
            label={t('consent.resumeAgree')}
          />
        </ConsentNotice>
      )}

      {/* Canadian Standard Notice */}
      <div className="bg-primary/5 border border-primary/20 rounded-xl px-4 py-3 mb-6 flex items-start gap-3">
        <span className="text-lg">🍁</span>
        <div className="text-xs text-muted-foreground leading-relaxed">
          <span className="font-semibold text-foreground">Canadian Standard:</span> This builder follows Canadian hiring norms, no photo, no age, no gender, no marital status. Resumes are ATS-compliant and use action-verb bullet points with measurable achievements.
        </div>
      </div>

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
        <ResumeForm aiAllowed={resumeConsent.granted} onSave={(data) => { setResumeData(data); setActiveTab('preview'); }} />
      )}
      {activeTab === 'preview' && (
        <ResumePreview resumeData={resumeData} onEdit={() => setActiveTab('build')} />
      )}
      {activeTab === 'cover' && (
        <CoverLetterGenerator resumeData={resumeData} aiAllowed={resumeConsent.granted} />
      )}
    </div>
  );
}