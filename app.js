const $ = selector => document.querySelector(selector);
const loaded = loadData();
let data = loaded.data;

// ---------- Helpers ----------

// Builds an element. Text is always added as text nodes, so task content can't inject HTML.
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (name.startsWith('on')) el.addEventListener(name.slice(2), value);
    else if (name === 'value') el.value = value;
    else el.setAttribute(name, value === true ? '' : value);
  }
  el.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
  return el;
}

function select(options, value, props = {}) {
  const el = h('select', props, options.map(([v, label]) => h('option', { value: v }, label)));
  el.value = value;
  return el;
}

function notify(message) {
  $('#notice').textContent = message || '';
  $('#notice').hidden = !message;
}

const formatDate = iso => parseISO(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const sum = tasks => tasks.reduce((total, t) => total + t.points, 0);
const isOverdue = t => t.status !== 'done' && t.due !== '' && t.due < toISO(new Date());
const isBlocked = t => t.status !== 'done' && t.blocked;
const projectOf = t => data.projects.find(p => p.id === t.projectId);
const activeSprint = () => data.sprints.find(s => s.state === 'active');
const plannedSprints = () => data.sprints.filter(s => s.state === 'planned').sort((a, b) => a.start.localeCompare(b.start));
const byUrgency = (a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) ||
  (a.due || '9999').localeCompare(b.due || '9999');

function commit(message) {
  const saved = saveData(data);
  notify(saved ? message : 'Your change could not be saved in this browser. Export JSON to keep a copy.');
  render();
}

// ---------- Filters ----------

function visibleTasks() {
  const search = $('#f-search').value.trim().toLowerCase();
  const project = $('#f-project').value;
  const assignee = $('#f-assignee').value;
  const priority = $('#f-priority').value;
  return data.tasks.filter(t =>
    (!search || `${t.id} ${t.title}`.toLowerCase().includes(search)) &&
    (!project || t.projectId === project) &&
    (!assignee || (assignee === 'unassigned' ? !t.assignee : `name:${t.assignee}` === assignee)) &&
    (!priority || t.priority === priority));
}

const assignees = () => [...new Set(data.tasks.map(t => t.assignee).filter(Boolean))].sort();

function renderFilters() {
  const fill = (el, options) => {
    const current = el.value;
    el.replaceChildren(...options.map(([v, label]) => h('option', { value: v }, label)));
    el.value = options.some(([v]) => v === current) ? current : '';
  };
  fill($('#f-project'), [['', 'All projects'], ...data.projects.map(p => [p.id, p.name])]);
  fill($('#f-assignee'), [['', 'Everyone'], ['unassigned', 'Unassigned'], ...assignees().map(a => [`name:${a}`, a])]);
  fill($('#f-priority'), [['', 'All priorities'], ...PRIORITIES.map(p => [p, p])]);
}

// ---------- Views ----------

const flags = t => [
  isBlocked(t) && h('span', { class: 'flag blocked', title: t.blockedReason }, '⛔ Blocked'),
  isOverdue(t) && h('span', { class: 'flag overdue' }, '⏰ Overdue')
];

const titleButton = t => h('button', { class: 'link', 'data-key': `open-${t.id}`, onclick: () => openTask(t) }, t.title);
const priorityTag = t => h('span', { class: `priority ${t.priority.toLowerCase()}` }, t.priority);

function sprintProgress(tasks) {
  const done = sum(tasks.filter(t => t.status === 'done'));
  return `${done} of ${sum(tasks)} points done`;
}

function sprintTiming(sprint) {
  const days = Math.round((parseISO(sprint.end) - parseISO(toISO(new Date()))) / 864e5);
  if (days < 0) return `ended ${plural(-days, 'day')} ago`;
  return days === 0 ? 'ends today' : `${plural(days, 'day')} left`;
}

function boardView() {
  const sprint = activeSprint();
  if (!sprint) {
    return h('div', { class: 'empty' }, h('h2', {}, 'No active sprint'),
      h('p', {}, 'Start a planned sprint from the ', h('a', { href: '#backlog' }, 'backlog'), ' to see its tasks here.'));
  }
  const tasks = visibleTasks().filter(t => t.sprintId === sprint.id);

  const card = t => h('article', {
    class: 'card', draggable: 'true',
    ondragstart: e => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; }
  },
  h('div', { class: 'row muted' }, h('span', {}, t.id), h('span', {}, plural(t.points, 'pt'))),
  titleButton(t),
  h('div', { class: 'row wrap' }, priorityTag(t), flags(t)),
  h('div', { class: 'row muted' }, h('span', {}, t.assignee || 'Unassigned'), t.due && h('span', {}, `Due ${formatDate(t.due)}`)));

  const column = ([status, label]) => {
    const items = tasks.filter(t => t.status === status).sort(byUrgency);
    const el = h('section', {
      class: 'column', 'aria-label': label,
      ondragover: e => { e.preventDefault(); el.classList.add('over'); },
      ondragleave: e => { if (!el.contains(e.relatedTarget)) el.classList.remove('over'); },
      ondrop: e => {
        e.preventDefault();
        el.classList.remove('over');
        const task = data.tasks.find(t => t.id === e.dataTransfer.getData('text/plain'));
        if (!task || task.status === status) return;
        task.status = status;
        commit(`${task.id} moved to ${label}.`);
      }
    }, h('h3', {}, label, ' ', h('span', { class: 'count' }, items.length)),
    items.length ? items.map(card) : h('p', { class: 'muted' }, 'No tasks'));
    return el;
  };

  return h('div', {},
    h('div', { class: 'heading' }, h('h2', {}, sprint.name),
      h('p', { class: 'muted' }, `${formatDate(sprint.start)} – ${formatDate(sprint.end)} · ${sprintTiming(sprint)} · ${sprintProgress(tasks)}`)),
    h('div', { class: 'board' }, Object.entries(STATUSES).map(column)));
}

