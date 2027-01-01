import { sites } from './records.js';
import { lookup, parseRoute, routeFor, transition } from './catalog.js';
import { drawSite } from './illustration.js';
import { createViewer } from './model.js';

const $ = (id) => document.getElementById(id);
const lite = new URLSearchParams(location.search).has('lite');
let state = parseRoute(location.search);
const select = (id) => dispatch({ type: 'record', id });
const updateModel = createViewer(select, lite);

function dispatch(action) {
  const next = transition(state, action);
  if (next === state) return;
  history.pushState(null, '', routeFor(location.href, next));
  display(next);
}
function element(tag, text, style) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (style) el.className = style;
  return el;
}

function showSite(group) {
  $('sequenceType').textContent = group.label;
  $('sequenceTitle').textContent = group.heading;
  $('sequenceNote').textContent = group.note;
  $('credit').textContent = 'Michelle Wu, ' + group.credit;
  $('steps').replaceChildren(
    ...group.records.map(({ id, title }) => {
      const button = document.createElement('button');
      button.append(element('small', id), title);
      button.onclick = () => select(id);
      return button;
    }),
  );
}

function showRecord({ site, index, record }) {
  drawSite($('detail'), site, index);
  $('sourceType').textContent = record.id + ' / MODEL DETAIL';
  $('recordTitle').textContent = record.title;
  $('observation').textContent = record.observation;
  $('reading').textContent = record.interpretation;
  $('limit').textContent = record.limit;
  [...$('steps').children].forEach((button, i) => button.setAttribute('aria-pressed', i === index));
}

function showNotes(site, view) {
  const intro = element(
    'p',
    view === 'notes'
      ? 'Compare the model details with observations from my field notes.'
      : 'Follow questions about dwelling, devotion, and gathering. Select a record to locate it in the model.',
  );
  const cards = document.createElement('div');
  cards.className = 'archive-cards';
  sites[site].records.forEach((rec, index) => {
    const card = document.createElement('article');
    const media = document.createElement('canvas');
    media.width = 720;
    media.height = 396;
    media.setAttribute('aria-hidden', 'true');
    drawSite(media, site, index);
    const body = document.createElement('div');
    const jump = element('button', 'Locate in model →');
    jump.onclick = () => {
      select(rec.id);
      $('steps').children[index].focus({ preventScroll: true });
      $('spatial-view').scrollIntoView({ block: 'nearest' });
    };
    body.append(
      element('p', rec.id, 'eyebrow'),
      element('h2', view === 'notes' ? rec.title : rec.question),
      element('p', rec.observation),
      element('p', 'Interpretation — ' + rec.interpretation),
      element('p', 'Evidence limit — ' + rec.limit, 'evidence-limit'),
      jump,
    );
    card.append(media, body);
    cards.append(card);
  });
  $('alt-view').replaceChildren(intro, cards);
}

let renderedSite;
function display(next) {
  state = next;
  const selection = lookup(state.id);
  const { site, record } = selection;
  if (renderedSite !== site) {
    showSite(sites[site]);
    renderedSite = site;
  }
  const model = state.view === 'model';
  $('spatial-view').hidden = !model;
  $('alt-view').hidden = model;
  document.querySelector('.sequence').hidden = !model;
  for (const button of document.querySelectorAll('[data-site]'))
    button.setAttribute('aria-pressed', button.dataset.site === site);
  for (const button of document.querySelectorAll('[data-view]'))
    button.setAttribute('aria-pressed', button.dataset.view === state.view);
  if (model) showRecord(selection);
  else showNotes(site, state.view);
  updateModel(selection, model);
  document.title = record.title + ' · Beyond the Image';
  $('share').textContent = 'Copy link';
}
for (const button of document.querySelectorAll('[data-site]'))
  button.onclick = () => dispatch({ type: 'site', site: button.dataset.site });
for (const button of document.querySelectorAll('[data-view]'))
  button.onclick = () => dispatch({ type: 'view', view: button.dataset.view });
$('share').onclick = async () => {
  const url = routeFor(location.href, state).href;
  try {
    await navigator.clipboard.writeText(url);
    if (url === routeFor(location.href, state).href) $('share').textContent = 'Copied ✓';
  } catch {
    window.prompt('Copy this link', url);
  }
};
window.addEventListener('popstate', () => display(parseRoute(location.search)));
display(state);
