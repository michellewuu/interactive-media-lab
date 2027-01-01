import { sites } from './records.js';

export function indexSites(data) {
  const entries = new Map();
  for (const [site, group] of Object.entries(data)) {
    if (!group.records?.length) throw new Error('Empty site: ' + site);
    group.records.forEach((record, index) => {
      const { id, position, framing } = record;
      if (!/^[A-Z]{2}-\d{2}$/.test(id) || entries.has(id))
        throw new Error('Invalid or duplicate ID: ' + id);
      for (const key of ['title', 'question', 'observation', 'interpretation', 'limit']) {
        if (typeof record[key] !== 'string' || !record[key].trim())
          throw new Error(id + ' missing ' + key);
      }
      if (!finiteVector(position, 3) || !finiteVector(framing, 4) || framing[3] <= 0)
        throw new Error(id + ' invalid geometry');
      entries.set(id, { site, index, record });
    });
  }
  return entries;
}

function finiteVector(value, length) {
  return Array.isArray(value) && value.length === length && value.every(Number.isFinite);
}

const catalog = indexSites(sites);
const views = new Set(['model', 'notes', 'practice']);
export const initial = { id: sites.yarchen.records[0].id, view: 'model' };
export const lookup = (id) => catalog.get(id);

export function parseRoute(search) {
  const params = new URLSearchParams(search);
  const id = params.get('record'),
    view = params.get('view');
  return { id: catalog.has(id) ? id : initial.id, view: views.has(view) ? view : initial.view };
}

export function routeFor(url, state) {
  const next = new URL(url);
  next.searchParams.set('record', state.id);
  next.searchParams.set('view', state.view);
  next.hash = '';
  return next;
}

// A record ID determines its site, so the UI can never show a record from a different site.
export function transition(state, action) {
  let { id, view } = state;
  switch (action.type) {
    case 'site':
      if (!Object.hasOwn(sites, action.site) || lookup(id).site === action.site) return state;
      id = sites[action.site].records[0].id;
      break;
    case 'view':
      if (!views.has(action.view)) return state;
      view = action.view;
      break;
    case 'record':
      if (!catalog.has(action.id)) return state;
      id = action.id;
      view = 'model';
      break;
    default:
      return state;
  }
  return state.id === id && state.view === view ? state : { id, view };
}
