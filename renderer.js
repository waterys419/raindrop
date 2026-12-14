let paneIdCounter = 0;
let activePaneId = null;
const panes = new Map(); // id -> pane state

const panesContainer = document.getElementById('panes-container');
const addPaneBtn = document.getElementById('add-pane-btn');
const contextMenu = document.getElementById('context-menu');
const favoritesList = document.getElementById('favorites-list');
const addFavoriteBtn = document.getElementById('add-favorite-btn');

const FAVORITES_KEY = 'paneexplorer-favorites';
const DEFAULT_FAVORITES = [];

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  saveFavorites(DEFAULT_FAVORITES);
  return DEFAULT_FAVORITES.slice();
}

function saveFavorites(list) {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(list));
}

let favorites = loadFavorites();

function renderFavorites() {
  favoritesList.innerHTML = '';
  for (const fav of favorites) {
    const btn = document.createElement('button');
    btn.className = 'favorite-btn';
    btn.textContent = fav.label;
    btn.title = fav.path;

    btn.addEventListener('click', () => {
      const pane = (activePaneId && panes.get(activePaneId)) || Array.from(panes.values())[0];
      if (pane) pane.navigate(fav.path);
    });

    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      showContextMenu(e.clientX, e.clientY, [
        { label: 'Open here', action: () => btn.click() },
        { label: 'Remove favorite', action: () => {
            favorites = favorites.filter((f) => f.path !== fav.path);
            saveFavorites(favorites);
            renderFavorites();
          } },
      ]);
    });

    btn.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = e.ctrlKey ? 'copy' : 'move';
      btn.classList.add('drag-over');
    });
    btn.addEventListener('dragleave', () => btn.classList.remove('drag-over'));
    btn.addEventListener('drop', async (e) => {
      e.preventDefault();
      btn.classList.remove('drag-over');
      await performDrop(e, fav.path);
    });

    favoritesList.appendChild(btn);
  }
}

addFavoriteBtn.addEventListener('click', () => {
  const pane = (activePaneId && panes.get(activePaneId)) || Array.from(panes.values())[0];
  const currentPath = pane ? pane.path : '';
  const path = prompt('Folder or network path to save (e.g. \\\\MyPC\\Shared):', currentPath);
  if (!path) return;
  const label = prompt('Label for this favorite:', basenameOf(path.replace(/[\\/]+$/, '')) || path);
  if (!label) return;
  favorites.push({ label, path });
  saveFavorites(favorites);
  renderFavorites();
});

renderFavorites();

function dirnameOf(p) {
  const i = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/'));
  if (i <= 2) return p.slice(0, 3); // keep drive root like C:\
  return p.slice(0, i);
}

function basenameOf(p) {
  const i = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/'));
  return p.slice(i + 1);
}

function extOf(name) {
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(i + 1).toLowerCase() : '';
}

function iconFor(item) {
  if (item.isDir) return '\u{1F4C1}'; // folder
  const ext = extOf(item.name);
  if (['png','jpg','jpeg','gif','bmp','webp','ico'].includes(ext)) return '\u{1F5BC}';
  if (['mp4','mkv','avi','mov','webm'].includes(ext)) return '\u{1F3AC}';
  if (['mp3','wav','flac','ogg'].includes(ext)) return '\u{1F3B5}';
  if (['zip','rar','7z','tar','gz'].includes(ext)) return '\u{1F5DC}';
  if (['exe','msi','bat','cmd'].includes(ext)) return '\u{2699}';
  if (['txt','md','log','json','cfg','ini'].includes(ext)) return '\u{1F4C4}';
  return '\u{1F4C4}';
}

function hideContextMenu() {
  contextMenu.classList.add('hidden');
  contextMenu.innerHTML = '';
}
document.addEventListener('click', hideContextMenu);
document.addEventListener('contextmenu', (e) => {
  if (!e.target.closest('.row') && !e.target.closest('.pane-list')) hideContextMenu();
});

function showContextMenu(x, y, items) {
  contextMenu.innerHTML = '';
  for (const it of items) {
    if (it === '---') {
      const sep = document.createElement('div');
      sep.className = 'sep';
      contextMenu.appendChild(sep);
      continue;
    }
    const div = document.createElement('div');
    div.className = 'item';
    div.textContent = it.label;
    div.addEventListener('click', () => {
      hideContextMenu();
      it.action();
    });
    contextMenu.appendChild(div);
  }
  contextMenu.style.left = x + 'px';
  contextMenu.style.top = y + 'px';
  contextMenu.classList.remove('hidden');
}

