// The 2027 dates a newcomer actually has to act on. Every entry carries the
// official page it came from: nothing is listed without a source, and a date that
// could not be confirmed from one is simply left out.
export const DEADLINE_CATEGORIES = [
  { id: 'immigration', label: 'Immigration' },
  { id: 'tax', label: 'Tax' },
  { id: 'school', label: 'School' },
  { id: 'benefits', label: 'Benefits' },
  { id: 'housing', label: 'Housing' },
];

export const NEWCOMER_DEADLINES_2027 = [
  {
    id: 'ouac-2027',
    date: '2027-01-15',
    title: 'Ontario university applications: equal consideration closes',
    category: 'school',
    appliesTo: 'Students applying to Ontario universities for fall 2027',
    summary:
      'Applications received by this date are considered equally by the universities. Later applications are looked at only if space is left.',
    sourceLabel: 'Ontario Universities\u2019 Application Centre',
    sourceUrl: 'https://www.ouac.on.ca/guide/undergrad-dates/',
  },
  {
    id: 'rrsp-2027',
    date: '2027-03-01',
    title: 'RRSP contribution deadline for the 2026 tax year',
    category: 'tax',
    appliesTo: 'Anyone filing a 2026 Canadian tax return with RRSP room',
    summary:
      'Contributions made by this date can be deducted on your 2026 return. Money put in later counts for 2027.',
    sourceLabel: 'Canada Revenue Agency',
    sourceUrl:
      'https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/rrsps-related-plans/important-dates-rrsp-rrif-rdsp.html',
  },
  {
    id: 't1-filing-2027',
    date: '2027-04-30',
    title: '2026 income tax return and any balance owing',
    category: 'tax',
    appliesTo: 'Everyone who files a Canadian tax return, including newcomers who earned income in 2026',
    summary:
      'File your return and pay anything you owe by this date to avoid interest. Filing also keeps benefit payments such as the GST/HST credit and the Canada Child Benefit coming.',
    sourceLabel: 'Canada Revenue Agency',
    sourceUrl:
      'https://www.canada.ca/en/services/taxes/resources-for-small-and-medium-businesses/2026-tax-deadlines-canadian-businesses-self-employed-individuals.html',
  },
  {
    id: 'self-employed-2027',
    date: '2027-06-15',
    title: 'Filing deadline for self-employed people',
    category: 'tax',
    appliesTo: 'Self-employed people and their spouses or common-law partners',
    summary:
      'Your return can be filed up to this date, but any balance owing was still due on April 30, 2027.',
    sourceLabel: 'Canada Revenue Agency',
    sourceUrl:
      'https://www.canada.ca/en/services/taxes/resources-for-small-and-medium-businesses/2026-tax-deadlines-canadian-businesses-self-employed-individuals.html',
  },
  {
    id: 'ccb-2027',
    date: '2027-07-20',
    title: 'Canada Child Benefit recalculated: first payment of the new year',
    category: 'benefits',
    appliesTo: 'Families with children under 18 who receive the Canada Child Benefit',
    summary:
      'The July payment starts the new benefit year, worked out from the tax return you filed for 2026, so filing on time matters.',
    sourceLabel: 'Canada Revenue Agency',
    sourceUrl:
      'https://www.canada.ca/en/revenue-agency/services/child-family-benefits/canada-child-benefit-overview.html',
  },
  {
    id: 'resp-cesg-2027',
    date: '2027-12-31',
    title: 'Last day to contribute to an RESP for the 2027 grant year',
    category: 'benefits',
    appliesTo: 'Families saving for a child\u2019s education in a Registered Education Savings Plan',
    summary:
      'Contributions made by the end of the year are the ones the Canada Education Savings Grant is paid on for 2027.',
    sourceLabel: 'Canada Revenue Agency',
    sourceUrl:
      'https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/registered-education-savings-plans-resps.html',
  },
];

// An all-day entry in Google Calendar, built from the date the source gives.
export function deadlineCalendarUrl(item) {
  const start = String(item?.date || '').replace(/-/g, '');
  if (start.length !== 8) return null;
  const next = new Date(`${item.date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const end = next.toISOString().slice(0, 10).replace(/-/g, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: item.title,
    dates: `${start}/${end}`,
    details: `${item.summary}\n\nApplies to: ${item.appliesTo}\nSource: ${item.sourceUrl}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}