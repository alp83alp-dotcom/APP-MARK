
const data = window.BOOKMARKS_DATA;
const categoriesEl = document.getElementById('categories');
const resultsEl = document.getElementById('results');
const searchInput = document.getElementById('searchInput');
const quickFiltersEl = document.getElementById('quickFilters');
const resultCountEl = document.getElementById('resultCount');
const expandToggle = document.getElementById('expandToggle');
const statsEl = document.getElementById('stats');
const installBtn = document.getElementById('installBtn');
const installHint = document.getElementById('installHint');

let deferredPrompt = null;
let activeFilter = 'Todos';
let expanded = false;
let activeFolderId = null;

function flattenBookmarks(node, acc = []) {
  if (!node) return acc;
  if (node.type === 'bookmark') acc.push(node);
  else (node.children || []).forEach(child => flattenBookmarks(child, acc));
  return acc;
}
function countFolders(node) {
  if (!node || node.type === 'bookmark') return 0;
  return 1 + (node.children || []).reduce((sum, child) => sum + countFolders(child), 0);
}
function countBookmarks(node) {
  if (!node) return 0;
  if (node.type === 'bookmark') return 1;
  return (node.children || []).reduce((sum, child) => sum + countBookmarks(child), 0);
}
function topCategories(root) {
  return (root.children || []).filter(item => item.type === 'folder');
}
function getFolderPathMap(node, map = new Map(), trail = []) {
  if (!node) return map;
  if (node.type === 'folder') {
    const nextTrail = node.name && node.name !== 'Raíz' ? [...trail, node.name] : trail;
    map.set(node.id, { node, trail: nextTrail });
    (node.children || []).forEach(child => getFolderPathMap(child, map, nextTrail));
  }
  return map;
}

const allBookmarks = flattenBookmarks(data);
const categories = topCategories(data);
const folderMap = getFolderPathMap(data);

statsEl.innerHTML = [
  ['Enlaces', allBookmarks.length],
  ['Carpetas', Math.max(countFolders(data) - 1, 0)],
  ['Categorías', categories.length],
  ['Modo app', 'PWA']
].map(([label, value]) => `<div class="stat"><strong>${value}</strong><span>${label}</span></div>`).join('');

function escapeHtml(str = '') {
  return String(str).replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
}

function bookmarkRow(bookmark) {
  return `
    <a class="link-row" href="${bookmark.href}" target="_blank" rel="noopener noreferrer">
      <div class="link-main">
        <div class="link-title">${bookmark.iconEmoji} ${escapeHtml(bookmark.name)}</div>
        <div class="link-domain">${escapeHtml(bookmark.domain || bookmark.href)}</div>
      </div>
      <span class="link-open">Abrir ↗</span>
    </a>`;
}

function folderCard(folder, depth = 0) {
  const subfolders = (folder.children || []).filter(item => item.type === 'folder');
  const bookmarks = (folder.children || []).filter(item => item.type === 'bookmark');
  return `
    <article class="folder-card depth-${depth}" data-folder-id="${escapeHtml(folder.id)}">
      <div class="folder-head">
        <button class="folder-chip" type="button" data-action="toggle-folder" data-folder-id="${escapeHtml(folder.id)}">${folder.iconEmoji} ${escapeHtml(folder.name)}</button>
        <span class="folder-meta">${countBookmarks(folder)} enlaces · ${Math.max(countFolders(folder)-1,0)} subcarpetas</span>
      </div>
      <div class="folder-content">
        ${subfolders.length ? `<div class="folder-grid">${subfolders.map(sf => folderCard(sf, depth + 1)).join('')}</div>` : ''}
        ${bookmarks.length ? `<div class="folder-list">${bookmarks.map(bookmarkRow).join('')}</div>` : '<div class="empty">Sin enlaces directos en esta carpeta.</div>'}
      </div>
    </article>`;
}

function renderCategories() {
  categoriesEl.innerHTML = categories.map(folder => folderCard(folder, 0)).join('');
}

