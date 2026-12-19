import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Mail, MessageSquare, Send, CheckCircle2, Loader2, MapPin, Phone } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import ConsentChoice from '@/components/consent/ConsentChoice';
import ConsentNotice from '@/components/consent/ConsentNotice';
import ConsentGate from '@/components/consent/ConsentGate';
import BlockedPanel from '@/components/consent/BlockedPanel';
import SensitiveNote from '@/components/consent/SensitiveNote';
import NeverShareNote from '@/components/consent/NeverShareNote';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { useConsent } from '@/hooks/useConsent';
import { CONSENT_TYPES } from '@/lib/consent';

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const { t } = useLanguage();
  const navigate = useNavigate();
  // Your details are needed to reply; the update list is a separate, optional choice.
  const reply = useConsent(CONSENT_TYPES.CONTACT_REPLY, '/contact');
  const marketing = useConsent(CONSENT_TYPES.MARKETING_EMAIL, '/contact');

  // Declining wipes the message already typed; nothing is kept.
  const declineReply = async () => {
    await reply.decline();
    setForm({ name: '', email: '', message: '' });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reply.granted) return;
    if (!form.name || !form.email || !form.message) return;
    setSending(true);
    setError('');
    try {
      // Sending the message and joining the update list are separate choices.
      const { data } = await base44.functions.invoke('sendContactMessage', { ...form, marketing_opt_in: marketing.granted });
      if (data?.error) throw new Error(data.error);
      setSent(true);
      setForm({ name: '', email: '', message: '' });
    } catch {
      setError('Could not send your message. Please email support@settlesmart.ca instead.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 pb-24 md:pb-12">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Header */}
        <div className="mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-4">
            <Mail className="w-3.5 h-3.5" />
            Get in Touch
          </div>
          <h1 className="font-heading font-bold text-3xl md:text-4xl text-foreground mb-3">
            Contact SettleSmart Canada
          </h1>
          <p className="text-muted-foreground text-base leading-relaxed">
            Have a question, feedback, or want to suggest a resource? We'd love to hear from you.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Contact Methods */}
          <div className="space-y-4">
            <div className="bg-card border border-border/50 rounded-2xl p-5">
              <h2 className="font-heading font-bold text-base mb-3 flex items-center gap-2">
                <Mail className="w-4 h-4 text-primary" />
                Email Us
              </h2>
              <a
                href="mailto:support@settlesmart.ca"
                className="text-primary font-medium hover:underline text-sm"
              >
                support@settlesmart.ca
              </a>
              <p className="text-xs text-muted-foreground mt-1">
                We typically respond within 1 to 2 business days.
              </p>
            </div>

            <div className="bg-card border border-border/50 rounded-2xl p-5">
              <h2 className="font-heading font-bold text-base mb-3 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-primary" />
                Based in Canada
              </h2>
              <p className="text-sm text-muted-foreground">
                Serving newcomers across all provinces and territories in Canada. 🍁
              </p>
            </div>

            <div className="bg-card border border-border/50 rounded-2xl p-5">
              <h2 className="font-heading font-bold text-base mb-2 flex items-center gap-2">
                <Phone className="w-4 h-4 text-primary" />
                Emergency Resources
              </h2>
              <p className="text-xs text-muted-foreground mb-2">
                Tap a number to call straight away:
              </p>
              <ul className="text-xs space-y-1 text-muted-foreground">
                <li>
                  <a href="tel:911" className="inline-flex items-center gap-1 font-semibold text-foreground hover:text-primary">
                    <Phone className="w-3 h-3" /> 911
                  </a>: Police, Fire, Ambulance
                </li>
                <li>
                  <a href="tel:211" className="inline-flex items-center gap-1 font-semibold text-foreground hover:text-primary">
                    <Phone className="w-3 h-3" /> 211
                  </a>: Social Services Helpline
                </li>
                <li>
                  <a href="tel:18006226232" className="inline-flex items-center gap-1 font-semibold text-foreground hover:text-primary">
                    <Phone className="w-3 h-3" /> 1-800-O-Canada
                  </a>: Government Info
                </li>
              </ul>
            </div>
          </div>

          {/* Contact Form */}
          <div className="bg-card border border-border/50 rounded-2xl p-6">
            <h2 className="font-heading font-bold text-base mb-4 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-primary" />
              Send a Message
            </h2>

            {sent ? (
              <div className="flex flex-col items-center justify-center py-10 gap-3 text-center">
                <CheckCircle2 className="w-10 h-10 text-green-500" />
                <p className="font-semibold text-base">Message Sent!</p>
                <p className="text-sm text-muted-foreground">Thank you for reaching out. We'll get back to you soon.</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl mt-2"
                  onClick={() => { setSent(false); setForm({ name: '', email: '', message: '' }); }}
                >
                  Send Another
                </Button>
              </div>
            ) : reply.declined ? (
              <BlockedPanel
                message={t('consent.declineContact')}
                onChangeMind={reply.reopen}
                onBack={() => navigate('/')}
              />
            ) : (
              <>
                {!reply.granted && (
                  <ConsentNotice
                    className="mb-4"
                    title={t('consent.replyTitle')}
                    body={t('consent.replyBody')}
                    actions={<ConsentChoice onAccept={reply.accept} onDecline={declineReply} />}
                  />
                )}
                <ConsentGate accepted={reply.granted}>
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">Your Name</label>
                  <Input
                    value={form.name}
                    onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Ahmed Al-Hassan"
                    required
                    className="rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">Your Email</label>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                    placeholder="your@email.com"
                    required
                    className="rounded-xl"
                  />
                  <SensitiveNote>{t('consent.sensitiveContact')}</SensitiveNote>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">Message</label>
                  <textarea
                    value={form.message}
                    onChange={e => setForm(p => ({ ...p, message: e.target.value }))}
                    placeholder="Tell us how we can help..."
                    required
                    rows={5}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none resize-none"
                  />
                </div>
                <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
                  <p className="text-xs font-medium text-foreground">{t('consent.marketingOptIn')}</p>
                  <ConsentChoice className="mt-2" onAccept={marketing.accept} onDecline={marketing.decline} />
                  <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                    {marketing.declined ? t('consent.optionalDecline') : t('consent.marketingHint')}{' '}
                    <Link to="/unsubscribe" className="underline underline-offset-2 hover:text-primary">Unsubscribe</Link>
                  </p>
                </div>
                <NeverShareNote />
                {error && <p className="text-xs text-destructive">{error}</p>}
                <Button
                  type="submit"
                  disabled={sending || !reply.granted}
                  className="w-full rounded-xl gap-2 bg-primary hover:bg-primary/90"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {sending ? 'Sending...' : 'Send Message'}
                </Button>
              </form>
                </ConsentGate>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}