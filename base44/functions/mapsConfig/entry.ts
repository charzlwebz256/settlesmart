import { secrets } from 'base44:runtime';

// Serves the browser Maps JavaScript key to the map component.
//
// This key is public by nature: every visitor's browser needs it. It is safe
// only because it is restricted in Google Cloud to the Maps JavaScript API and
// to the app's own HTTP referrers. No billed server-side call uses it: reverse
// geocoding in localAreaInfo runs on the free OpenStreetMap geocoder, so a
// visitor who copies this key cannot spend the app's Google budget.
export default async function (req) {
  try {
    const key = secrets.get('GOOGLE_MAPS_API_KEY');
    if (!key) return Response.json({ key: null });
    return Response.json({ key });
  } catch (error) {
    return Response.json({ key: null, error: error.message }, { status: 200 });
  }
}