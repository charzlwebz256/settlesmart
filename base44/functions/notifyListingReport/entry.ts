import { createClientFromRequest } from 'npm:@base44/sdk@0.8.63';
import { cleanText } from '../../shared/alertEmail.ts';

// The site admin's own address: the same inbox the contact form and the review
// alerts already use. It is fixed here and never comes from request input.
const ADMIN_INBOX = 'support@settlesmart.ca';
const MAX_REPORTS = 25;

const ISSUE_LABELS = {
  wrong_phone: 'Wrong phone number',
  wrong_address: 'Wrong address',
  wrong_hours: 'Wrong opening hours',
  permanently_closed: 'Permanently closed',
  wrong_website: 'Wrong website',
  other: 'Something else is wrong',
};

function prettyDate(value) {
  const date = new Date(value || Date.now());
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-CA', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

// Emails the admin one alert for every listing report, so a wrong phone number or
// a closed office is never left sitting unseen in the data. Called by the
// "Listing Report Alerts" workflow when a report is created.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    // Admin-only: a workflow calls this, and its URL is public.
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const payload = await req.json().catch(() => ({}));
    const single = typeof payload.report_id === 'string' && payload.report_id ? [payload.report_id] : [];
    const many = Array.isArray(payload.report_ids)
      ? payload.report_ids.filter((id) => typeof id === 'string' && id)
      : [];
    const ids = [...new Set([...single, ...many])].slice(0, MAX_REPORTS);

    // "open_reports" emails every report still waiting for a look, which is how
    // the reports that arrived before this alert existed were caught up.
    let reports;
    if (payload.open_reports === true) {
      const open = await base44.asServiceRole.entities.ListingReport.filter(
        { status: 'new' },
        { sort: '-created_date', limit: MAX_REPORTS }
      );
      reports = Array.isArray(open) ? open : open?.items || [];
    } else {
      if (ids.length === 0) {
        return Response.json({ error: 'A report_id is required' }, { status: 400 });
      }
      const found = await base44.asServiceRole.entities.ListingReport.filter({ id: { $in: ids } });
      reports = Array.isArray(found) ? found : found?.items || [];
    }
    if (reports.length === 0) {
      return Response.json({ status: 'skipped', sent: 0 });
    }

    const appUrl = req.headers.get('X-Base44-App-Url') || 'https://mysettlesmart.com';

    const blocks = reports.map((report) => {
      const page = String(report.page_path || '');
      const link = page.startsWith('/') ? `${appUrl}${page}` : `${appUrl}/services`;
      const lines = [
        cleanText(report.listing_name, 160) || 'A listing',
        `  Listing type: ${cleanText(report.listing_type || 'listing', 40)}`,
        `  What is wrong: ${ISSUE_LABELS[report.issue_type] || cleanText(report.issue_type, 60)}`,
      ];
      if (report.details) lines.push(`  Reported note: ${cleanText(report.details, 600)}`);
      lines.push(`  Reported on: ${prettyDate(report.created_date)}`);
      lines.push(`  Listing: ${link}`);
      return lines.join('\n');
    });

    const body = [
      reports.length === 1
        ? 'A listing on SettleSmart was reported as wrong.'
        : `${reports.length} listings on SettleSmart were reported as wrong.`,
      '',
      blocks.join('\n\n'),
      '',
      `Review every report: ${appUrl}/analytics`,
      '',
      '— SettleSmart',
    ].join('\n');

    const result = await base44.asServiceRole.integrations.Core.SendEmail({
      to: ADMIN_INBOX,
      subject:
        reports.length === 1
          ? `Listing report: ${cleanText(reports[0].listing_name, 80)}`
          : `${reports.length} listing reports need a look`,
      body,
      from_name: 'SettleSmart Canada',
      category: 'transactional',
    });

    if (result && result.success === false) {
      return Response.json({ error: 'The alert could not be delivered.' }, { status: 502 });
    }

    return Response.json({ status: 'success', sent: reports.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}