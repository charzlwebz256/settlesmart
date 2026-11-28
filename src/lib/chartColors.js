// One fixed colour per province and territory, so a place keeps the same colour
// in every chart and the reader can follow it from one view to the next.
export const PROVINCE_COLORS = {
  'British Columbia': '#0ea5e9',
  Alberta: '#e11d48',
  Saskatchewan: '#f59e0b',
  Manitoba: '#8b5cf6',
  Ontario: '#279b84',
  Quebec: '#3b82f6',
  'New Brunswick': '#ec4899',
  'Nova Scotia': '#14b8a6',
  'Prince Edward Island': '#f97316',
  'Newfoundland and Labrador': '#6366f1',
  Yukon: '#84cc16',
  'Northwest Territories': '#06b6d4',
  Nunavut: '#a855f7',
  'Canada-wide': '#64748b',
};

export const CITY_PALETTE = [
  '#279b84',
  '#f59e0b',
  '#3b82f6',
  '#8b5cf6',
  '#e11d48',
  '#14b8a6',
  '#ec4899',
  '#84cc16',
  '#f97316',
  '#06b6d4',
  '#a855f7',
  '#64748b',
];

export function colorForName(name, index = 0) {
  const key = String(name || '').trim();
  if (PROVINCE_COLORS[key]) return PROVINCE_COLORS[key];
  const match = Object.keys(PROVINCE_COLORS).find(
    (province) => province.toLowerCase() === key.toLowerCase()
  );
  if (match) return PROVINCE_COLORS[match];
  return CITY_PALETTE[index % CITY_PALETTE.length];
}