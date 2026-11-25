# Markdown Viewer

A DeepSeek Harness plugin that opens `.md` files as a clean, readable document and lets you edit any block in place. View is the default, so a click never edits by accident. Switch to Edit, click a paragraph, heading, list item, table, quote, or code block, and its raw Markdown appears in the same position. Blur or Esc re-renders only that block; Ctrl/Cmd+Enter commits and saves.

## Install

1. Clone or copy this folder to the machine that runs DeepSeek Harness.
2. Install the folder as a **bundle**, not by copying files into the profile:

   - GUI: **Settings > Plugins > Add plugin**, then choose this folder. The exact label can vary slightly by DSH version.
   - If the target Harness exposes the `plugin_manager` tool, use:
     - `action: install_bundle`
     - `target: <absolute path to this folder>`

3. Enable **Markdown Viewer** if it is listed as disabled.
4. Refresh the Harness page once, then open **Markdown Viewer** in the left sidebar.
5. Click **Open file** and choose a Markdown file, or paste an absolute or relative path.

The package is local and private (`@local/markdown-viewer`); it is not published to npm. It has no runtime dependencies and no build step.

## Use on another DeepSeek Harness installation

The plugin is plain JavaScript with no native dependencies. It was built against DSH `0.2.1-rc.5` and is active on DSH `0.2.2-rc.5`.

1. On the target machine, clone this repository or copy the folder.
2. Confirm the target DSH is `0.2.1-rc.5` or newer. The Host half needs the `fs` and `connection` services and the authenticated `/api` Fetch registry (`ctx.connection.fetch`); the Client half needs the `main` and `sidebar.panellist` slots. On a much older DSH the panel may appear without working open/save routes, or the slots may not exist at all.
3. Install with **Settings > Plugins > Add plugin** and select the folder, or with `plugin_manager` `install_bundle` and the folder’s absolute path.
4. Refresh the page, or restart the target app if the install reports that a restart is required.
5. Open **Markdown Viewer** in the sidebar, then use **Open file** or type a path.
6. If the entry does not appear: check **Plugins** for the enabled row, refresh once, and confirm the target DSH version. If open/save reports the host routes as unavailable, the target is missing `ctx.connection.fetch` or `ctx.fs`.
7. To remove it: disable or remove the bundle from **Plugins**; do not delete files from the profile by hand.

## Use

| Action | How |
| --- | --- |
| Open a file | Toolbar **Open file**, or the empty-state path field |
| Read | **View** is the default mode; links and images behave normally |
| Edit a block | Switch to **Edit**, then click the block |
| Finish a block | Blur or Esc (re-renders only that block) |
| Commit and save | Ctrl/Cmd+Enter |
| Save | Ctrl/Cmd+S |
| Add a block | Enter on an empty line (splits at that line), or the hover **+** button |
| Split, move, delete | Hover the block and open the **...** menu |
| Toggle a task | In Edit mode, click the checkbox |
| Format selection | Ctrl/Cmd+B, Ctrl/Cmd+I, Ctrl/Cmd+K, Ctrl/Cmd+` |
| Undo / redo | Ctrl/Cmd+Z / Ctrl/Cmd+Shift+Z or Ctrl+Y outside the textarea |
| Images | Paste or drop an image into the block editor |
| Table of contents | Toggle in the toolbar; click a heading to jump |
| Autosave | Toolbar **Autosave**; off by default, 1.4 s debounce |
| Reload | Toolbar **Reload from disk**; clean files also reload automatically on external changes |

The document follows the Harness theme, including the system light/dark preference. The page, TOC, toolbar, and controls use host theme tokens; syntax colors and shadows are the only literal decoration.

## Architecture

```
markdown-viewer-plugin/
  package.json          bundle manifest + dsh.client web module
  cordis.patch.yml      inserts the markdown-viewer row
  index.js              Host half: authenticated file routes
  client.js             Client half: Markdown model + viewer/editor
  locale/en.json        plugin-manager title/description
  locale/zh.json
  icon.svg
  test/fixture.md       round-trip fixture
  test/round-trip.mjs   DOM-free fidelity checks
  test/host-routes.mjs  Host route checks
