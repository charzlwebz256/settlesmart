import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// The dashboard summary is small by design: the page sends only the numbers it
// shows on screen, so the explanation can never drift from what the owner sees.
const MAX_SUMMARY_CHARS = 6000;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const payload = await req.json().catch(() => ({}));
    const summary = payload?.summary;
    if (!summary || typeof summary !== 'object' || Array.isArray(summary)) {
      return Response.json({ error: 'A summary of the analytics is required.' }, { status: 400 });
    }
    const text = JSON.stringify(summary);
    if (text.length > MAX_SUMMARY_CHARS) {
      return Response.json({ error: 'That summary is too large to explain.' }, { status: 400 });
    }

    const explanation = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `You are Nexa, the settlement guide inside SettleSmart Canada. Explain this app's own analytics dashboard to its owner, who is not a data analyst.

Rules:
- Use only the numbers in the JSON below. Never invent, estimate, extrapolate or round into new figures.
- Plain English, warm and direct, addressed to the owner as "you" and the app as "your app".
- No em dashes. No markdown headings, tables or code.
- First line: one sentence saying what the numbers show overall.
- Then 3 to 5 bullets, each starting with "- ", naming the most important patterns. One point per bullet, each citing its number.
- Then one line starting exactly with "Watch:" naming the single thing that most needs attention, with the number that shows it.
- Then one line starting exactly with "Next:" naming one concrete action the owner can take this week.
- If a figure is zero, missing or unavailable, say so plainly instead of guessing.
- Never mention that you were given JSON. Maximum 180 words.

Analytics JSON:
${text}`,
    });

    const cleaned = String(explanation || '').trim();
    if (!cleaned) return Response.json({ error: 'The explanation came back empty.' }, { status: 502 });

    return Response.json({ explanation: cleaned });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}