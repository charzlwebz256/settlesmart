import { useLocation_ } from '@/lib/LocationContext';

// The visitor's city and province, taken only from their own saved choice or
// onboarding profile. No IP geolocation: a lookup that silently decides the
// country is how a Canadian visitor ends up seeing another country's services.
export function useCityDetection() {
  const { city, province, isDetecting } = useLocation_();
  return {
    city: city || null,
    province: province || null,
    source: city ? 'saved' : null,
    loading: isDetecting,
  };
}