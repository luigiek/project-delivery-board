// All reading, checking and writing of saved data happens here.

const STORAGE_KEY = 'project-delivery-board';
const STATUSES = { todo: 'To do', progress: 'In progress', review: 'In review', done: 'Done' };
const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];

// Throws an Error with a readable message if data can't be used by the app.
function checkData(data) {
  const need = (ok, message) => { if (!ok) throw new Error(message); };
  const text = v => typeof v === 'string';
  const isDate = v => text(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) && toISO(parseISO(v)) === v;
  const unique = list => new Set(list.map(x => x.id)).size === list.length;

  need(data && data.version === 1, 'This is not a Project Delivery Board file.');
  need([data.projects, data.sprints, data.tasks].every(Array.isArray), 'Projects, sprints or tasks are missing.');
  need([...data.projects, ...data.sprints, ...data.tasks].every(x => x && text(x.id) && x.id), 'An item has no ID.');
  need([data.projects, data.sprints, data.tasks].every(unique), 'Two items share the same ID.');
  need(data.projects.length > 0, 'At least one project is required.');
  data.projects.forEach(p => need(text(p.name) && text(p.key) && Number.isInteger(p.nextNumber), `Project ${p.id} is incomplete.`));
  data.sprints.forEach(s => need(text(s.name) && isDate(s.start) && isDate(s.end) && s.end >= s.start &&
    ['planned', 'active', 'completed'].includes(s.state), `Sprint ${s.id} is incomplete.`));
  need(data.sprints.filter(s => s.state === 'active').length <= 1, 'Only one sprint can be active.');
  data.tasks.forEach(t => need(
    text(t.title) && text(t.description) && text(t.assignee) && text(t.blockedReason) &&
    typeof t.blocked === 'boolean' && Object.hasOwn(STATUSES, t.status) && PRIORITIES.includes(t.priority) &&
    Number.isFinite(t.points) && t.points >= 0 && (t.due === '' || isDate(t.due)) &&
    data.projects.some(p => p.id === t.projectId) &&
    (t.sprintId === null || data.sprints.some(s => s.id === t.sprintId)), `Task ${t.id} has missing or invalid fields.`));
  return data;
}

// Returns { data, warning }. Falls back to the sample data on first open.
function loadData() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { data: checkData(JSON.parse(raw)) };
  } catch (error) {
    if (raw === null) return { data: createSampleData(), warning: 'This browser is blocking storage, so changes will be lost when you close the page.' };
    try { localStorage.setItem(`${STORAGE_KEY}-unreadable`, raw); } catch { /* storage is full; nothing more to do */ }
    return { data: createSampleData(), warning: `Your saved data could not be read, so the sample data is shown. A copy was kept in localStorage under "${STORAGE_KEY}-unreadable".` };
  }
  return { data: createSampleData() };
}

// Returns false if the browser refused to save.
function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
