import { Shield } from 'lucide-react';

const sections = [
  {
    title: '1. Who we are and what this covers',
    paragraphs: [
      'SettleSmart Canada is a free information service for people settling in Canada. This policy explains what personal information we collect, why, how long we keep it, who it is shared with, and the choices and rights you have.',
      'We serve people in sensitive situations, including immigration, housing, financial and personal safety matters. We therefore collect as little as possible and never ask you to upload identity or financial documents.',
    ],
  },
  {
    title: '2. Your consent',
    paragraphs: [
      'You can browse the entire service directory, guides and emergency information without an account and without giving us any personal information. We only collect personal information when you choose to create an account, save a resource, build a checklist or ask Nexa a question.',
      'Where consent is required, we ask for it clearly and separately at the point of collection, and you can withdraw it at any time by deleting your account or the individual records you created.',
    ],
  },
  {
    title: '3. What we collect (data minimisation)',
    paragraphs: ['We collect only what a feature needs to work:'],
    points: [
      'Account: your email address and, if you provide it, your name, plus a password stored in hashed form by our authentication provider.',
      'Profile (optional): province, city, immigration status, arrival date, language preference and interests, used to personalise your checklist and local results.',
      'Saved items: services, events, scholarships and job applications you choose to save.',
      'Location: the province and city you select. GPS is used only if you tap "Use my GPS", it is accepted only when it is precise and inside Canada, and it is never stored as a location history.',
      'Questions to Nexa: the text of your question and the reply, so you can read your history.',
      'Basic technical data: pages visited and error information, used to keep the service working.',
    ],
  },
  {
    title: '4. What we never ask for',
    paragraphs: [
      'We do not ask for and do not want your passport, permanent resident card, COPR, refugee claimant documents, SIN, bank statements or payment card numbers. If a settlement process needs those documents, you provide them directly to the government office or agency that requires them, never to SettleSmart.',
    ],
  },
  {
    title: '5. How we use your information',
    paragraphs: [
      'To personalise your checklist and show services in your province and city, to save the items you ask us to save, to answer your questions, to send the emails you request, and to detect abuse and fix faults. We do not sell your personal information, and we do not use it for advertising.',
    ],
  },
  {
    title: '6. Artificial intelligence (Nexa)',
    paragraphs: [
      'When you ask Nexa a question, the text of your question and the context needed to answer it (your province, city and, if you set one, immigration status) are sent to an AI provider that generates the reply. Voice conversations are additionally processed by a speech provider to turn speech into text and back.',
      'We do not send your name, email address or saved records to the AI provider. AI output is general settlement information, not legal, immigration or medical advice, and it can be wrong: always check the official source linked in the answer before acting. If you attach a document to a question, it is stored privately and readable only by you.',
    ],
  },
  {
    title: '7. Hosting, storage and encryption',
    paragraphs: [
      'The app, its database and uploaded files are hosted by our platform provider in data centres outside Canada, so your information may be processed in another country. All traffic is encrypted in transit with HTTPS, stored files are encrypted at rest, and private uploads are reachable only through short-lived signed links.',
    ],
  },
  {
    title: '8. Access control',
    paragraphs: [
      'Your profile, checklist, saved items and documents are restricted to your own account by database row-level rules, so another signed-in user cannot read them. Administrator access is limited to the app owner for support, moderation and security, and is logged. Public content such as service reviews shows only the display name you chose, never your email address.',
    ],
  },
  {
    title: '9. Who we share with',
    paragraphs: ['We share personal information only with the service providers that run the app:'],
    points: [
      'Our hosting and database platform, which stores the app data.',
      'Our AI and speech providers, which process your question text to produce an answer.',
      'Our email provider, which delivers the messages you ask for.',
      'Government or agency websites you choose to open: they receive only what your browser sends when you click a link, and their own privacy policies apply.',
    ],
  },
  {
    title: '10. How long we keep it',
    paragraphs: [
      'Account and profile data are kept while your account exists. Saved items and checklist progress are kept until you delete them or your account. Nexa conversations are kept so your history stays available, and are deleted with your account. Technical and error logs are kept for a short period for security and troubleshooting. When you delete your account, the personal records attached to it are deleted from the live database and disappear from backups as those backups rotate.',
    ],
  },
  {
    title: '11. Your rights',
    paragraphs: [
      'You can see and correct your profile and saved items at any time in My Profile, and you can delete individual records there. You can delete your whole account from the same page. To request a copy of your information, a correction, or deletion of anything you cannot remove yourself, contact us through the Contact page and we will respond within 30 days.',
    ],
  },
  {
    title: '12. Security and incident response',
    paragraphs: [
      'Access is authenticated, sessions expire, administrative actions are restricted, and our database rules are reviewed as part of each change. We monitor for errors and abuse, and we keep automated backups of the database so data can be restored after a failure. If a breach creates a real risk of significant harm, we will notify affected users and the Office of the Privacy Commissioner of Canada as required by law.',
    ],
  },
  {
    title: '13. Cookies and local storage',
    paragraphs: [
      'We use only what the app needs to work: a session cookie to keep you signed in and local storage for your chosen province, city and display preferences. We do not use advertising or cross-site tracking cookies.',
    ],
  },
  {
    title: '14. Children',
    paragraphs: [
      'The service is intended for people aged 16 and over. We do not knowingly collect personal information from children; a parent or guardian should manage the account.',
    ],
  },
  {
    title: '15. The law that applies',
    paragraphs: [
      'We handle personal information in line with Canada\u2019s Personal Information Protection and Electronic Documents Act (PIPEDA). Because SettleSmart operates from Alberta, Alberta\u2019s Personal Information Protection Act (PIPA) also guides our practices. If you are in Quebec, the private-sector rules of Law 25 apply to your information. Where information is processed outside Canada, it is protected by contract and by the safeguards described above.',
    ],
  },
  {
    title: '16. Changes to this policy',
    paragraphs: [
      'We update this policy when the app or the law changes, and we show the date of the last update below. Material changes will be announced in the app before they take effect.',
    ],
  },
];

export default function PrivacyPolicy() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10 pb-24 md:pb-12">
      <div className="mb-8 flex items-start gap-4">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0">
          <Shield className="w-6 h-6 text-primary" />
        </div>
        <div>
          <h1 className="font-heading font-bold text-2xl md:text-3xl mb-1">Privacy Policy</h1>
          <p className="text-muted-foreground text-sm">
            SettleSmart Canada is built for people in sensitive circumstances. This policy sets out, in plain
            language, what we collect, why, how long we keep it, and what you can ask us to do with it.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {sections.map((s) => (
          <section key={s.title} className="bg-card rounded-2xl border border-border/50 p-5">
            <h2 className="font-heading font-bold text-base mb-2">{s.title}</h2>
            {(s.paragraphs || []).map((p, i) => (
              <p key={i} className="text-sm text-muted-foreground leading-relaxed mb-2 last:mb-0">{p}</p>
            ))}
            {s.points && (
              <ul className="mt-2 space-y-1.5">
                {s.points.map((point) => (
                  <li key={point} className="text-sm text-muted-foreground leading-relaxed flex gap-2">
                    <span className="text-primary mt-0.5">•</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <p className="text-xs text-muted-foreground text-center mt-8">
        Last updated: November 2026 · SettleSmart Canada · Questions about this policy? Use the Contact page.
      </p>
    </div>
  );
}