class Pane {
  constructor(initialPath) {
    this.id = ++paneIdCounter;
    this.path = initialPath;
    this.selected = new Set();

    this.el = document.createElement('div');
    this.el.className = 'pane';
    this.el.dataset.paneId = this.id;

    this.el.innerHTML = `
      <div class="pane-toolbar">
        <button class="up-btn" title="Up">\u2191</button>
        <button class="home-btn" title="Home">\u2302</button>
        <select class="pane-drives" title="Drives"></select>
        <input class="pane-path" type="text" spellcheck="false">
        <button class="new-pane-btn" title="Add pane to the right">+</button>
        <button class="close-pane-btn danger" title="Close pane">\u00D7</button>
      </div>
      <div class="pane-list"></div>
      <div class="pane-status"></div>
    `;

    this.toolbar = this.el.querySelector('.pane-toolbar');
    this.listEl = this.el.querySelector('.pane-list');
    this.pathInput = this.el.querySelector('.pane-path');
    this.statusEl = this.el.querySelector('.pane-status');
    this.drivesSelect = this.el.querySelector('.pane-drives');

    this.el.addEventListener('mousedown', () => { activePaneId = this.id; }, true);
    this.el.addEventListener('focusin', () => { activePaneId = this.id; });

    this.el.querySelector('.up-btn').addEventListener('click', () => this.navigate(dirnameOf(this.path)));
    this.el.querySelector('.home-btn').addEventListener('click', async () => this.navigate(await window.api.getHome()));
    this.el.querySelector('.new-pane-btn').addEventListener('click', () => addPane(this.path, this.id));
    this.el.querySelector('.close-pane-btn').addEventListener('click', () => closePane(this.id));

    this.pathInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.navigate(this.pathInput.value.trim());
    });

    this.drivesSelect.addEventListener('change', () => {
      if (this.drivesSelect.value) this.navigate(this.drivesSelect.value);
    });

    this.listEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (e.target.closest('.row')) return; // row handles its own
      showContextMenu(e.clientX, e.clientY, [
        { label: 'New Folder', action: () => this.createFolder() },
        { label: 'Add Pane Right', action: () => addPane(this.path, this.id) },
        { label: 'Refresh', action: () => this.refresh() },
      ]);
    });

    this.listEl.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = e.ctrlKey ? 'copy' : 'move';
      this.listEl.classList.add('drag-over');
    });
    this.listEl.addEventListener('dragleave', () => this.listEl.classList.remove('drag-over'));
    this.listEl.addEventListener('drop', (e) => this.handleDrop(e));

    this.loadDrives();
  }

  async loadDrives() {
    const drives = await window.api.getDrives();
    this.drivesSelect.innerHTML = '<option value="">Drives</option>' +
      drives.map((d) => `<option value="${d}">${d}</option>`).join('');
  }

  async navigate(targetPath) {
    if (!targetPath) return;
    const res = await window.api.listDir(targetPath);
    if (!res.ok) {
      this.statusEl.textContent = 'Error: ' + res.error;
      this.statusEl.style.color = '#e06c6c';
      this.pathInput.value = targetPath;
      this.pathInput.style.outline = '2px solid #a53a3a';
      setTimeout(() => { this.pathInput.style.outline = ''; }, 2500);
      return;
    }
    this.statusEl.style.color = '';
    this.path = res.path;
    this.pathInput.value = this.path;
    this.selected = new Set();
    this.render(res.items);
  }

  async refresh() {
    await this.navigate(this.path);
  }

  render(items) {
    this.listEl.innerHTML = '';
    this.items = items;
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'row';
      row.draggable = true;
      row.dataset.path = item.path;
      row.innerHTML = `<span class="icon">${iconFor(item)}</span><span class="name"></span><span class="size">${item.sizeStr}</span>`;
      row.querySelector('.name').textContent = item.name;

      row.addEventListener('click', (e) => {
        if (e.ctrlKey) {
          if (this.selected.has(item.path)) this.selected.delete(item.path);
          else this.selected.add(item.path);
        } else {
          this.selected = new Set([item.path]);
        }
        this.updateSelectionClasses();
      });

      row.addEventListener('dblclick', () => {
        if (item.isDir) this.navigate(item.path);
        else window.api.openPath(item.path);
      });

      row.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (!this.selected.has(item.path)) {
          this.selected = new Set([item.path]);
          this.updateSelectionClasses();
        }
        const sel = Array.from(this.selected);
        showContextMenu(e.clientX, e.clientY, [
          { label: 'Open', action: () => sel.forEach((p) => window.api.openPath(p)) },
          { label: 'Show in Explorer', action: () => window.api.showInFolder(sel[0]) },
          '---',
          { label: 'Rename', action: () => this.renamePrompt(item) },
          { label: 'Copy path', action: () => navigator.clipboard.writeText(sel.join('\n')) },
          '---',
          { label: 'Delete', action: () => this.deleteSelected() },
        ]);
      });

      row.addEventListener('dragstart', (e) => {
        if (!this.selected.has(item.path)) {
          this.selected = new Set([item.path]);
          this.updateSelectionClasses();
        }
        const paths = Array.from(this.selected);
        e.dataTransfer.setData('text/plain', JSON.stringify({ paths, srcPaneId: this.id }));
        e.dataTransfer.effectAllowed = 'copyMove';
      });

      this.listEl.appendChild(row);
    }
    this.updateSelectionClasses();
    this.statusEl.textContent = `${items.length} item${items.length === 1 ? '' : 's'}`;
  }

  updateSelectionClasses() {
    this.listEl.querySelectorAll('.row').forEach((row) => {
      row.classList.toggle('selected', this.selected.has(row.dataset.path));
    });
  }

  async createFolder() {
    const name = prompt('New folder name:');
    if (!name) return;
    const res = await window.api.newFolder(this.path, name);
    if (!res.ok) alert('Could not create folder: ' + res.error);
    this.refresh();
  }

  async renamePrompt(item) {
    const name = prompt('Rename to:', item.name);
    if (!name || name === item.name) return;
    const res = await window.api.renameItem(item.path, name);
    if (!res.ok) alert('Rename failed: ' + res.error);
    this.refresh();
  }

  async deleteSelected() {
    const sel = Array.from(this.selected);
    if (!sel.length) return;
    if (!confirm(`Send ${sel.length} item(s) to Recycle Bin?`)) return;
    await window.api.deleteItems(sel);
    this.refresh();
  }

  async handleDrop(e) {
    e.preventDefault();
    this.listEl.classList.remove('drag-over');
    await performDrop(e, this.path);
  }
}

