import { createClientFromRequest } from 'npm:@base44/sdk@0.8.63';

// One-click stop from a reminder email. The record id in the link is a long
// random identifier, so only someone holding the link can turn its reminder off.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json().catch(() => ({}));
    const id = typeof payload.id === 'string' ? payload.id.trim() : '';

    if (!/^[A-Za-z0-9]{16,40}$/.test(id)) {
      return Response.json({ ok: false, error: 'A reminder id is required.' }, { status: 400 });
    }

    const saved = await base44.asServiceRole.entities.SavedEvent
      .get(id)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));

    // Already gone, or never existed: nothing to change, and no detail leaks.
    if (!saved) return Response.json({ ok: true });

    await base44.asServiceRole.entities.SavedEvent.update(id, { notify: false });
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }
}