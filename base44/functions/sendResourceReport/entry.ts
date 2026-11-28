import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { cleanText } from '../../shared/alertEmail.ts';

// Delivers a resource-correction report to the app owner's inbox.
// The recipient is fixed here and can never be supplied by the caller.
const ADMIN_INBOX = 'charzlwebz256@gmail.com';

const ISSUE_LABELS = {
  phone: 'Incorrect phone number',
  address: 'Incorrect address',
  website: 'Broken website',
  eligibility: 'Incorrect eligibility',
  unavailable: 'Service no longer available',
  description: 'Incorrect description',
  other: 'Other issue',
};

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json().catch(() => ({}));

    const serviceName = cleanText(payload.service_name, 200);
    const serviceId = cleanText(payload.service_id, 80);
    const issueType = cleanText(payload.issue_type, 40);
    const details = String(payload.details ?? '').trim().slice(0, 2000);
    const province = cleanText(payload.province, 80);

    if (!serviceName || !issueType) {
      return Response.json({ error: 'A service and an issue type are required.' }, { status: 400 });
    }

    const reporter = await base44.auth.me().catch(() => null);

    const body = [
      'A visitor reported a problem with a directory listing.',
      '',
      `Service: ${serviceName}`,
      province ? `Province: ${province}` : '',
      `Record ID: ${serviceId || 'not provided'}`,
      `Issue: ${ISSUE_LABELS[issueType] || issueType}`,
      '',
      'What the reporter wrote:',
      details || '(no further details given)',
      '',
      `Reported by: ${reporter?.email || 'a signed-out visitor'}`,
      `Received: ${new Date().toISOString()}`,
      '',
      'Review the listing against its official source, then update or deactivate it in the admin review screen.',
    ]
      .filter(Boolean)
      .join('\n');

    const result = await base44.asServiceRole.integrations.Core.SendEmail({
      to: ADMIN_INBOX,
      subject: `Resource report: ${serviceName}`,
      body,
      from_name: 'SettleSmart Canada',
      category: 'transactional',
    });

    if (result && result.success === false) {
      return Response.json({ error: 'The report could not be emailed.', reason: result.reason || null }, { status: 502 });
    }

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}