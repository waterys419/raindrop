# Raindrop

A small multi-pane file manager for Windows: open as many side-by-side panes as you want,
each independently navigable, and drag files between them to move (hold **Ctrl** to copy).

## Features

- Add or close panes on the fly (`+ Add Pane`, or the `+`/`×` buttons on each pane)
- Drag and drop between panes to move; Ctrl+drop to copy
- Drag files from Windows Explorer into a pane too
- Favorites bar for quick jumps to folders or network shares (`\\server\share`), saved across restarts
- Drag files onto a favorite to move/copy them straight there
- Right-click a file for Open / Show in Explorer / Rename / Copy path / Delete (sends to Recycle Bin)
- Right-click empty space for New Folder / Add Pane Right / Refresh
- Drive and network-share browsing: type a UNC path like `\\MyPC\C` directly into any pane's address bar

## Setup

Requires [Node.js](https://nodejs.org).

```
npm install
```

If Electron's binary doesn't download automatically (corporate network/proxy issues), run:

```
node node_modules/electron/install.js
```

## Run

```
npm start
```

Or double-click `start.ps1`, or use the desktop shortcut created by `make-shortcut.ps1`.