async function performDrop(e, destDir) {
  let srcPaths = [];
  const text = e.dataTransfer.getData('text/plain');
  if (text) {
    try {
      const data = JSON.parse(text);
      if (Array.isArray(data.paths)) srcPaths = data.paths;
    } catch {}
  }
  if (!srcPaths.length && e.dataTransfer.files && e.dataTransfer.files.length) {
    srcPaths = Array.from(e.dataTransfer.files).map((f) => f.path).filter(Boolean);
  }
  if (!srcPaths.length) return;

  const allSameDir = srcPaths.every((p) => dirnameOf(p).toLowerCase() === destDir.toLowerCase());
  const isCopy = e.ctrlKey;
  if (allSameDir && !isCopy) return;

  const sourceDirs = new Set(srcPaths.map(dirnameOf));
  if (isCopy) {
    await window.api.copyItems(srcPaths, destDir);
  } else {
    await window.api.moveItems(srcPaths, destDir);
  }
  refreshPanesShowing(destDir);
  if (!isCopy) sourceDirs.forEach((d) => refreshPanesShowing(d));
}

function refreshPanesShowing(dirPath) {
  for (const pane of panes.values()) {
    if (pane.path.toLowerCase() === dirPath.toLowerCase()) pane.refresh();
  }
}

function addPane(initialPath, afterPaneId) {
  const pane = new Pane(initialPath);
  panes.set(pane.id, pane);
  activePaneId = pane.id;
  if (afterPaneId != null) {
    const afterEl = panesContainer.querySelector(`[data-pane-id="${afterPaneId}"]`);
    afterEl.insertAdjacentElement('afterend', pane.el);
  } else {
    panesContainer.appendChild(pane.el);
  }
  pane.navigate(initialPath);
  updateCloseButtons();
  return pane;
}

function closePane(id) {
  if (panes.size <= 1) return;
  const pane = panes.get(id);
  if (!pane) return;
  pane.el.remove();
  panes.delete(id);
  updateCloseButtons();
}

function updateCloseButtons() {
  const multi = panes.size > 1;
  for (const pane of panes.values()) {
    pane.el.querySelector('.close-pane-btn').style.visibility = multi ? 'visible' : 'hidden';
  }
}

addPaneBtn.addEventListener('click', async () => {
  const last = Array.from(panes.values()).pop();
  const startPath = last ? last.path : await window.api.getHome();
  addPane(startPath);
});

(async () => {
  const home = await window.api.getHome();
  addPane(home);
  addPane(home);
})();
