import { secrets } from 'base44:runtime';

// Serves the browser Maps JavaScript key to the map component.
//
// This must be a SEPARATE key from the one the server uses for billed Geocoding
// REST calls: a browser key is handed to every visitor, so it is only safe when
// it is restricted (in Google Cloud) to the Maps JavaScript API and to the app's
// own HTTP referrers. The server-side key (GOOGLE_MAPS_API_KEY) is never returned
// from here, so a visitor can never borrow it to bill the app's Google account.
export default async function (req) {
  try {
    const key = secrets.get('GOOGLE_MAPS_BROWSER_KEY');
    if (!key) return Response.json({ key: null });
    return Response.json({ key });
  } catch (error) {
    return Response.json({ key: null, error: error.message }, { status: 200 });
  }
}