function backlogView() {
  const tasks = visibleTasks();
  const openSprints = [activeSprint(), ...plannedSprints()].filter(Boolean);
  const moveOptions = [['', 'Backlog'], ...openSprints.map(s => [s.id, s.name])];

  const row = (t, movable) => h('tr', {},
    h('td', { class: 'muted nowrap' }, t.id),
    h('td', { class: 'grow' }, titleButton(t), ' ', flags(t)),
    h('td', {}, STATUSES[t.status]),
    h('td', {}, priorityTag(t)),
    h('td', {}, t.assignee || 'Unassigned'),
    h('td', { class: 'num' }, t.points),
    h('td', {}, movable ? select(moveOptions, t.sprintId || '', {
      'aria-label': `Sprint for ${t.id}`, 'data-key': `move-${t.id}`,
      onchange: e => {
        t.sprintId = e.target.value || null;
        commit(`${t.id} moved to ${e.target.selectedOptions[0].text}.`);
      }
    }) : null));

  const table = (items, movable = true) => items.length
    ? h('div', { class: 'scroll' }, h('table', {},
      h('thead', {}, h('tr', {}, ['ID', 'Task', 'Status', 'Priority', 'Assignee', 'Points', movable ? 'Sprint' : ''].map(c => h('th', {}, c)))),
      h('tbody', {}, items.sort(byUrgency).map(t => row(t, movable)))))
    : h('p', { class: 'muted' }, 'No tasks');

  const section = sprint => {
    const items = tasks.filter(t => t.sprintId === sprint.id);
    const active = sprint.state === 'active';
    return h('section', { class: 'panel' },
      h('div', { class: 'heading' },
        h('h2', {}, sprint.name, active && h('span', { class: 'tag' }, 'Active')),
        h('p', { class: 'muted' }, `${formatDate(sprint.start)} – ${formatDate(sprint.end)} · ${sprintProgress(items)}`),
        active
          ? h('button', { onclick: () => completeSprint(sprint) }, 'Complete sprint')
          : h('button', {
            disabled: Boolean(activeSprint()), title: activeSprint() ? 'Complete the active sprint first' : null,
            onclick: () => { sprint.state = 'active'; commit(`${sprint.name} started.`); }
          }, 'Start sprint')),
      table(items));
  };

  const completed = data.sprints.filter(s => s.state === 'completed');
  return h('div', {},
    openSprints.map(section),
    h('section', { class: 'panel' },
      h('div', { class: 'heading' }, h('h2', {}, 'Backlog'),
        h('p', { class: 'muted' }, 'Tasks not assigned to a sprint'),
        h('button', { onclick: openSprint }, 'New sprint')),
      table(tasks.filter(t => t.sprintId === null))),
    completed.map(s => h('details', { class: 'panel' },
      h('summary', {}, `${s.name} (completed)`),
      table(tasks.filter(t => t.sprintId === s.id), false))));
}

