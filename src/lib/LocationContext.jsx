import { createContext, useContext, useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';

const LocationContext = createContext({
  city: null,
  province: null,
  isDetecting: false,
  setLocation: () => {},
});

// The service directory is Canadian by definition, so the country is never
// inferred. The location comes from the visitor's own choice, or from the
// province and city they saved during onboarding, never from a GPS or IP lookup
// that could put a Canadian newcomer in another country's resources.
export function LocationProvider({ children }) {
  const [city, setCity] = useState(() => localStorage.getItem('ss_city') || null);
  const [province, setProvince] = useState(() => localStorage.getItem('ss_province') || null);
  const [isDetecting, setIsDetecting] = useState(false);

  const setLocation = (newCity, newProvince) => {
    setCity(newCity);
    setProvince(newProvince);
    if (newCity) localStorage.setItem('ss_city', newCity);
    if (newProvince) localStorage.setItem('ss_province', newProvince);
  };

  useEffect(() => {
    // Nothing saved yet: use the province and city from the visitor's own
    // onboarding profile, if they have one.
    if (city && province) return;
    let cancelled = false;

    (async () => {
      setIsDetecting(true);
      try {
        const user = await base44.auth.me();
        if (!user) return;
        const results = await base44.entities.UserProfile.filter({ created_by_id: user.id }, '-updated_date');
        const profile = results?.[0];
        if (!cancelled && profile?.city && profile?.province) {
          setLocation(profile.city, profile.province);
        }
      } catch (_error) {
        // Signed out or no profile: the visitor chooses their city instead.
      } finally {
        if (!cancelled) setIsDetecting(false);
      }
    })();

    return () => { cancelled = true; };
  }, []);

  return (
    <LocationContext.Provider value={{ city, province, isDetecting, setLocation }}>
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation_() {
  return useContext(LocationContext);
}