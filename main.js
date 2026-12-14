const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');

let win;

function createWindow() {
  win = new BrowserWindow({
    width: 1500,
    height: 880,
    backgroundColor: '#1e1e1e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'Raindrop',
  });
  win.setMenuBarVisibility(false);
  win.loadFile('index.html');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

function formatSize(bytes, isDir) {
  if (isDir) return '';
  if (bytes < 1024) return bytes + ' B';
  const units = ['KB', 'MB', 'GB', 'TB'];
  let u = -1;
  let n = bytes;
  do {
    n /= 1024;
    u++;
  } while (n >= 1024 && u < units.length - 1);
  return n.toFixed(1) + ' ' + units[u];
}

ipcMain.handle('list-dir', async (e, dirPath) => {
  try {
    const entries = await fsp.readdir(dirPath, { withFileTypes: true });
    const items = await Promise.all(
      entries.map(async (ent) => {
        const full = path.join(dirPath, ent.name);
        let stat = null;
        try {
          stat = await fsp.stat(full);
        } catch {}
        return {
          name: ent.name,
          path: full,
          isDir: ent.isDirectory(),
          size: stat ? stat.size : 0,
          sizeStr: stat ? formatSize(stat.size, ent.isDirectory()) : '',
          mtime: stat ? stat.mtime.toISOString() : '',
          mtimeStr: stat ? stat.mtime.toLocaleString() : '',
        };
      })
    );
    items.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    });
    return { ok: true, path: dirPath, items };
  } catch (err) {
    return { ok: false, error: err.message, path: dirPath };
  }
});

ipcMain.handle('get-drives', async () => {
  const drives = [];
  for (let i = 65; i <= 90; i++) {
    const letter = String.fromCharCode(i);
    const p = `${letter}:\\`;
    try {
      await fsp.access(p);
      drives.push(p);
    } catch {}
  }
  return drives;
});

ipcMain.handle('get-home', async () => os.homedir());

ipcMain.handle('open-path', async (e, p) => {
  const err = await shell.openPath(p);
  return { ok: !err, error: err };
});

ipcMain.handle('show-in-folder', async (e, p) => {
  shell.showItemInFolder(p);
  return { ok: true };
});

function samePath(a, b) {
  return path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
}

ipcMain.handle('move-items', async (e, { paths, destDir }) => {
  const results = [];
  for (const src of paths) {
    const dest = path.join(destDir, path.basename(src));
    if (samePath(src, dest)) {
      results.push({ src, ok: true, skipped: true });
      continue;
    }
    try {
      await fsp.rename(src, dest);
      results.push({ src, ok: true });
    } catch (err) {
      try {
        await fsp.cp(src, dest, { recursive: true });
        await fsp.rm(src, { recursive: true, force: true });
        results.push({ src, ok: true });
      } catch (err2) {
        results.push({ src, ok: false, error: err2.message });
      }
    }
  }
  return results;
});

ipcMain.handle('copy-items', async (e, { paths, destDir }) => {
  const results = [];
  for (const src of paths) {
    let dest = path.join(destDir, path.basename(src));
    try {
      if (samePath(src, dest)) {
        const ext = path.extname(dest);
        const base = path.basename(dest, ext);
        let n = 2;
        let candidate = path.join(destDir, `${base} - copy${ext}`);
        while (fs.existsSync(candidate)) {
          candidate = path.join(destDir, `${base} - copy (${n})${ext}`);
          n++;
        }
        dest = candidate;
      } else if (fs.existsSync(dest)) {
        const ext = path.extname(dest);
        const base = path.basename(dest, ext);
        let n = 2;
        let candidate = path.join(destDir, `${base} (${n})${ext}`);
        while (fs.existsSync(candidate)) {
          n++;
          candidate = path.join(destDir, `${base} (${n})${ext}`);
        }
        dest = candidate;
      }
      await fsp.cp(src, dest, { recursive: true });
      results.push({ src, ok: true });
    } catch (err) {
      results.push({ src, ok: false, error: err.message });
    }
  }
  return results;
});

ipcMain.handle('delete-items', async (e, paths) => {
  const results = [];
  for (const p of paths) {
    try {
      await shell.trashItem(p);
      results.push({ p, ok: true });
    } catch (err) {
      results.push({ p, ok: false, error: err.message });
    }
  }
  return results;
});

ipcMain.handle('rename-item', async (e, { oldPath, newName }) => {
  try {
    const dest = path.join(path.dirname(oldPath), newName);
    await fsp.rename(oldPath, dest);
    return { ok: true, newPath: dest };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('new-folder', async (e, { dir, name }) => {
  try {
    const dest = path.join(dir, name);
    await fsp.mkdir(dest);
    return { ok: true, path: dest };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('path-exists', async (e, p) => {
  try {
    await fsp.access(p);
    return true;
  } catch {
    return false;
  }
});