function summaryView() {
  const tasks = visibleTasks();
  const sprint = activeSprint();
  const sprintTasks = sprint ? tasks.filter(t => t.sprintId === sprint.id) : [];
  const attention = tasks.filter(t => isBlocked(t) || isOverdue(t)).sort(byUrgency);

  const tile = (label, value, note) => h('div', { class: 'tile' },
    h('span', { class: 'muted' }, label), h('strong', {}, value), h('span', { class: 'muted' }, note));

  const projectRow = p => {
    const items = tasks.filter(t => t.projectId === p.id);
    const done = items.filter(t => t.status === 'done').length;
    const percent = items.length ? Math.round(done / items.length * 100) : 0;
    return h('tr', {},
      h('td', { class: 'grow' }, p.name),
      h('td', {}, h('div', { class: 'progress' },
        h('div', { class: 'track', 'aria-hidden': 'true' }, h('div', { style: `width:${percent}%` })),
        h('span', {}, `${done} of ${items.length} tasks (${percent}%)`))),
      h('td', { class: 'num' }, items.filter(isBlocked).length),
      h('td', { class: 'num' }, items.filter(isOverdue).length));
  };
  const shownProjects = data.projects.filter(p => !$('#f-project').value || p.id === $('#f-project').value);

  return h('div', {},
    h('div', { class: 'tiles' },
      tile('Sprint points done', sprint ? `${sum(sprintTasks.filter(t => t.status === 'done'))} / ${sum(sprintTasks)}` : '–',
        sprint ? `${sprint.name}, ${sprintTiming(sprint)}` : 'No active sprint'),
      tile('Open tasks', tasks.filter(t => t.status !== 'done').length, 'All sprints and backlog'),
      tile('Blocked', tasks.filter(isBlocked).length, 'Open tasks marked blocked'),
      tile('Overdue', tasks.filter(isOverdue).length, 'Open tasks past their due date')),
    h('section', { class: 'panel' }, h('div', { class: 'heading' }, h('h2', {}, 'Projects')),
      h('div', { class: 'scroll' }, h('table', {},
        h('thead', {}, h('tr', {}, ['Project', 'Completed', 'Blocked', 'Overdue'].map(c => h('th', {}, c)))),
        h('tbody', {}, shownProjects.map(projectRow))))),
    h('section', { class: 'panel' }, h('div', { class: 'heading' }, h('h2', {}, 'Needs attention')),
      attention.length ? h('ul', { class: 'attention' }, attention.map(t => h('li', {},
        h('div', { class: 'row wrap' }, h('span', { class: 'muted' }, t.id), titleButton(t), priorityTag(t), flags(t)),
        h('p', { class: 'muted' }, [projectOf(t).name, t.assignee || 'Unassigned', t.due && `due ${formatDate(t.due)}`, isBlocked(t) && t.blockedReason].filter(Boolean).join(' · ')))))
        : h('p', { class: 'muted' }, 'Nothing is blocked or overdue.')));
}

const VIEWS = { board: boardView, backlog: backlogView, summary: summaryView };

