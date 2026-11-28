import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// The dashboard summary is small by design: the page sends only the numbers it
// shows on screen, so Nexa can never explain something the owner cannot see.
const MAX_SUMMARY_CHARS = 6000;
const MAX_QUESTION_CHARS = 400;
const MAX_HISTORY = 6;

const GROUND_RULES = `- Use only the numbers in the JSON below. Never invent, estimate, extrapolate or round into new figures.
- Plain English, warm and direct, addressed to the owner as "you" and the app as "your app".
- No em dashes. No markdown headings, tables or code. Never mention that you were given JSON.
- If a figure is zero, missing or unavailable, say so plainly instead of guessing. If the owner asks for something the app does not track yet, say which number is not stored and what would need to be recorded.`;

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

    const focus = typeof payload?.focus === 'string' ? payload.focus.slice(0, 120) : '';
    const question = typeof payload?.question === 'string' ? payload.question.trim().slice(0, MAX_QUESTION_CHARS) : '';
    const history = Array.isArray(payload?.history) ? payload.history.slice(-MAX_HISTORY) : [];
    const thread = history
      .map((item) => {
        const asked = String(item?.question || '').slice(0, 300);
        const answered = String(item?.answer || '').slice(0, 1200);
        return asked && answered ? `Q: ${asked}\nA: ${answered}` : '';
      })
      .filter(Boolean)
      .join('\n\n');

    const prompt = question
      ? `You are Nexa, the settlement guide inside SettleSmart Canada. The owner of this app is asking a follow-up question about their own analytics dashboard.

Rules:
${GROUND_RULES}
- Answer the question directly in 2 to 5 short sentences, citing the numbers that support the answer.
- If the question needs a comparison the data does not hold, say so in one sentence.
${focus ? `- They asked to focus on ${focus}.` : ''}
${thread ? `\nEarlier in this conversation:\n${thread}\n` : ''}
Owner's question: ${question}

Analytics JSON:
${text}`
      : `You are Nexa, the settlement guide inside SettleSmart Canada. Explain this app's own analytics dashboard to its owner, who is not a data analyst.

Rules:
${GROUND_RULES}
- First line: one sentence saying what the numbers show overall.
- Then 3 to 5 bullets, each starting with "- ", naming the most important patterns. One point per bullet, each citing its number.
- Then one line starting exactly with "Watch:" naming the single thing that most needs attention, with the number that shows it.
- Then one line starting exactly with "Next:" naming one concrete action the owner can take this week.
- Maximum 180 words.
${focus ? `- Focus on ${focus}.` : ''}

Analytics JSON:
${text}`;

    const answer = await base44.asServiceRole.integrations.Core.InvokeLLM({ prompt });

    const cleaned = String(answer || '').trim();
    if (!cleaned) return Response.json({ error: 'The explanation came back empty.' }, { status: 502 });

    return Response.json({ answer: cleaned });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}