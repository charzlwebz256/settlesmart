// Which city and province a search result belongs to, read from the address the
// place itself reports. Only names the app already knows are recognised, so a
// result is never assigned a city it does not state.
import { PROVINCES, PROVINCE_CITIES } from '@/data/canadaLocations';

// Two-letter postal abbreviations, except ON: the word "on" appears in ordinary
// addresses and would wrongly claim Ontario.
const CODES = {
  ab: 'Alberta',
  bc: 'British Columbia',
  mb: 'Manitoba',
  nb: 'New Brunswick',
  nl: 'Newfoundland and Labrador',
  ns: 'Nova Scotia',
  nt: 'Northwest Territories',
  nu: 'Nunavut',
  pe: 'Prince Edward Island',
  pei: 'Prince Edward Island',
  qc: 'Quebec',
  sk: 'Saskatchewan',
  yt: 'Yukon',
};

export const normalizePlace = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const samePlace = (a, b) => Boolean(a) && normalizePlace(a) === normalizePlace(b);

export function provinceOfCity(city) {
  const needle = normalizePlace(city);
  if (!needle) return '';
  const found = PROVINCES.find((province) =>
    (PROVINCE_CITIES[province] || []).some((name) => normalizePlace(name) === needle)
  );
  return found || '';
}

// "8882 170 St NW, Edmonton, AB T5T 4M2" -> { city: 'Edmonton', province: 'Alberta' }
export function cityFromAddress(address) {
  const hay = normalizePlace(address);
  if (!hay) return { city: '', province: '' };

  let city = '';
  PROVINCES.forEach((province) => {
    (PROVINCE_CITIES[province] || []).forEach((name) => {
      if (!city && hay.includes(normalizePlace(name))) city = name;
    });
  });

  let province = '';
  PROVINCES.forEach((name) => {
    if (!province && hay.includes(normalizePlace(name))) province = name;
  });
  if (!province) {
    Object.keys(CODES).forEach((code) => {
      if (province) return;
      if (new RegExp(`(^|\\s)${code}(\\s|$)`).test(hay)) province = CODES[code];
    });
  }
  if (!province && city) province = provinceOfCity(city);

  return { city, province };
}