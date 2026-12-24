// Fictional demo data. Dates are calculated from the current week, so the demo
// always opens in the middle of an active sprint.

function toISO(date) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(iso, days) {
  const date = parseISO(iso);
  date.setDate(date.getDate() + days);
  return toISO(date);
}

function createSampleData() {
  const today = toISO(new Date());
  const daysSinceMonday = (parseISO(today).getDay() + 6) % 7;
  const start = addDays(today, -daysSinceMonday - 7); // Monday of last week

  const projects = [
    { id: 'p1', key: 'MSC', name: 'Maple Street Clinic Fit-Out' },
    { id: 'p2', key: 'EPW', name: 'Elm Park Warehouse Expansion' },
    { id: 'p3', key: 'SPR', name: 'Subcontractor Portal Rollout' }
  ];
  const sprints = [
    { id: 's1', name: 'Sprint 1', start, end: addDays(start, 13), state: 'active' },
    { id: 's2', name: 'Sprint 2', start: addDays(start, 14), end: addDays(start, 27), state: 'planned' }
  ];

  // project, sprint, status, priority, points, assignee, due (days from sprint start), title, description, blocked reason
  const rows = [
    ['p1', 's1', 'done', 'High', 3, 'Maya Torres', 3, 'Confirm final exam room layout', 'Clinic lead signs off on the 12-room layout.'],
    ['p1', 's1', 'progress', 'Critical', 5, 'Maya Torres', 4, 'Submit building permit package', 'Drawings, code summary and application form.', 'Waiting for the stamped structural drawings.'],
    ['p1', 's1', 'review', 'High', 3, 'Devon Reed', 13, 'Review mechanical shop drawings', 'Check duct routing against the ceiling plan.'],
    ['p1', 's1', 'todo', 'Medium', 2, 'Priya Nair', 13, 'Order long-lead air handling unit', 'Quoted lead time is 14 weeks.'],
    ['p1', 's2', 'todo', 'High', 5, 'Devon Reed', 20, 'Coordinate medical gas inspection', 'Book the inspector and agree the test plan.'],
    ['p1', 's2', 'todo', 'Medium', 3, 'Priya Nair', 24, 'Issue flooring purchase order', 'Three bids received.'],
    ['p1', null, 'todo', 'Low', 2, '', null, 'Draft move-in checklist', 'Furniture, IT, signage and keys.'],
    ['p2', 's1', 'done', 'High', 5, 'Sam Okafor', 2, 'Complete geotechnical survey', 'Eight borings across the expansion area.'],
    ['p2', 's1', 'done', 'Medium', 2, 'Priya Nair', 5, 'Compare steel supplier bids', 'Score price, lead time and references.'],
    ['p2', 's1', 'progress', 'High', 5, 'Sam Okafor', 13, 'Finalize foundation design', 'Update footing sizes from the survey results.'],
    ['p2', 's1', 'todo', 'High', 3, 'Devon Reed', 5, 'Publish site safety plan', 'Covers crane operations and truck traffic.'],
    ['p2', 's2', 'todo', 'Critical', 5, 'Sam Okafor', 18, 'Schedule foundation pour', 'Confirm the concrete supplier and weather window.'],
    ['p2', 's2', 'todo', 'Medium', 3, 'Maya Torres', 25, 'Plan loading dock phasing', 'Keep four docks open during construction.'],
    ['p2', null, 'todo', 'Low', 1, '', null, 'Price LED lighting upgrade', 'Optional scope; needs a payback estimate.'],
    ['p3', 's1', 'done', 'Critical', 5, 'Lena Fischer', 4, 'Set up single sign-on', 'Subcontractors use their existing company accounts.'],
    ['p3', 's1', 'progress', 'High', 3, 'Lena Fischer', 13, 'Build insurance certificate upload', 'Accept PDFs and record the expiry date.'],
    ['p3', 's1', 'review', 'Medium', 2, 'Theo Grant', 13, 'Write onboarding guide', 'One page with screenshots.'],
    ['p3', 's2', 'todo', 'High', 5, 'Theo Grant', 22, 'Run pilot with five subcontractors', 'Collect feedback on sign-in and uploads.', 'Pilot agreements are not signed yet.'],
    ['p3', null, 'todo', 'Medium', 3, 'Lena Fischer', null, 'Add expiry reminders', 'Remind subcontractors 30 days before a certificate expires.'],
    ['p3', null, 'todo', 'Low', 2, '', null, 'Add Spanish translation', 'Start with the onboarding pages.']
  ];

  const counts = {};
  const tasks = rows.map(([projectId, sprintId, status, priority, points, assignee, due, title, description, blockedReason]) => {
    counts[projectId] = (counts[projectId] || 0) + 1;
    const key = projects.find(p => p.id === projectId).key;
    return {
      id: `${key}-${counts[projectId]}`, projectId, sprintId, status, priority, points, assignee,
      due: due === null ? '' : addDays(start, due),
      title, description, blocked: Boolean(blockedReason), blockedReason: blockedReason || ''
    };
  });
  projects.forEach(p => { p.nextNumber = counts[p.id] + 1; });
  return { version: 1, projects, sprints, tasks };
}
