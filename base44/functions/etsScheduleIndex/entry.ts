// Builds the compact Edmonton transit schedule index from the city's GTFS zip,
// once a day. It downloads and unzips server-side, keeps only what the map needs
// and stores the result in chunks, so no visitor ever pulls the 19 MB archive.
// A failed build throws and leaves the previous index in place.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { ensureFresh } from '../../shared/transitIndex.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const result = await ensureFresh(base44, { force: Boolean(body?.force) });
    return Response.json(result);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}