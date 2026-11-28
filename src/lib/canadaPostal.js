// Canadian postal codes: the first letter identifies the province or territory,
// so a code can be checked against the province a person selected.
const PROVINCE_BY_LETTER = {
  A: 'Newfoundland and Labrador',
  B: 'Nova Scotia',
  C: 'Prince Edward Island',
  E: 'New Brunswick',
  G: 'Quebec',
  H: 'Quebec',
  J: 'Quebec',
  K: 'Ontario',
  L: 'Ontario',
  M: 'Ontario',
  N: 'Ontario',
  P: 'Ontario',
  R: 'Manitoba',
  S: 'Saskatchewan',
  T: 'Alberta',
  V: 'British Columbia',
  X: 'Northwest Territories',
  Y: 'Yukon',
};

const PATTERN = /^[ABCEGHJKLMNPRSTVXY]\d[ABCEGHJKLMNPRSTVWXYZ][ -]?\d[ABCEGHJKLMNPRSTVWXYZ]\d$/i;

export function formatPostalCode(value) {
  const clean = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (clean.length <= 3) return clean;
  return `${clean.slice(0, 3)} ${clean.slice(3)}`;
}

export function validatePostalCode(value) {
  const clean = String(value || '').trim();
  if (!clean) return { valid: false, province: null, formatted: '' };
  const formatted = formatPostalCode(clean);
  if (!PATTERN.test(clean)) return { valid: false, province: null, formatted };
  const letter = clean[0].toUpperCase();
  const province = PROVINCE_BY_LETTER[letter] || null;
  // X covers both Northwest Territories and Nunavut, so it cannot pin one down.
  return { valid: !!province, province, ambiguous: letter === 'X', formatted };
}

export function postalProvinceMatches(postalProvince, selectedProvince) {
  if (!postalProvince || !selectedProvince) return true;
  if (postalProvince === selectedProvince) return true;
  if (postalProvince === 'Northwest Territories') {
    return selectedProvince === 'Nunavut' || selectedProvince === 'Northwest Territories';
  }
  return false;
}