function render() {
  const name = Object.hasOwn(VIEWS, location.hash.slice(1)) ? location.hash.slice(1) : 'board';
  const focusKey = document.activeElement.dataset.key;
  renderFilters();
  $('#view').replaceChildren(VIEWS[name]());
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === `#${name}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  // Rebuilding the view drops keyboard focus, so put it back.
  if (focusKey) document.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)?.focus();
}

// ---------- Forms ----------

const field = (label, control) => h('label', {}, label, control);

// onSubmit returns an error message to keep the dialog open.
function openForm(title, fields, onSubmit, extraButton) {
  const dialog = $('#dialog');
  const error = h('p', { class: 'error', role: 'alert' });
  const form = h('form', {
    onsubmit: e => {
      e.preventDefault();
      const message = onSubmit(Object.fromEntries(new FormData(form)));
      if (message) error.textContent = message;
      else dialog.close();
    }
  }, h('h2', {}, title), h('div', { class: 'fields' }, fields), error,
  h('div', { class: 'row' }, extraButton || h('span'),
    h('div', { class: 'row' },
      h('button', { type: 'button', onclick: () => dialog.close() }, 'Cancel'),
      h('button', { class: 'primary' }, 'Save'))));
  dialog.replaceChildren(form);
  dialog.showModal();
}

function openTask(task) {
  const sprint = location.hash === '#backlog' || location.hash === '#summary' ? null : activeSprint();
  const t = task || {
    projectId: $('#f-project').value || data.projects[0].id, sprintId: sprint ? sprint.id : null,
    title: '', description: '', status: 'todo', priority: 'Medium', points: 1, assignee: '', due: '', blocked: false, blockedReason: ''
  };
  const sprintOptions = data.sprints.filter(s => s.state !== 'completed' || s.id === t.sprintId).map(s => [s.id, s.name]);

  openForm(task ? `Edit ${t.id}` : 'New task', [
    h('label', { class: 'wide' }, 'Title', h('input', { name: 'title', value: t.title, required: true, maxlength: 120 })),
    h('label', { class: 'wide' }, 'Description', h('textarea', { name: 'description', rows: 3, value: t.description })),
    // The project is part of the task ID, so it can't change after creation.
    field('Project', select(data.projects.map(p => [p.id, p.name]), t.projectId, { name: 'projectId', disabled: Boolean(task) })),
    field('Sprint', select([['', 'Backlog'], ...sprintOptions], t.sprintId || '', { name: 'sprintId' })),
    field('Status', select(Object.entries(STATUSES), t.status, { name: 'status' })),
    field('Priority', select(PRIORITIES.map(p => [p, p]), t.priority, { name: 'priority' })),
    field('Assignee', h('input', { name: 'assignee', value: t.assignee, list: 'people', maxlength: 60 })),
    h('datalist', { id: 'people' }, assignees().map(a => h('option', { value: a }))),
    field('Points', h('input', { name: 'points', type: 'number', min: 0, max: 100, required: true, value: t.points })),
    field('Due date', h('input', { name: 'due', type: 'date', value: t.due })),
    h('label', { class: 'check' }, h('input', { name: 'blocked', type: 'checkbox', checked: t.blocked }), 'Blocked'),
    h('label', { class: 'wide' }, 'Blocked reason', h('input', { name: 'blockedReason', value: t.blockedReason, maxlength: 200 }))
  ], values => {
    const title = values.title.trim();
    if (!title) return 'Enter a title.';
    const updated = {
      title, description: values.description.trim(), sprintId: values.sprintId || null, status: values.status,
      priority: values.priority, assignee: values.assignee.trim(), points: Number(values.points), due: values.due,
      blocked: values.blocked === 'on', blockedReason: values.blocked === 'on' ? values.blockedReason.trim() : ''
    };
    // An unfinished task in a completed sprint would never show on the board.
    const target = data.sprints.find(s => s.id === updated.sprintId);
    if (target && target.state === 'completed' && updated.status !== 'done') updated.sprintId = null;

    if (task) {
      Object.assign(task, updated);
      commit(`${task.id} updated.`);
    } else {
      const project = data.projects.find(p => p.id === values.projectId);
      const id = `${project.key}-${project.nextNumber++}`;
      data.tasks.push({ id, projectId: project.id, ...updated });
      commit(`${id} created.`);
    }
  }, task && h('button', {
    type: 'button', class: 'danger',
    onclick: () => {
      if (!confirm(`Delete ${task.id}? This can't be undone.`)) return;
      data.tasks = data.tasks.filter(x => x !== task);
      $('#dialog').close();
      commit(`${task.id} deleted.`);
    }
  }, 'Delete task'));
}

