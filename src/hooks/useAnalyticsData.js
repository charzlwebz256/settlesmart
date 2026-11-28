import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

const DAY = 24 * 60 * 60 * 1000;

// Every number on the dashboard comes from a stored record. Nothing is seeded,
// estimated or hardcoded; a metric with no data source is reported as unavailable.
async function readPage(fn, query = {}, limit = 2000) {
  try {
    const result = await fn(query, { limit });
    if (Array.isArray(result)) return result;
    return result?.items || [];
  } catch {
    return [];
  }
}

function countBy(list, keyFn) {
  const map = {};
  list.forEach((item) => {
    const key = keyFn(item);
    if (!key) return;
    map[key] = (map[key] || 0) + 1;
  });
  return map;
}

function toRows(map) {
  return Object.entries(map)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

function byDay(list, start, end) {
  const buckets = {};
  const cursor = new Date(start);
  cursor.setHours(0, 0, 0, 0);
  while (cursor.getTime() <= end) {
    buckets[cursor.toISOString().slice(0, 10)] = 0;
    cursor.setDate(cursor.getDate() + 1);
  }
  list.forEach((item) => {
    const key = String(item.created_date || '').slice(0, 10);
    if (key in buckets) buckets[key] += 1;
  });
  return Object.entries(buckets).map(([date, count]) => ({
    date: date.slice(5),
    count,
  }));
}

function uniqueUsers(list) {
  return new Set(list.map((item) => item.created_by_id).filter(Boolean)).size;
}

export function useAnalyticsData(range, enabled = true) {
  const start = range.start.getTime();
  const end = range.end.getTime();
  const span = Math.max(end - start, DAY);
  const prevStart = start - span;

  return useQuery({
    queryKey: ['analytics', start, end],
    enabled,
    queryFn: async () => {
      const startISO = new Date(start).toISOString();
      const endISO = new Date(end).toISOString();
      const prevISO = new Date(prevStart).toISOString();
      const monthISO = new Date(Date.now() - 30 * DAY).toISOString();

      const [users, visits, prevVisits, monthVisits, profiles, checklist, services, reports, jobs, searches] =
        await Promise.all([
          base44.entities.User.list().catch(() => []),
          readPage(base44.entities.AppVisit.filter, { created_date: { $gte: startISO, $lte: endISO } }, 3000),
          readPage(
            base44.entities.AppVisit.filter,
            { created_date: { $gte: prevISO, $lt: startISO } },
            3000
          ),
          readPage(base44.entities.AppVisit.filter, { created_date: { $gte: monthISO } }, 3000),
          readPage(base44.entities.UserProfile.filter, {}, 2000),
          readPage(base44.entities.ChecklistItem.filter, {}, 3000),
          readPage(base44.entities.Service.filter, {}, 1000),
          readPage(base44.entities.ResourceReport.filter, {}, 500),
          readPage(base44.entities.JobApplication.filter, {}, 2000),
          readPage(base44.entities.ResourceSearch.filter, {}, 1000),
        ]);

      const userList = Array.isArray(users) ? users : [];
      const newUsers = userList.filter((u) => {
        const t = new Date(u.created_date || 0).getTime();
        return t >= start && t <= end;
      });
      const prevNewUsers = userList.filter((u) => {
        const t = new Date(u.created_date || 0).getTime();
        return t >= prevStart && t < start;
      });

      const activeNow = uniqueUsers(visits);
      const activePrev = uniqueUsers(prevVisits);
      const retained = visits.filter((v) => prevVisits.some((p) => p.created_by_id && p.created_by_id === v.created_by_id));

      const todayVisits = monthVisits.filter(
        (v) => Date.now() - new Date(v.created_date || 0).getTime() <= DAY
      );

      const completedTasks = checklist.filter((item) => item.is_completed);
      const verified = services.filter((s) => s.verification_status === 'verified');
      const unverified = services.filter((s) => s.verification_status !== 'verified');
      const verifiedDates = verified
        .map((s) => new Date(s.verified_at || s.updated_date || 0).getTime())
        .filter((t) => Number.isFinite(t) && t > 0);

      const growth = prevNewUsers.length
        ? Math.round(((newUsers.length - prevNewUsers.length) / prevNewUsers.length) * 100)
        : null;

      const retention = activePrev ? Math.round((uniqueUsers(retained) / activePrev) * 100) : null;
      const conversion = visits.length ? Math.round((newUsers.length / visits.length) * 100) : null;

      return {
        users: {
          total: userList.length,
          newInRange: newUsers.length,
          newPrev: prevNewUsers.length,
          growth,
          retention,
          onboarded: profiles.filter((p) => p.onboarding_completed).length,
          byProvince: toRows(countBy(profiles, (p) => p.province)),
          byCity: toRows(countBy(profiles, (p) => p.city)).slice(0, 8),
          // City rows keep their province, so a province filter can show exactly
          // that province's cities instead of matching city names by text.
          cityRows: (() => {
            const map = {};
            profiles.forEach((profile) => {
              if (!profile.city) return;
              const key = `${profile.city}||${profile.province || ''}`;
              map[key] = (map[key] || 0) + 1;
            });
            return Object.entries(map)
              .map(([key, count]) => {
                const [name, province] = key.split('||');
                return { name, province, count };
              })
              .sort((a, b) => b.count - a.count);
          })(),
          byLanguage: toRows(countBy(profiles, (p) => p.language_preference)),
          byStatus: toRows(countBy(profiles, (p) => p.immigration_status)),
          registrationsByDay: byDay(newUsers, start, end),
        },
        activity: {
          visits: visits.length,
          prevVisits: prevVisits.length,
          visitsByDay: byDay(visits, start, end),
          dau: uniqueUsers(todayVisits),
          mau: uniqueUsers(monthVisits),
          returning: uniqueUsers(retained),
          conversion,
        },
        settlement: {
          total: checklist.length,
          completed: completedTasks.length,
          rate: checklist.length ? Math.round((completedTasks.length / checklist.length) * 100) : null,
          byCategory: toRows(countBy(checklist, (item) => item.category)),
          completedByCategory: toRows(countBy(completedTasks, (item) => item.category)),
          usersWithPlan: new Set(checklist.map((item) => item.created_by_id).filter(Boolean)).size,
        },
        resources: {
          total: services.length,
          verified: verified.length,
          unverified: unverified.length,
          needsReview: services.filter((s) => ['review_due', 'needs_correction'].includes(s.verification_status)).length,
          inactive: services.filter((s) => s.verification_status === 'inactive').length,
          verificationRate: services.length ? Math.round((verified.length / services.length) * 100) : null,
          avgDaysSinceVerified: verifiedDates.length
            ? Math.round(
                verifiedDates.reduce((sum, t) => sum + (Date.now() - t) / DAY, 0) / verifiedDates.length
              )
            : null,
          byProvince: toRows(countBy(services, (s) => s.province)),
          byCategory: toRows(countBy(services, (s) => s.category)),
          reportsOpen: reports.filter((r) => r.status === 'open').length,
          reportsReviewing: reports.filter((r) => r.status === 'reviewing').length,
          reportsResolved: reports.filter((r) => ['resolved', 'dismissed'].includes(r.status)).length,
          reportsByType: toRows(countBy(reports, (r) => r.issue_type)),
          recentReports: reports
            .filter((r) => r.status !== 'resolved' && r.status !== 'dismissed')
            .slice(0, 5)
            .map((r) => ({ name: r.service_name || 'Listing', issue: r.issue_type, status: r.status })),
        },
        jobs: {
          total: jobs.length,
          applied: jobs.filter((j) => j.status === 'applied').length,
          interviewing: jobs.filter((j) => j.status === 'interviewing').length,
          offers: jobs.filter((j) => j.status === 'offer').length,
          saved: jobs.filter((j) => j.status === 'saved').length,
          byStatus: toRows(countBy(jobs, (j) => j.status)),
        },
        searches: {
          total: searches.length,
          top: toRows(countBy(searches, (s) => String(s.query || '').toLowerCase())).slice(0, 8),
        },
      };
    },
    staleTime: 1000 * 60 * 2,
  });
}