```

### Host half

`index.js` declares `inject = ['fs', 'connection']` and registers exact routes on the Harness authenticated `/api` Fetch registry (`ctx.connection.fetch`):

| Route | Purpose |
| --- | --- |
| `POST /api/markdown-viewer/open` | Read a UTF-8 file plus its filesystem version |
| `POST /api/markdown-viewer/save` | Atomic write guarded by the opened version |
| `POST /api/markdown-viewer/stat` | Cheap freshness probe used by polling |
| `POST /api/markdown-viewer/list` | Folder listing for the built-in file browser |
| `GET /api/markdown-viewer/image` | Local image bytes for rendered Markdown |

All routes inherit the browser session cookie and Host/Origin policy from the existing `/api` bridge. `ctx.fs` supplies reads and atomic writes; a save passes the opened `FsVersion` as `replaceIfVersion`, so a stale editor receives `conflict` instead of overwriting. No write is attempted when the version changed.

### Client half

`client.js` is one self-contained module. It registers:

- `sidebar.panellist` with id `markdown-viewer` (the sidebar icon), and
- `main` with key `markdown-viewer` (the full panel).

The Markdown model is DOM-free and exported as `globalThis.MarkdownViewerCore` for tests. Each block stores `start`, `end`, `sep`, `text`, `line`, and its type. Edits splice only `[start, end)`, preserving the trailing separator. Structural operations add/delete/move/split at the same offset level.

Rendering builds DOM nodes with `textContent`; user Markdown never goes through `innerHTML`. Raw HTML blocks are parsed in an inert document and rebuilt through a tag/attribute allowlist. Links are restricted to `http`, `https`, `mailto`, `#`, and relative URLs; event handlers, `style`, `srcdoc`, `formaction`, SVG/MathML, iframes, forms, and scripts are removed. Images allow `http(s)`, `data:image`, and local paths served by the authenticated image route.

### Fidelity rules

- Untouched blocks are never reformatted: no list-marker normalization, no whitespace collapsing, no EOL rewriting.
- The editor normalizes only the block it replaces. A file that used CRLF keeps CRLF everywhere else; a file without a final newline keeps that property.
- Save writes the full reconstructed source but the source differs only in the edited ranges. The round-trip test asserts this at the byte/character level.
- Version conflicts are detected before every save. While a document is clean, external changes reload it; while it is dirty, a banner asks the user to reload or overwrite.

## Assumptions and gaps

- Target is the Harness Web GUI (`dsh.client.platform: "web"`). The Electron `file://` transport is not a target.
- The Host routes rely on the installed `ctx.connection` Fetch registry and `ctx.fs` service; both are present in this profile. If either is absent the host half stays inactive. Built against DSH `0.2.1-rc.5`; verified active on `0.2.2-rc.5`. A future DSH that renames these services, the `/api` Fetch registry, or the `main`/`sidebar.panellist` slots needs a small plugin update.
- `ctx.fs` exposes text writes only, so pasted/dropped images are embedded as `data:` URIs (2 MB cap) rather than written beside the document.
- Mermaid and KaTeX are not bundled. The plugin deliberately adds no CDN or dependency; math is shown as text.
- Inline raw HTML is shown literally; block-level raw HTML is sanitized and rendered.
- MDX, footnotes, and full CommonMark edge cases are out of scope. Reference links, task lists, tables, frontmatter, setext/ATX headings, fenced code, and blockquotes are supported.
- The viewer registers no model-visible tool or session event; it is a pure UI surface over files.

## Tests

Run the DOM-free fidelity suite and the Host-route suite:

```powershell
node test/round-trip.mjs
node test/host-routes.mjs
```

The first checks source mapping, byte-identical reserialization, single-block edits, CRLF and no-final-newline preservation, add/delete/move/split, task toggles, and empty-document insertion. The second mounts the Host half against an in-memory filesystem and verifies open, stat, version-guarded save, conflict refusal, force save, listing, and the image route.

An additional jsdom smoke test was run during development to exercise the mounted UI (render, inline edit, undo/redo, save, conflict, XSS sanitizer, task toggle, add, split). It is not part of the bundle because jsdom is not a plugin dependency.

### Manual checklist

1. Open a Markdown file. Confirm View is selected and clicking a block does nothing.
2. Switch to Edit. Click one paragraph, change a word, press Esc. Confirm only that paragraph re-rendered.
3. Save with Ctrl/Cmd+S. Run `git diff --no-index` (or any diff) against a copy: only the edited line(s) changed; blank lines, list markers, and the final newline are unchanged.
4. Repeat on a CRLF file and on a file without a final newline; confirm untouched lines keep their bytes.
5. Toggle a task item, add a block with the hover **+**, split a paragraph with the **...** menu, move it up/down, delete it, then undo/redo.
6. Edit while a second process changes the file. Confirm the save is refused with a conflict banner and your text is preserved.
7. Leave the document clean and change it externally. Confirm it reloads automatically.
8. Open a file containing `<script>`, an `onerror` image, a `javascript:` link, and a `style` attribute. Confirm none execute or render as attributes.
9. Switch the Harness theme between light and dark; confirm the document, TOC, code, and tables remain readable.
10. Paste a small image into a block and confirm it becomes a data URI in the saved source.

## Publish this repository

This folder is its own Git repository with an initial commit. To publish it online:

1. Create an **empty** repository on GitHub (no README, `.gitignore`, or license), for example `markdown-viewer-dsh`.
2. From this folder, add the remote and push:

   ```powershell
   git remote add origin https://github.com/<your-account>/<repo>.git
   git branch -M main
   git push -u origin main
   ```

3. Authenticate with Git Credential Manager, a browser sign-in, or a personal access token. Use an SSH remote instead if you have an SSH key configured.
4. The package is private and installed from the cloned folder, so do not publish it to npm. Add a `LICENSE` file before making the repository public if you want others to reuse it.