function renderQuickFilters() {
  const filters = ['Todos', ...categories.map(c => c.name)];
  quickFiltersEl.innerHTML = filters.map(name => `<button type="button" class="chip ${name === activeFilter ? 'active' : ''}" data-filter="${escapeHtml(name)}">${escapeHtml(name)}</button>`).join('');
}

function filterBookmarks() {
  const q = searchInput.value.trim().toLowerCase();
  let results = allBookmarks;
  if (activeFilter !== 'Todos') {
    results = results.filter(item => (item.path || []).includes(activeFilter));
  }
  if (activeFolderId) {
    const folderInfo = folderMap.get(activeFolderId);
    if (folderInfo) {
      const trail = folderInfo.trail;
      results = results.filter(item => trail.every(part => (item.path || []).includes(part)));
    }
  }
  if (q) {
    results = results.filter(item => (item.searchText || '').includes(q));
  }
  renderResults(results.slice(0, 200), q);
}

function renderResults(results, q) {
  resultCountEl.textContent = `${results.length} resultado${results.length === 1 ? '' : 's'}` + (activeFolderId ? ' · carpeta seleccionada' : '');
  if (!results.length) {
    resultsEl.innerHTML = `<div class="empty">No encontré coincidencias${q ? ` para “${escapeHtml(q)}”` : ''}.</div>`;
    return;
  }
  resultsEl.innerHTML = results.map(item => `
    <article class="result-card">
      <div class="result-top">
        <div>
          <div class="result-title"><span>${item.iconEmoji}</span><div>${escapeHtml(item.name)}</div></div>
          <p>${escapeHtml(item.pathText || 'Sin carpeta')}</p>
          <p>${escapeHtml(item.domain || item.href)}</p>
        </div>
        <a class="link-open" href="${item.href}" target="_blank" rel="noopener noreferrer">Abrir ↗</a>
      </div>
    </article>`).join('');
}

function openFolderById(id, scroll = false) {
  const card = categoriesEl.querySelector(`[data-folder-id="${CSS.escape(id)}"]`);
  if (!card) return;
  card.classList.add('open');
  let parent = card.parentElement?.closest('.folder-card');
  while (parent) {
    parent.classList.add('open');
    parent = parent.parentElement?.closest('.folder-card');
  }
  activeFolderId = id;
  filterBookmarks();
  if (scroll) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

renderCategories();
renderQuickFilters();
renderResults(allBookmarks.slice(0, 80), '');

searchInput.addEventListener('input', filterBookmarks);
quickFiltersEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-filter]');
  if (!btn) return;
  activeFilter = btn.getAttribute('data-filter');
  activeFolderId = null;
  renderQuickFilters();
  filterBookmarks();
});

expandToggle.addEventListener('click', () => {
  expanded = !expanded;
  categoriesEl.querySelectorAll('.folder-card').forEach(card => card.classList.toggle('open', expanded));
  expandToggle.textContent = expanded ? 'Contraer todo' : 'Expandir todo';
  if (!expanded) activeFolderId = null;
  filterBookmarks();
});

categoriesEl.addEventListener('click', (e) => {
  const toggle = e.target.closest('[data-action="toggle-folder"]');
  if (!toggle) return;
  const id = toggle.getAttribute('data-folder-id');
  const card = categoriesEl.querySelector(`[data-folder-id="${CSS.escape(id)}"]`);
  if (!card) return;
  const willOpen = !card.classList.contains('open');
  card.classList.toggle('open');
  if (willOpen) activeFolderId = id;
  else if (activeFolderId === id) activeFolderId = null;
  filterBookmarks();
});

function showInstallFallback() {
  installHint.classList.remove('hidden');
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.classList.remove('hidden');
  installHint.classList.add('hidden');
});

installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) {
    showInstallFallback();
    return;
  }
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.classList.add('hidden');
  showInstallFallback();
});

window.addEventListener('appinstalled', () => {
  installBtn.classList.add('hidden');
  installHint.classList.add('hidden');
});

window.addEventListener('load', async () => {
  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('./service-worker.js');
    } catch (err) {
      console.error('SW error', err);
    }
  }
  setTimeout(() => {
    if (!window.matchMedia('(display-mode: standalone)').matches && !deferredPrompt) {
      showInstallFallback();
    }
  }, 1800);
});