function openSprint() {
  const lastEnd = data.sprints.map(s => s.end).sort().pop();
  const start = lastEnd ? addDays(lastEnd, 1) : toISO(new Date());
  openForm('New sprint', [
    h('label', { class: 'wide' }, 'Name', h('input', { name: 'name', required: true, maxlength: 60, value: `Sprint ${data.sprints.length + 1}` })),
    field('Start date', h('input', { name: 'start', type: 'date', required: true, value: start })),
    field('End date', h('input', { name: 'end', type: 'date', required: true, value: addDays(start, 13) }))
  ], values => {
    if (!values.name.trim()) return 'Enter a name.';
    if (values.end < values.start) return 'The end date must be on or after the start date.';
    data.sprints.push({ id: `s${Date.now()}`, name: values.name.trim(), start: values.start, end: values.end, state: 'planned' });
    commit(`${values.name.trim()} created.`);
  });
}

function openProject() {
  openForm('New project', [
    h('label', { class: 'wide' }, 'Name', h('input', { name: 'name', required: true, maxlength: 80 })),
    field('Key (2–5 letters, used in task IDs)', h('input', { name: 'key', required: true, pattern: '[A-Za-z]{2,5}', maxlength: 5 }))
  ], values => {
    const key = values.key.toUpperCase();
    if (!values.name.trim()) return 'Enter a name.';
    if (data.projects.some(p => p.key === key)) return `The key ${key} is already used.`;
    data.projects.push({ id: `p${Date.now()}`, key, name: values.name.trim(), nextNumber: 1 });
    commit(`${values.name.trim()} created.`);
  });
}

function completeSprint(sprint) {
  const unfinished = data.tasks.filter(t => t.sprintId === sprint.id && t.status !== 'done');
  const next = plannedSprints()[0];
  const destination = next ? next.name : 'the backlog';
  const carry = unfinished.length ? ` ${plural(unfinished.length, 'unfinished task')} will move to ${destination}.` : '';
  if (!confirm(`Complete ${sprint.name}?${carry}`)) return;
  unfinished.forEach(t => { t.sprintId = next ? next.id : null; });
  sprint.state = 'completed';
  commit(`${sprint.name} completed.${carry.replace('will move', 'moved')}`);
}

// ---------- Page controls ----------

$('#new-task').addEventListener('click', () => openTask());
$('#new-project').addEventListener('click', openProject);
document.querySelector('.menu').addEventListener('click', e => {
  if (e.target.tagName === 'BUTTON') e.currentTarget.open = false;
});

$('#reset').addEventListener('click', () => {
  if (!confirm('Replace everything on this board with the sample data?')) return;
  data = createSampleData();
  $('#filters').reset();
  commit('Demo data restored.');
});

$('#export').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  h('a', { href: url, download: `delivery-board-${toISO(new Date())}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$('#import').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const imported = checkData(JSON.parse(await file.text()));
    if (!confirm('Replace everything on this board with the imported file?')) return;
    data = imported;
    $('#filters').reset();
    commit(`Imported ${plural(data.tasks.length, 'task')}.`);
  } catch (error) {
    notify(`Import failed: ${error instanceof SyntaxError ? 'the file is not valid JSON.' : error.message}`);
  }
});

$('#filters').addEventListener('input', render);
$('#filters').addEventListener('submit', e => e.preventDefault());
$('#filters').addEventListener('reset', () => setTimeout(render)); // fields clear after this event
window.addEventListener('hashchange', () => { notify(''); render(); });
// Another tab saved a change: reload so this tab can't overwrite it.
window.addEventListener('storage', e => { if (e.key === STORAGE_KEY) location.reload(); });

notify(loaded.warning);
render();
