/* ============================================================================
   Markdown Viewer - client half
   ----------------------------------------------------------------------------
   One self-contained browser module. No imports, no runtime dependencies,
   no innerHTML for document content. The Markdown model is DOM-free and is
   exported as globalThis.MarkdownViewerCore so the fidelity test can run in
   Node without a browser.
   ========================================================================== */
(function () {
  'use strict';

  const CSS = String.raw`
  .mdv-root {
    --mdv-bg: var(--dsw-alias-bg-base, #ffffff);
    --mdv-surface: var(--dsw-alias-bg-layer-1, #ffffff);
    --mdv-raised: var(--dsw-alias-bg-layer-2, #f6f8fa);
    --mdv-overlay: var(--dsw-alias-bg-overlay, #ffffff);
    --mdv-border: var(--dsw-alias-border-l1, #d8dee4);
    --mdv-border-strong: var(--dsw-alias-border-l2, #afb8c1);
    --mdv-text: var(--dsw-alias-label-primary, #1f2328);
    --mdv-muted: var(--dsw-alias-label-secondary, #59636e);
    --mdv-accent: var(--dsw-alias-brand-primary, #0969da);
    --mdv-error: var(--dsw-alias-state-error-primary, #cf222e);
    --mdv-success: var(--dsw-alias-state-success-primary, #1a7f37);
    --mdv-warn: var(--dsw-alias-state-warn-primary, #9a6700);
    --mdv-soft: color-mix(in srgb, var(--mdv-accent) 10%, transparent);
    --mdv-code-bg: color-mix(in srgb, var(--mdv-raised) 78%, var(--mdv-surface));
    --mdv-page-shadow: 0 1px 2px rgba(0, 0, 0, .04), 0 14px 40px rgba(0, 0, 0, .06);
    --mdv-menu-shadow: 0 12px 32px rgba(0, 0, 0, .16);
    --mdv-font: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    --mdv-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    min-height: 480px;
    overflow: hidden;
    background: var(--mdv-bg);
    color: var(--mdv-text);
    font-family: var(--mdv-font);
    font-size: 13px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }
  .mdv-root[data-theme="light"] {
    color-scheme: light;
    --mdv-syntax-com: #6e7781;
    --mdv-syntax-str: #0a3069;
    --mdv-syntax-num: #0550ae;
    --mdv-syntax-key: #cf222e;
    --mdv-syntax-fn: #8250df;
    --mdv-syntax-var: #953800;
  }
  .mdv-root[data-theme="dark"] {
    color-scheme: dark;
    --mdv-syntax-com: #8b949e;
    --mdv-syntax-str: #a5d6ff;
    --mdv-syntax-num: #79c0ff;
    --mdv-syntax-key: #ff7b72;
    --mdv-syntax-fn: #d2a8ff;
    --mdv-syntax-var: #ffa657;
    --mdv-page-shadow: 0 1px 2px rgba(0, 0, 0, .2), 0 16px 44px rgba(0, 0, 0, .28);
    --mdv-menu-shadow: 0 16px 40px rgba(0, 0, 0, .48);
  }
  .mdv-root *, .mdv-root *::before, .mdv-root *::after { box-sizing: border-box; }
  .mdv-root [hidden] { display: none !important; }
  .mdv-root button, .mdv-root input, .mdv-root textarea { font: inherit; color: inherit; }
  .mdv-root button { cursor: pointer; }
  .mdv-root button:disabled { cursor: not-allowed; opacity: .38; }
  .mdv-root svg { display: block; }
  .mdv-root :focus-visible { outline: 2px solid var(--mdv-accent); outline-offset: 2px; }
  .mdv-root ::selection { background: color-mix(in srgb, var(--mdv-accent) 26%, transparent); }
  .mdv-sr {
    position: absolute !important; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
  }

  /* Toolbar */
  .mdv-toolbar {
    display: flex; align-items: center; gap: 8px; flex: 0 0 auto;
    min-height: 54px; padding: 0 12px;
    border-bottom: 1px solid var(--mdv-border);
    background: color-mix(in srgb, var(--mdv-surface) 94%, transparent);
    backdrop-filter: blur(12px);
  }
  .mdv-brand { display: flex; align-items: center; gap: 9px; flex: 0 0 auto; }
  .mdv-brand-icon {
    width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center;
    background: var(--mdv-soft); color: var(--mdv-accent);
  }
  .mdv-brand-icon svg { width: 17px; height: 17px; }
  .mdv-file { display: flex; flex-direction: column; justify-content: center; min-width: 0; flex: 1 1 auto; line-height: 1.22; }
  .mdv-file-name { display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 13px; font-weight: 600; }
  .mdv-file-name span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mdv-file-path { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; color: var(--mdv-muted); }
  .mdv-dirty { width: 7px; height: 7px; border-radius: 50%; background: var(--mdv-warn); flex: 0 0 auto; }
  .mdv-actions { display: flex; align-items: center; gap: 3px; flex: 0 0 auto; }
  .mdv-sep { width: 1px; height: 22px; margin: 0 4px; background: var(--mdv-border); flex: 0 0 auto; }
  .mdv-btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 5px;
    height: 30px; min-width: 30px; padding: 0 8px;
    border: 1px solid transparent; border-radius: 7px;
    background: transparent; color: var(--mdv-muted);
    font-size: 12px; font-weight: 550; white-space: nowrap;
    transition: background .13s ease, color .13s ease, border-color .13s ease;
  }
  .mdv-btn:hover:not(:disabled) { background: var(--mdv-raised); color: var(--mdv-text); }
  .mdv-btn[aria-pressed="true"] { background: var(--mdv-soft); color: var(--mdv-accent); }
  .mdv-btn.primary { background: var(--mdv-accent); color: var(--mdv-surface); border-color: transparent; }
  .mdv-btn.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--mdv-accent) 88%, var(--mdv-text)); color: var(--mdv-surface); }
  .mdv-btn.danger { color: var(--mdv-error); }
  .mdv-btn.danger:hover:not(:disabled) { background: color-mix(in srgb, var(--mdv-error) 10%, transparent); }
  .mdv-btn svg { width: 16px; height: 16px; flex: 0 0 auto; }
  .mdv-btn .mdv-btn-label { display: inline; }
  .mdv-mode { display: flex; align-items: center; gap: 2px; padding: 2px; border: 1px solid var(--mdv-border); border-radius: 8px; background: var(--mdv-raised); }
  .mdv-mode button {
    height: 24px; padding: 0 10px; border: 0; border-radius: 6px;
    background: transparent; color: var(--mdv-muted); font-size: 11.5px; font-weight: 600;
  }
  .mdv-mode button[aria-pressed="true"] { background: var(--mdv-surface); color: var(--mdv-text); box-shadow: 0 1px 3px rgba(0, 0, 0, .1); }
  .mdv-mode button:hover:not([aria-pressed="true"]) { color: var(--mdv-text); }

  /* Banner */
  .mdv-banner {
    display: flex; align-items: center; gap: 12px; flex: 0 0 auto;
    padding: 9px 14px; border-bottom: 1px solid var(--mdv-border);
    background: color-mix(in srgb, var(--mdv-warn) 11%, var(--mdv-surface));
    font-size: 12.5px;
  }
  .mdv-banner[data-kind="conflict"] { background: color-mix(in srgb, var(--mdv-error) 10%, var(--mdv-surface)); }
  .mdv-banner[data-kind="removed"] { background: color-mix(in srgb, var(--mdv-error) 10%, var(--mdv-surface)); }
  .mdv-banner-text { flex: 1; min-width: 0; }
  .mdv-banner-actions { display: flex; gap: 6px; flex: 0 0 auto; }
  .mdv-banner .mdv-btn { height: 26px; padding: 0 9px; border-color: var(--mdv-border); background: var(--mdv-surface); font-size: 11.5px; }

  /* Layout */
  .mdv-body { display: grid; grid-template-columns: 248px minmax(0, 1fr); flex: 1 1 auto; min-height: 0; }
  .mdv-root[data-toc="closed"] .mdv-body { grid-template-columns: minmax(0, 1fr); }
  .mdv-root[data-toc="closed"] .mdv-toc { display: none; }
  .mdv-toc {
    display: flex; flex-direction: column; min-height: 0; overflow: auto;
    padding: 18px 10px 32px; border-right: 1px solid var(--mdv-border);
    background: var(--mdv-surface);
  }
  .mdv-toc-title { margin: 0 8px 10px; font-size: 10.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--mdv-muted); }
  .mdv-toc-list { display: flex; flex-direction: column; gap: 1px; }
  .mdv-toc-item {
    display: block; width: 100%; padding: 5px 8px; border: 0; border-radius: 6px;
    background: transparent; color: var(--mdv-muted); font-size: 12.5px; line-height: 1.4;
    text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .mdv-toc-item[data-level="2"] { padding-left: 18px; }
  .mdv-toc-item[data-level="3"] { padding-left: 28px; font-size: 12px; }
  .mdv-toc-item[data-level="4"], .mdv-toc-item[data-level="5"], .mdv-toc-item[data-level="6"] { padding-left: 38px; font-size: 11.5px; }
  .mdv-toc-item:hover { background: var(--mdv-raised); color: var(--mdv-text); }
  .mdv-toc-item.is-active { background: var(--mdv-soft); color: var(--mdv-accent); font-weight: 600; }
  .mdv-toc-empty { padding: 2px 8px; color: var(--mdv-muted); font-size: 11.5px; line-height: 1.55; }
  .mdv-main {
    position: relative; min-width: 0; min-height: 0; overflow: auto;
    padding: 0 22px; background: var(--mdv-bg);
    scrollbar-width: thin; scrollbar-color: var(--mdv-border-strong) transparent;
  }
  .mdv-main::-webkit-scrollbar { width: 9px; height: 9px; }
  .mdv-main::-webkit-scrollbar-thumb { background: var(--mdv-border-strong); border-radius: 8px; border: 2px solid var(--mdv-bg); }

  /* Document page */
  .mdv-doc {
    position: relative;
    width: 100%; max-width: 920px; min-height: calc(100% - 52px);
    margin: 26px auto 52px; padding: 48px 56px 64px;
    border: 1px solid var(--mdv-border); border-radius: 14px;
    background: var(--mdv-surface); box-shadow: var(--mdv-page-shadow);
    color: var(--mdv-text);
    font-size: 15.5px; line-height: 1.72;
  }
  .mdv-doc.is-empty {
    display: grid; place-items: center; padding: 40px 24px;
    background: transparent; border-color: transparent; box-shadow: none;
  }
  .mdv-doc > :first-child { margin-top: 0; }
  .mdv-doc > :last-child { margin-bottom: 0; }
  .mdv-block { position: relative; scroll-margin-top: 24px; }
  .mdv-p { margin: 0 0 1.05em; }
  .mdv-heading { position: relative; margin: 1.65em 0 .65em; font-weight: 650; line-height: 1.25; letter-spacing: -.012em; }
  .mdv-doc h1.mdv-heading { margin-top: 0; padding-bottom: .38em; border-bottom: 1px solid var(--mdv-border); font-size: 2rem; }
  .mdv-doc h2.mdv-heading { padding-bottom: .3em; border-bottom: 1px solid var(--mdv-border); font-size: 1.48rem; }
  .mdv-doc h3.mdv-heading { font-size: 1.22rem; }
  .mdv-doc h4.mdv-heading { font-size: 1.06rem; }
  .mdv-doc h5.mdv-heading { font-size: .98rem; }
  .mdv-doc h6.mdv-heading { font-size: .9rem; color: var(--mdv-muted); }
  .mdv-anchor { position: absolute; left: -1.05em; top: .08em; color: var(--mdv-muted); text-decoration: none; opacity: 0; font-weight: 400; }
  .mdv-heading:hover .mdv-anchor, .mdv-anchor:focus-visible { opacity: .8; }
  .mdv-list { margin: .15em 0 1.05em; padding-left: 1.55em; }
  .mdv-list .mdv-list { margin: .2em 0 .25em; }
  .mdv-li { margin: .22em 0; position: relative; }
  .mdv-li::marker { color: var(--mdv-muted); }
  .mdv-li.is-task { list-style: none; margin-left: -1.42em; }
  .mdv-task-box { margin: 0 .55em 0 0; vertical-align: -0.08em; accent-color: var(--mdv-accent); }
  .mdv-quote {
    margin: 1.25em 0; padding: .1em 0 .1em 1.1em;
    border-left: 3px solid var(--mdv-border-strong); color: var(--mdv-muted);
  }
  .mdv-quote > .mdv-quote-p { margin: 0 0 .8em; }
  .mdv-quote > .mdv-quote-p:last-child { margin-bottom: 0; }
  .mdv-code {
    margin: 1.25em 0; border: 1px solid var(--mdv-border); border-radius: 10px;
    background: var(--mdv-code-bg); overflow: hidden;
  }
  .mdv-code-head {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding: 5px 8px 5px 12px; border-bottom: 1px solid var(--mdv-border);
    color: var(--mdv-muted); font-size: 11px; letter-spacing: .02em;
  }
  .mdv-code-lang { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-transform: lowercase; }
  .mdv-code-copy {
    display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 7px;
    border: 1px solid transparent; border-radius: 5px; background: transparent;
    color: var(--mdv-muted); font-size: 10.5px;
  }
  .mdv-code-copy:hover { background: var(--mdv-surface); color: var(--mdv-text); border-color: var(--mdv-border); }
  .mdv-code-copy svg { width: 12px; height: 12px; }
  .mdv-code pre { margin: 0; padding: 13px 15px; overflow-x: auto; }
  .mdv-code code {
    display: block; padding: 0; border: 0; background: transparent;
    color: var(--mdv-text); font-family: var(--mdv-mono); font-size: 12.75px; line-height: 1.62;
    white-space: pre; tab-size: 2;
  }
  .mdv-doc code {
    padding: .12em .34em; border: 1px solid var(--mdv-border); border-radius: 4px;
    background: var(--mdv-code-bg); font-family: var(--mdv-mono); font-size: .86em;
  }
  .mdv-doc .mdv-code code { border: 0; background: transparent; padding: 0; font-size: 12.75px; }
  .mdv-table-wrap { margin: 1.25em 0; }
  .mdv-table-scroll { overflow-x: auto; border: 1px solid var(--mdv-border); border-radius: 10px; }
  .mdv-doc table { width: 100%; border-collapse: collapse; font-size: .92em; }
  .mdv-doc th, .mdv-doc td { padding: 8px 12px; border-bottom: 1px solid var(--mdv-border); text-align: left; vertical-align: top; }
  .mdv-doc th { background: var(--mdv-raised); font-weight: 650; white-space: nowrap; }
  .mdv-doc tr:last-child td { border-bottom: 0; }
  .mdv-hr { margin: 2.1em 0; }
  .mdv-hr hr { margin: 0; border: 0; border-top: 1px solid var(--mdv-border); }
  .mdv-frontmatter {
    margin: 0 0 1.7em; padding: 11px 15px;
    border: 1px solid var(--mdv-border); border-radius: 10px; background: var(--mdv-raised);
  }
  .mdv-frontmatter dl { display: grid; grid-template-columns: minmax(88px, max-content) minmax(0, 1fr); gap: 4px 16px; margin: 0; font-size: .84em; }
  .mdv-frontmatter dt { color: var(--mdv-muted); font-weight: 600; }
  .mdv-frontmatter dd { margin: 0; overflow-wrap: anywhere; }
  .mdv-html { margin: 1.1em 0; }
  .mdv-doc img { display: block; max-width: 100%; height: auto; margin: 1.25em auto; border-radius: 8px; }
  .mdv-doc a { color: var(--mdv-accent); text-decoration: none; }
  .mdv-doc a:hover { text-decoration: underline; }
  .mdv-doc strong { font-weight: 650; }
  .mdv-doc del { color: var(--mdv-muted); }
  .mdv-doc p { overflow-wrap: anywhere; }
  .mdv-doc li > p { margin: 0; }
  .mdv-empty-doc { padding: 48px 0; text-align: center; color: var(--mdv-muted); font-size: 13px; }

  /* Syntax tokens */
  .mdv-tok-com { color: var(--mdv-syntax-com); font-style: italic; }
  .mdv-tok-str { color: var(--mdv-syntax-str); }
  .mdv-tok-num { color: var(--mdv-syntax-num); }
  .mdv-tok-key { color: var(--mdv-syntax-key); font-weight: 600; }
  .mdv-tok-fn { color: var(--mdv-syntax-fn); }
  .mdv-tok-tag { color: var(--mdv-syntax-key); }
  .mdv-tok-attr { color: var(--mdv-syntax-fn); }
  .mdv-tok-var { color: var(--mdv-syntax-var); }

  /* Per-block tools */
  .mdv-tools {
    position: absolute; top: -13px; right: 6px; z-index: 30;
    display: flex; align-items: center; gap: 1px; padding: 2px;
    border: 1px solid var(--mdv-border); border-radius: 7px;
    background: var(--mdv-overlay); box-shadow: 0 4px 14px rgba(0, 0, 0, .09);
    opacity: 0; pointer-events: none; visibility: visible; transition: opacity .12s ease;
  }
  .mdv-block:hover > .mdv-tools, .mdv-li:hover > .mdv-tools, .mdv-tools:focus-within { opacity: 1; pointer-events: auto; }
  .mdv-root.is-editing .mdv-block[data-editing="true"] > .mdv-tools { opacity: 1; pointer-events: auto; }
  .mdv-root[data-mode="view"] .mdv-tools { display: none !important; }
  .mdv-tool {
    display: inline-flex; align-items: center; justify-content: center;
    width: 22px; height: 22px; padding: 0; border: 0; border-radius: 5px;
    background: transparent; color: var(--mdv-muted);
  }
  .mdv-tool:hover { background: var(--mdv-raised); color: var(--mdv-text); }
  .mdv-tool svg { width: 14px; height: 14px; }
  .mdv-menu {
    position: fixed; z-index: 3000; min-width: 188px; padding: 5px;
    border: 1px solid var(--mdv-border); border-radius: 9px;
    background: var(--mdv-overlay); box-shadow: var(--mdv-menu-shadow);
  }
  .mdv-menu-item {
    display: flex; align-items: center; gap: 8px; width: 100%;
    padding: 6px 8px; border: 0; border-radius: 6px;
    background: transparent; color: var(--mdv-text); font-size: 12.5px; text-align: left;
  }
  .mdv-menu-item:hover:not(:disabled) { background: var(--mdv-raised); }
  .mdv-menu-item.danger { color: var(--mdv-error); }
  .mdv-menu-item svg { width: 14px; height: 14px; color: var(--mdv-muted); }
  .mdv-menu-item.danger svg { color: var(--mdv-error); }
  .mdv-menu-sep { height: 1px; margin: 4px 6px; background: var(--mdv-border); }

  /* Inline editor */
  .mdv-editor-wrap { position: absolute; z-index: 20; }
  .mdv-editor {
    display: block; width: 100%; min-height: 34px; margin: 0;
    padding: 5px 8px; border: 1px solid var(--mdv-accent); border-radius: 8px;
    background: var(--mdv-surface); color: var(--mdv-text);
    box-shadow: 0 0 0 3px var(--mdv-soft), 0 10px 28px rgba(0, 0, 0, .1);
    outline: none; resize: none; overflow: hidden;
    white-space: pre-wrap; overflow-wrap: anywhere;
  }
  .mdv-editor::placeholder { color: var(--mdv-muted); }
  .mdv-editor.is-code { font-family: var(--mdv-mono); }

  /* Empty state */
  .mdv-empty { width: min(560px, 100%); text-align: center; }
  .mdv-empty-icon { width: 54px; height: 54px; margin: 0 auto 18px; color: var(--mdv-accent); }
  .mdv-empty-title { margin: 0 0 7px; font-size: 21px; font-weight: 650; letter-spacing: -.01em; }
  .mdv-empty-text { max-width: 46ch; margin: 0 auto 22px; color: var(--mdv-muted); font-size: 13.5px; line-height: 1.62; }
  .mdv-open-row { display: flex; gap: 8px; max-width: 470px; margin: 0 auto 18px; }
  .mdv-input {
    flex: 1 1 auto; min-width: 0; height: 34px; padding: 0 10px;
    border: 1px solid var(--mdv-border); border-radius: 8px;
    background: var(--mdv-surface); color: var(--mdv-text); font-size: 13px; outline: none;
  }
  .mdv-input:focus { border-color: var(--mdv-accent); box-shadow: 0 0 0 3px var(--mdv-soft); }
  .mdv-recent { max-width: 470px; margin: 0 auto; padding-top: 12px; border-top: 1px solid var(--mdv-border); text-align: left; }
  .mdv-recent-title { margin: 0 0 6px; font-size: 10.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--mdv-muted); }
  .mdv-recent-item {
    display: flex; flex-direction: column; gap: 1px; width: 100%;
    padding: 6px 8px; border: 0; border-radius: 6px; background: transparent; text-align: left;
  }
  .mdv-recent-item:hover { background: var(--mdv-raised); }
  .mdv-recent-name { font-size: 12.5px; font-weight: 550; }
  .mdv-recent-path { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10.5px; color: var(--mdv-muted); }
  .mdv-empty-tip { margin: 18px 0 0; font-size: 11.5px; color: var(--mdv-muted); }

  /* Status bar */
  .mdv-status {
    display: flex; align-items: center; gap: 10px; flex: 0 0 auto;
    min-height: 30px; padding: 0 14px; border-top: 1px solid var(--mdv-border);
    background: var(--mdv-surface); color: var(--mdv-muted); font-size: 11.5px;
  }
  .mdv-status-group { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .mdv-status-hint { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mdv-status-spacer { flex: 1 1 auto; }
  .mdv-status-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--mdv-success); flex: 0 0 auto; }
  .mdv-status-dot.is-dirty { background: var(--mdv-warn); }
  .mdv-status-dot.is-error { background: var(--mdv-error); }

  /* Toasts */
  .mdv-toast-layer {
    position: absolute; right: 16px; bottom: 42px; z-index: 2200;
    display: flex; flex-direction: column; gap: 6px; pointer-events: none;
  }
  .mdv-toast {
    max-width: 380px; padding: 8px 12px;
    border: 1px solid var(--mdv-border); border-radius: 8px;
    background: var(--mdv-overlay); color: var(--mdv-text);
    box-shadow: var(--mdv-menu-shadow); font-size: 12.5px; line-height: 1.45;
    animation: mdv-toast-in .16s ease-out;
  }
  .mdv-toast.is-error { border-color: color-mix(in srgb, var(--mdv-error) 45%, var(--mdv-border)); }
  @keyframes mdv-toast-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }

  /* Modal */
  .mdv-modal-layer {
    position: fixed; inset: 0; z-index: 2500; display: flex; align-items: center; justify-content: center;
    padding: 24px; background: rgba(0, 0, 0, .38);
  }
  .mdv-modal {
    display: flex; flex-direction: column; width: min(560px, 100%);
    max-height: min(760px, calc(100vh - 48px));
    border: 1px solid var(--mdv-border); border-radius: 14px;
    background: var(--mdv-overlay); box-shadow: 0 24px 64px rgba(0, 0, 0, .3); overflow: hidden;
  }
  .mdv-modal.is-wide { width: min(720px, 100%); }
  .mdv-modal-head { display: flex; align-items: center; gap: 10px; padding: 14px 16px; border-bottom: 1px solid var(--mdv-border); }
  .mdv-modal-title { flex: 1 1 auto; margin: 0; font-size: 14px; font-weight: 650; }
  .mdv-modal-body { flex: 1 1 auto; min-height: 0; padding: 16px; overflow: auto; font-size: 13px; line-height: 1.62; }
  .mdv-modal-actions { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 16px; border-top: 1px solid var(--mdv-border); }
  .mdv-modal-actions .mdv-btn { height: 30px; padding: 0 12px; border-color: var(--mdv-border); }
  .mdv-modal-actions .mdv-btn.primary { border-color: transparent; }

  /* File browser */
  .mdv-browser { display: flex; flex-direction: column; gap: 10px; min-height: 320px; }
  .mdv-browser-bar { display: flex; align-items: center; gap: 5px; }
  .mdv-browser-path { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--mdv-mono); font-size: 11px; color: var(--mdv-muted); }
  .mdv-browser-list { min-height: 170px; max-height: 330px; overflow: auto; border: 1px solid var(--mdv-border); border-radius: 9px; }
  .mdv-entry {
    display: flex; align-items: center; gap: 9px; width: 100%;
    padding: 7px 10px; border: 0; border-bottom: 1px solid var(--mdv-border);
    background: transparent; color: var(--mdv-text); text-align: left; font-size: 12.5px;
  }
  .mdv-entry:last-child { border-bottom: 0; }
  .mdv-entry:hover { background: var(--mdv-raised); }
  .mdv-entry-icon { flex: 0 0 auto; width: 16px; height: 16px; color: var(--mdv-muted); }
  .mdv-entry-icon svg { width: 16px; height: 16px; }
  .mdv-entry-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mdv-entry-meta { flex: 0 0 auto; font-size: 10.5px; color: var(--mdv-muted); }
  .mdv-browser-empty { padding: 30px 16px; text-align: center; color: var(--mdv-muted); font-size: 12.5px; }
  .mdv-browser-error { padding: 16px; color: var(--mdv-error); font-size: 12.5px; }
  .mdv-browser-foot { display: flex; gap: 8px; }
  .mdv-browser-foot .mdv-input { height: 32px; }

  @media (max-width: 900px) {
    .mdv-body { grid-template-columns: minmax(0, 1fr); }
    .mdv-toc { display: none; }
    .mdv-doc { padding: 34px 30px 48px; }
  }
  @media (max-width: 720px) {
    .mdv-toolbar { flex-wrap: wrap; min-height: 0; padding: 8px 10px; }
    .mdv-file { order: 3; flex-basis: 100%; }
    .mdv-actions { margin-left: auto; }
    .mdv-btn .mdv-btn-label { display: none; }
    .mdv-main { padding: 0 10px; }
    .mdv-doc { margin: 12px auto 28px; padding: 24px 18px 36px; border-radius: 10px; }
    .mdv-doc { font-size: 15px; }
    .mdv-banner { flex-wrap: wrap; }
  }
  @media (prefers-reduced-motion: reduce) {
    .mdv-root *, .mdv-root *::before, .mdv-root *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
  }
  `;

  /* ==========================================================================
     Core: source-mapped Markdown model
     ========================================================================== */
  const Core = (() => {
    const ESCAPABLE = /[\\`*{}\[\]()#+\-.!_>~|]/;

    function detectEol(text) {
      let crlf = 0;
      let lf = 0;
      for (let i = 0; i < text.length; i += 1) {
        if (text.charCodeAt(i) !== 10) continue;
        if (i > 0 && text.charCodeAt(i - 1) === 13) crlf += 1;
        else lf += 1;
      }
      return crlf > lf ? '\r\n' : '\n';
    }

    function splitLines(text) {
      const lines = [];
      if (!text) return lines;
      let pos = 0;
      while (pos < text.length) {
        const nl = text.indexOf('\n', pos);
        if (nl === -1) {
          const content = text.slice(pos);
          lines.push({ start: pos, content, sep: '', end: pos + content.length });
          break;
        }
        const raw = text.slice(pos, nl + 1);
        let content = raw.slice(0, -1);
        let sep = '\n';
        if (content.endsWith('\r')) {
          content = content.slice(0, -1);
          sep = '\r\n';
        }
        lines.push({ start: pos, content, sep, end: pos + content.length });
        pos = nl + 1;
      }
      return lines;
    }

    function isBlank(text) {
      return /^[ \t]*$/.test(text);
    }

    function indentWidth(text) {
      let width = 0;
      for (const ch of text) width += ch === '\t' ? 4 : 1;
      return width;
    }

    function leadingIndent(text) {
      const match = /^[ \t]*/.exec(text);
      return match ? match[0] : '';
    }

    function listMarker(text) {
      const match = /^([ \t]*)([-+*]|\d{1,9}[.)])([ \t]+|$)(.*)$/.exec(text);
      if (!match) return null;
      if (/^ {0,3}((\*[ \t]*){3,}|(-[ \t]*){3,}|(_[ \t]*){3,})$/.test(text)) return null;
      return {
        rawIndent: match[1],
        indent: indentWidth(match[1]),
        marker: match[2],
        spacing: match[3],
        content: match[4],
        ordered: /^\d/.test(match[2]),
        number: /^\d/.test(match[2]) ? Number.parseInt(match[2], 10) : 1,
      };
    }

    function isTableDelimiter(text) {
      if (!text.includes('-')) return false;
      let trimmed = text.trim();
      if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
      if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
      const cells = trimmed.split('|');
      if (cells.length === 0) return false;
      return cells.every((cell) => /^[ \t]*:?-+:?[ \t]*$/.test(cell));
    }

    function linkDefinition(text) {
      const match = /^ {0,3}\[([^\]]+)\]:[ \t]*<?([^\s>]+)>?(?:[ \t]+["'(](.*?)["')])?[ \t]*$/.exec(text);
      if (!match) return null;
      return { id: match[1], href: match[2], title: match[3] || '' };
    }

    function cleanHeadingText(text) {
      return String(text || '').replace(/[ \t]+#+[ \t]*$/, '').trim();
    }

    function slugify(text) {
      return String(text || '')
        .replace(/[`*_~]/g, '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s-]/gu, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .slice(0, 64);
    }

    function parseFrontmatter(lines) {
      const entries = [];
      for (const line of lines) {
        const trimmed = line.content.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const colon = trimmed.indexOf(':');
        if (colon > 0) {
          const key = trimmed.slice(0, colon).trim();
          let value = trimmed.slice(colon + 1).trim();
          if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
          }
          entries.push({ key, value });
        } else {
          entries.push({ key: '', value: trimmed });
        }
      }
      return entries;
    }

    function splitTableRow(text) {
      let row = text.trim();
      if (row.startsWith('|')) row = row.slice(1);
      if (row.endsWith('|')) row = row.slice(0, -1);
      const cells = [];
      let buffer = '';
      for (let i = 0; i < row.length; i += 1) {
        const ch = row[i];
        if (ch === '\\' && row[i + 1] === '|') {
          buffer += '|';
          i += 1;
          continue;
        }
        if (ch === '|') {
          cells.push(buffer.trim());
          buffer = '';
          continue;
        }
        buffer += ch;
      }
      cells.push(buffer.trim());
      return cells;
    }

    function parseTable(lines, start, end) {
      const headers = splitTableRow(lines[start].content);
      const delimiters = splitTableRow(lines[start + 1].content);
      const aligns = delimiters.map((cell) => {
        const t = cell.trim();
        const left = t.startsWith(':');
        const right = t.endsWith(':');
        if (left && right) return 'center';
        if (right) return 'right';
        if (left) return 'left';
        return null;
      });
      const rows = [];
      for (let i = start + 2; i <= end; i += 1) {
        rows.push(splitTableRow(lines[i].content));
      }
      return { headers, aligns, rows };
    }

    function isBlockStart(lines, index) {
      const text = lines[index].content;
      if (isBlank(text)) return true;
      if (/^ {0,3}(`{3,}|~{3,})/.test(text)) return true;
      if (/^ {0,3}#{1,6}(?:[ \t]|$)/.test(text)) return true;
      if (/^ {0,3}>/.test(text)) return true;
      if (/^ {0,3}((\*[ \t]*){3,}|(-[ \t]*){3,}|(_[ \t]*){3,})$/.test(text)) return true;
      if (listMarker(text)) return true;
      if (/^ {0,3}<([a-zA-Z][\w-]*)(?:\s|>|\/)/.test(text) || /^ {0,3}<!--/.test(text)) return true;
      if (index + 1 < lines.length && isTableDelimiter(lines[index + 1].content) && text.includes('|')) return true;
      if (index + 1 < lines.length && /^ {0,3}(=+|-+)[ \t]*$/.test(lines[index + 1].content)) return true;
      if (linkDefinition(text)) return true;
      return false;
    }

    function parseDocument(source) {
      const text = String(source == null ? '' : source);
      const bom = text.charCodeAt(0) === 0xfeff ? '\ufeff' : '';
      const body = bom ? text.slice(1) : text;
      const eol = detectEol(body);
      const lines = splitLines(body);
      const blocks = [];
      const refs = Object.create(null);

      let i = 0;
      while (i < lines.length) {
        const line = lines[i];
        if (isBlank(line.content)) {
          i += 1;
          continue;
        }

        const start = i;
        let end = i;
        let type = 'paragraph';
        let extra = null;

        const emit = (blockType, blockEnd, blockExtra) => {
          const first = lines[start];
          const last = lines[blockEnd];
          blocks.push({
            id: 'b' + blocks.length,
            index: blocks.length,
            type: blockType,
            start: first.start,
            end: last.end,
            sep: last.sep,
            text: body.slice(first.start, last.end),
            line: start + 1,
            ...(blockExtra || {}),
          });
        };

        // YAML frontmatter, only at the top of the file.
        if (i === 0 && /^---[ \t]*$/.test(line.content)) {
          let j = 1;
          let closed = false;
          while (j < lines.length) {
            const t = lines[j].content.trim();
            if (t === '---' || t === '...') {
              closed = true;
              break;
            }
            j += 1;
          }
          if (closed) {
            end = j;
            emit('frontmatter', end, { entries: parseFrontmatter(lines.slice(1, j)) });
            i = j + 1;
            continue;
          }
        }

        // Fenced code.
        const fenceMatch = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line.content);
        if (fenceMatch) {
          const fence = fenceMatch[1];
          const fenceChar = fence[0];
          const fenceLength = fence.length;
          let j = i + 1;
          let closed = false;
          while (j < lines.length) {
            const close = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(lines[j].content);
            if (close && close[1][0] === fenceChar && close[1].length >= fenceLength) {
              closed = true;
              break;
            }
            j += 1;
          }
          end = closed ? j : lines.length - 1;
          const info = fenceMatch[2].trim();
          emit('code', end, {
            info,
            language: info.split(/\s+/)[0] || '',
            code: lines.slice(i + 1, closed ? j : lines.length).map((entry) => entry.content).join('\n'),
            fenced: closed,
          });
          i = end + 1;
          continue;
        }

        // ATX heading.
        const atx = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/.exec(line.content);
        if (atx) {
          emit('heading', i, { level: atx[1].length, heading: cleanHeadingText(atx[2] || '') });
          i += 1;
          continue;
        }

        // Thematic break.
        if (/^ {0,3}((\*[ \t]*){3,}|(-[ \t]*){3,}|(_[ \t]*){3,})$/.test(line.content)) {
          emit('hr', i);
          i += 1;
          continue;
        }

        // Blockquote.
        if (/^ {0,3}>/.test(line.content)) {
          const quoteLines = [];
          let j = i;
          while (j < lines.length) {
            const current = lines[j].content;
            if (/^ {0,3}>/.test(current)) {
              quoteLines.push(current.replace(/^ {0,3}> ?/, ''));
              j += 1;
              continue;
            }
            if (isBlank(current) && j + 1 < lines.length && /^ {0,3}>/.test(lines[j + 1].content)) {
              quoteLines.push('');
              j += 1;
              continue;
            }
            break;
          }
          end = j - 1;
          emit('quote', end, { quote: quoteLines.join('\n') });
          i = j;
          continue;
        }

        // Table.
        if (line.content.includes('|') && i + 1 < lines.length && isTableDelimiter(lines[i + 1].content)) {
          let j = i + 2;
          while (j < lines.length && !isBlank(lines[j].content) && lines[j].content.includes('|')) j += 1;
          end = j - 1;
          emit('table', end, { table: parseTable(lines, i, end) });
          i = j;
          continue;
        }

        // List item. Each item is its own block so one item can be edited
        // without touching its siblings; the renderer rebuilds nesting.
        const marker = listMarker(line.content);
        if (marker) {
          let j = i + 1;
          const continuation = [];
          while (j < lines.length) {
            const current = lines[j].content;
            if (isBlank(current)) break;
            if (listMarker(current)) break;
            if (indentWidth(leadingIndent(current)) > marker.indent) {
              continuation.push(current);
              j += 1;
              continue;
            }
            break;
          }
          end = j - 1;
          const task = /^\[([ xX])\](?:[ \t]+|$)/.exec(marker.content);
          const itemContent = task ? marker.content.slice(task[0].length) : marker.content;
          emit('listItem', end, {
            indent: marker.indent,
            rawIndent: marker.rawIndent,
            marker: marker.marker,
            ordered: marker.ordered,
            number: marker.number,
            checked: task ? task[1].toLowerCase() === 'x' : null,
            itemContent,
            continuation,
            itemText: [itemContent, ...continuation.map((entry) => entry.replace(/^[ \t]+/, ''))].join('\n'),
          });
          i = j;
          continue;
        }

        // Setext heading.
        if (i + 1 < lines.length && /^ {0,3}(=+|-+)[ \t]*$/.test(lines[i + 1].content)) {
          end = i + 1;
          emit('heading', end, {
            level: lines[i + 1].content.trim()[0] === '=' ? 1 : 2,
            heading: line.content.trim(),
          });
          i = i + 2;
          continue;
        }

        // Raw HTML block.
        if (/^ {0,3}<([a-zA-Z][\w-]*)(?:\s|>|\/)/.test(line.content) || /^ {0,3}<!--/.test(line.content)) {
          let j = i + 1;
          while (j < lines.length && !isBlank(lines[j].content)) j += 1;
          end = j - 1;
          emit('html', end, { html: lines.slice(i, j).map((entry) => entry.content).join('\n') });
          i = j;
          continue;
        }

        // Link reference definition.
        const definition = linkDefinition(line.content);
        if (definition) {
          refs[definition.id.toLowerCase()] = { href: definition.href, title: definition.title };
          emit('definition', i, {
            refId: definition.id,
            href: definition.href,
            title: definition.title,
          });
          i += 1;
          continue;
        }

        // Paragraph.
        let j = i + 1;
        while (j < lines.length && !isBlank(lines[j].content) && !isBlockStart(lines, j)) j += 1;
        end = j - 1;
        emit('paragraph', end);
        i = j;
      }

      assignHeadingIds(blocks);
      return { source: text, bom, body, eol, lines, blocks, refs };
    }

    function assignHeadingIds(blocks) {
      const used = new Map();
      for (const block of blocks) {
        if (block.type !== 'heading') continue;
        const base = slugify(block.heading) || 'section';
        const count = used.get(base) || 0;
        used.set(base, count + 1);
        block.anchorId = count === 0 ? 'mdv-' + base : 'mdv-' + base + '-' + (count + 1);
      }
    }

    function normalizeDisplay(text) {
      return String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    }

    function toEol(text, eol) {
      return normalizeDisplay(text).replace(/\n/g, eol);
    }

    function stripOneTrailingNewline(text) {
      return text.endsWith('\n') ? text.slice(0, -1) : text;
    }

    function replaceBlockSource(doc, index, displayText) {
      const block = doc.blocks[index];
      if (!block) return doc.bom + doc.body;
      const text = stripOneTrailingNewline(normalizeDisplay(displayText));
      const replacement = toEol(text, doc.eol);
      return doc.bom + doc.body.slice(0, block.start) + replacement + doc.body.slice(block.end);
    }

    function insertBlockSource(doc, afterIndex, displayText) {
      const text = normalizeDisplay(displayText).replace(/\n+$/, '');
      if (!text) return doc.bom + doc.body;
      const eol = doc.eol;
      const converted = toEol(text, eol);
      if (afterIndex == null || afterIndex < 0 || !doc.blocks[afterIndex]) {
        return doc.bom + converted + eol + doc.body;
      }
      const block = doc.blocks[afterIndex];
      const pos = block.end + block.sep.length;
      const rest = doc.body.slice(pos);
      const before = block.sep ? eol : eol + eol;
      const after = rest === '' || rest.startsWith(eol) ? '' : eol;
      return doc.bom + doc.body.slice(0, pos) + before + converted + eol + after + rest;
    }

    function deleteBlockSource(doc, index) {
      const block = doc.blocks[index];
      if (!block) return doc.bom + doc.body;
      const from = block.start;
      const to = block.end + block.sep.length;
      const left = doc.body.slice(0, from);
      const right = doc.body.slice(to);
      let joined;
      if (left === '' && right.startsWith(doc.eol)) {
        joined = right.slice(doc.eol.length);
      } else if (left.endsWith(doc.eol) && right.startsWith(doc.eol)) {
        joined = left + right.slice(doc.eol.length);
      } else if (right === '' && left.endsWith(doc.eol + doc.eol)) {
        joined = left.slice(0, -doc.eol.length);
      } else {
        joined = left + right;
      }
      return doc.bom + joined;
    }

    function moveBlockSource(doc, index, delta) {
      const target = index + delta;
      if (Math.abs(delta) !== 1) return null;
      if (target < 0 || target >= doc.blocks.length) return null;
      const first = Math.min(index, target);
      const second = Math.max(index, target);
      const x = doc.blocks[first];
      const y = doc.blocks[second];
      const gap = doc.body.slice(x.end + x.sep.length, y.start);
      const newBody = doc.body.slice(0, x.start)
        + y.text + x.sep + gap + x.text + y.sep
        + doc.body.slice(y.end + y.sep.length);
      return doc.bom + newBody;
    }

    function splitBlockSource(doc, index, caret, currentValue) {
      const block = doc.blocks[index];
      if (!block) return null;
      if (block.type === 'code' || block.type === 'table' || block.type === 'html' || block.type === 'frontmatter') {
        return null;
      }
      const value = normalizeDisplay(currentValue == null ? block.text : currentValue);
      const at = Math.max(0, Math.min(Number(caret) || 0, value.length));
      const left = value.slice(0, at).replace(/\n+$/, '');
      const right = value.slice(at).replace(/^\n+/, '');
      let separator;
      if (block.type === 'listItem') {
        const match = /^([ \t]*)([-+*]|\d{1,9}[.)])([ \t]+|$)/.exec(value);
        separator = doc.eol + (match ? match[1] + match[2] + ' ' : (block.rawIndent || '') + (block.marker || '-') + ' ');
      } else if (block.type === 'quote') {
        separator = doc.eol + doc.eol + '> ';
      } else {
        separator = doc.eol + doc.eol;
      }
      return replaceBlockSource(doc, index, left + separator + right);
    }

    function toggleTaskSource(doc, index) {
      const block = doc.blocks[index];
      if (!block || block.type !== 'listItem' || block.checked === null) return null;
      const match = /^([ \t]*(?:[-+*]|\d{1,9}[.)])[ \t]+)\[([ xX])\]/.exec(block.text);
      if (!match) return null;
      const replacement = match[1] + (match[2].toLowerCase() === 'x' ? '[ ]' : '[x]');
      const newText = replacement + block.text.slice(match[0].length);
      return doc.bom + doc.body.slice(0, block.start) + newText + doc.body.slice(block.end);
    }

    function recreateSource(doc) {
      return doc.bom + doc.body;
    }

    return {
      parseDocument,
      replaceBlockSource,
      insertBlockSource,
      deleteBlockSource,
      moveBlockSource,
      splitBlockSource,
      toggleTaskSource,
      recreateSource,
      normalizeDisplay,
      detectEol,
      splitLines,
      isBlank,
      indentWidth,
      listMarker,
      isTableDelimiter,
      parseTable,
      parseFrontmatter,
      slugify,
    };
  })();

  if (typeof window === 'undefined') {
    globalThis.MarkdownViewerCore = Core;
    return;
  }

  window.MarkdownViewerCore = Core;

  /* ==========================================================================
     Browser-only UI
     ========================================================================== */
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ESCAPABLE_INLINE = /[\\`*{}\[\]()#+\-.!_>~|]/;

  const EN = {
    appTitle: 'Markdown Viewer',
    view: 'View',
    edit: 'Edit',
    save: 'Save',
    undo: 'Undo',
    redo: 'Redo',
    toggleToc: 'Table of contents',
    autosaveTooltip: 'Toggle autosave',
    restored: 'Restored unsaved edits from this session.',
    opened: 'Opened',
    emptyDoc: 'This document is empty. Switch to Edit and add a block.',
    addFirstBlock: 'Add block',
    saveAnyway: 'Save anyway',
    loading: 'Loading...',
    open: 'Open file',
    openPath: 'Open path',
    noFile: 'No file open',
    emptyTitle: 'Markdown Viewer',
    emptyText: 'Open a Markdown file to read it as a clean document, or switch to Edit and change any block in place.',
    pathPlaceholder: 'Absolute or relative path to a Markdown file',
    recent: 'Recent files',
    contents: 'Contents',
    noHeadings: 'This document has no headings.',
    blockActions: 'Block actions',
    addBlock: 'Add block below',
    moveUp: 'Move up',
    moveDown: 'Move down',
    splitBlock: 'Split at cursor',
    deleteBlock: 'Delete block',
    copy: 'Copy',
    copied: 'Copied code block',
    reload: 'Reload from disk',
    autosave: 'Autosave',
    on: 'On',
    off: 'Off',
    unsaved: 'Unsaved changes',
    saved: 'Saved',
    saving: 'Saving',
    editing: 'Editing',
    tocNoDoc: 'Open a file to see its headings.',
    conflict: 'Conflict',
    dismiss: 'Dismiss',
    keepEditing: 'Keep editing',
    overwrite: 'Overwrite',
    cancel: 'Cancel',
    discard: 'Discard changes',
    delete: 'Delete',
    discardTitle: 'Discard unsaved changes?',
    discardText: 'The document has changes that are not saved. Reloading replaces them with the file on disk.',
    overwriteTitle: 'Overwrite the file on disk?',
    overwriteText: 'The file changed after you opened it. Overwriting replaces the version on disk with your edits.',
    deleteTitle: 'Delete this block?',
    deleteText: 'The block is removed from the document. You can undo this with Ctrl+Z.',
    conflictText: 'The file changed on disk after you opened it. Your edits are not saved.',
    externalText: 'The file changed on disk.',
    removedText: 'The file is no longer on disk. Your editor still holds the last text.',
    reloadFromDisk: 'Reload from disk',
    loadFailed: 'Could not open the file.',
    saveFailed: 'Could not save the file.',
    noChanges: 'There are no changes to save.',
    sessionExpired: 'The Harness session expired. Reload the page and try again.',
    hostUnavailable: 'The Markdown Viewer host routes are unavailable. Reinstall or enable the plugin.',
    browserTitle: 'Open a Markdown file',
    parentFolder: 'Parent folder',
    noMarkdown: 'No folders or Markdown files here.',
    folder: 'Folder',
    file: 'Markdown file',
    addBlockPlaceholder: 'Write Markdown for a new block',
    editBlock: 'Edit block',
    linkToHeading: 'Link to this heading',
    toggleTask: 'Toggle task',
    pastedImage: 'pasted image',
    htmlEmpty: 'This HTML block has no visible content.',
    frontmatterEmpty: 'No simple key/value entries.',
    copyUnavailable: 'Copy is unavailable in this browser.',
    modeHintView: 'View mode. Switch to Edit to change blocks.',
    modeHintEdit: 'Esc finishes the block. Ctrl+Enter saves. Ctrl+B, Ctrl+I, Ctrl+K and Ctrl+` format.',
    words: 'words',
    lines: 'lines',
    statusView: 'View',
    statusEdit: 'Edit',
    splitUnavailable: 'Split is available for paragraphs, headings, quotes and list items.',
    menuOpen: 'Block menu',
    blockAdded: 'Block added',
    blockDeleted: 'Block deleted',
    reloaded: 'Reloaded from disk',
    saveConflict: 'Save refused: the file changed on disk.',
    saveOk: 'Saved',
    largeFile: 'This file is large. Rendering may take a moment.',
    imageTooLarge: 'That image is larger than 2 MB.',
    unsupportedFile: 'Only Markdown files can be opened here.',
    openFolder: 'Open folder',
    close: 'Close',
    browserEmpty: 'This folder is empty.',
    browserError: 'Could not list this folder.',
    pathRequired: 'Enter a path first.',
  };

  function makeTranslator(locale) {
    if (!locale || typeof locale.bind !== 'function') {
      return (key) => EN[key] || key;
    }
    let bound = null;
    try {
      bound = locale.bind('markdownViewer');
    } catch {
      bound = null;
    }
    return (key) => {
      if (bound) {
        try {
          const value = bound(key);
          if (typeof value === 'string' && value && value !== key) return value;
        } catch {
          /* fall through to English */
        }
      }
      return EN[key] || key;
    };
  }

  const ICONS = {
    doc: [
      ['path', { d: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z' }],
      ['path', { d: 'M14 3v5h5' }],
      ['path', { d: 'M9 13h6M9 17h4' }],
    ],
    folder: [
      ['path', { d: 'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' }],
    ],
    file: [
      ['path', { d: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z' }],
      ['path', { d: 'M14 3v5h5' }],
    ],
    save: [
      ['path', { d: 'M5 3h11l3 3v15H5z' }],
      ['path', { d: 'M8 3v6h8V3' }],
      ['path', { d: 'M8 14h8v7H8z' }],
    ],
    undo: [
      ['path', { d: 'M9 14 4 9l5-5' }],
      ['path', { d: 'M4 9h9a6 6 0 0 1 0 12h-3' }],
    ],
    redo: [
      ['path', { d: 'M15 14l5-5-5-5' }],
      ['path', { d: 'M20 9h-9a6 6 0 0 0 0 12h3' }],
    ],
    reload: [
      ['path', { d: 'M20 12a8 8 0 1 1-2.34-5.66' }],
      ['path', { d: 'M20 4v6h-6' }],
    ],
    toc: [
      ['path', { d: 'M4 6h16M4 12h16M4 18h10' }],
    ],
    eye: [
      ['path', { d: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z' }],
      ['circle', { cx: 12, cy: 12, r: 3 }],
    ],
    pencil: [
      ['path', { d: 'M4 20h4L20 8l-4-4L4 16z' }],
      ['path', { d: 'M14 6l4 4' }],
    ],
    plus: [
      ['path', { d: 'M12 5v14M5 12h14' }],
    ],
    more: [
      ['circle', { cx: 5, cy: 12, r: 1.4, fill: 'currentColor', stroke: 'none' }],
      ['circle', { cx: 12, cy: 12, r: 1.4, fill: 'currentColor', stroke: 'none' }],
      ['circle', { cx: 19, cy: 12, r: 1.4, fill: 'currentColor', stroke: 'none' }],
    ],
    up: [
      ['path', { d: 'M12 19V5' }],
      ['path', { d: 'M5 12l7-7 7 7' }],
    ],
    down: [
      ['path', { d: 'M12 5v14' }],
      ['path', { d: 'M5 12l7 7 7-7' }],
    ],
    close: [
      ['path', { d: 'M6 6l12 12M18 6 6 18' }],
    ],
    split: [
      ['path', { d: 'M12 3v18' }],
      ['path', { d: 'M8 7l-4 5 4 5' }],
      ['path', { d: 'M16 7l4 5-4 5' }],
    ],
    trash: [
      ['path', { d: 'M4 7h16' }],
      ['path', { d: 'M9 7V4h6v3' }],
      ['path', { d: 'M6 7l1 13h10l1-13' }],
      ['path', { d: 'M10 11v5M14 11v5' }],
    ],
    copy: [
      ['path', { d: 'M8 8h11v11H8z' }],
      ['path', { d: 'M5 16V5h11' }],
    ],
    chevronUp: [
      ['path', { d: 'M6 15l6-6 6 6' }],
    ],
    chevronDown: [
      ['path', { d: 'M6 9l6 6 6-6' }],
    ],
    external: [
      ['path', { d: 'M14 4h6v6' }],
      ['path', { d: 'M20 4 10 14' }],
      ['path', { d: 'M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4' }],
    ],
  };

  function icon(name, size) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size || 16));
    svg.setAttribute('height', String(size || 16));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    for (const [tag, attrs] of ICONS[name] || []) {
      const node = document.createElementNS(SVG_NS, tag);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
      svg.appendChild(node);
    }
    return svg;
  }

  function h(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  function makeButton(className, iconName, label, title) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = className;
    if (title) node.title = title;
    if (label) node.setAttribute('aria-label', label);
    if (iconName) node.appendChild(icon(iconName, 16));
    return node;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function formatBytes(value) {
    if (!Number.isFinite(value) || value < 0) return '';
    if (value < 1024) return value + ' B';
    if (value < 1024 * 1024) return (value / 1024).toFixed(1) + ' KB';
    return (value / (1024 * 1024)).toFixed(1) + ' MB';
  }

  class ApiError extends Error {
    constructor(message, code, status, data) {
      super(message);
      this.name = 'ApiError';
      this.code = code || 'error';
      this.status = status || 0;
      this.data = data || null;
    }
  }

  /* ------------------------------ inline Markdown ------------------------- */

  function countRun(source, start, ch) {
    let count = 0;
    while (source[start + count] === ch) count += 1;
    return count;
  }

  function findRun(source, start, ch, length) {
    let i = start;
    while (i < source.length) {
      if (source[i] === ch) {
        let run = 0;
        while (source[i + run] === ch) run += 1;
        if (run === length) return i;
        i += run;
      } else {
        i += 1;
      }
    }
    return -1;
  }

  function findDelimiter(source, start, delimiter) {
    let i = start;
    while (i < source.length) {
      if (source[i] === '\\') {
        i += 2;
        continue;
      }
      if (source.startsWith(delimiter, i)) {
        if (delimiter === '*' && source.startsWith('**', i)) {
          i += 2;
          continue;
        }
        return i;
      }
      i += 1;
    }
    return -1;
  }

  function findClosingParen(source, start) {
    let depth = 1;
    let i = start + 1;
    while (i < source.length) {
      const ch = source[i];
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '(') depth += 1;
      else if (ch === ')') {
        depth -= 1;
        if (depth === 0) return i;
      }
      i += 1;
    }
    return -1;
  }

  function findClosingBracket(source, start) {
    let depth = 1;
    let i = start + 1;
    while (i < source.length) {
      const ch = source[i];
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '[') depth += 1;
      else if (ch === ']') {
        depth -= 1;
        if (depth === 0) return i;
      }
      i += 1;
    }
    return -1;
  }

  function decodeEntities(text) {
    return String(text).replace(/&(#x?[0-9a-fA-F]+|amp|lt|gt|quot|apos|nbsp);/g, (match, body) => {
      if (body === 'amp') return '&';
      if (body === 'lt') return '<';
      if (body === 'gt') return '>';
      if (body === 'quot') return '"';
      if (body === 'apos') return "'";
      if (body === 'nbsp') return '\u00a0';
      const code = body[1] === 'x' || body[1] === 'X'
        ? Number.parseInt(body.slice(2), 16)
        : Number.parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return match;
      try {
        return String.fromCodePoint(code);
      } catch {
        return match;
      }
    });
  }

  function schemeOf(value) {
    // Control characters inside a scheme are stripped by the URL parser, so
    // "java\nscript:" must be classified as javascript before allowlisting.
    const compact = value.replace(/[\u0000-\u0020\u007f\u00a0\u200b-\u200f\u2028\u2029\ufeff]+/g, '');
    const match = /^([a-z][a-z0-9+.-]*):/i.exec(compact);
    if (!match) return null;
    return { scheme: match[1].toLowerCase(), compact };
  }

  function safeHref(raw) {
    const value = String(raw || '').trim();
    if (!value) return null;
    if (value.startsWith('#')) return value;
    const classified = schemeOf(value);
    if (classified) {
      return classified.scheme === 'http' || classified.scheme === 'https' || classified.scheme === 'mailto'
        ? classified.compact
        : null;
    }
    return value;
  }

  function resolveImageSource(raw, docPath) {
    const value = String(raw || '').trim();
    if (!value) return null;
    const classified = schemeOf(value);
    if (classified) {
      if (classified.scheme === 'http' || classified.scheme === 'https') return classified.compact;
      if (classified.scheme === 'data' && /^data:image\//i.test(classified.compact)) return classified.compact;
      return null;
    }
    if (value.startsWith('//')) return 'https:' + value;
    let decoded = value.split('#')[0].split('?')[0];
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      /* keep the raw spelling */
    }
    return '/api/markdown-viewer/image?path=' + encodeURIComponent(decoded)
      + '&base=' + encodeURIComponent(docPath || '');
  }

  function parseDestination(text) {
    let value = String(text || '').trim();
    let title = '';
    const titled = /^(.*?)\s+["'](.*)["']$/.exec(value);
    if (titled) {
      value = titled[1].trim();
      title = titled[2];
    }
    if (value.startsWith('<') && value.endsWith('>')) value = value.slice(1, -1);
    if (!value) return null;
    return { href: value, title };
  }

  function createLink(label, destination, context) {
    const href = safeHref(destination.href);
    if (!href) {
      const blocked = document.createElement('span');
      blocked.className = 'mdv-link-blocked';
      blocked.appendChild(renderInline(label, context));
      return blocked;
    }
    const anchor = document.createElement('a');
    anchor.href = href;
    if (destination.title) anchor.title = destination.title;
    if (/^https?:/i.test(href)) {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    }
    anchor.appendChild(renderInline(label, context));
    return anchor;
  }

  function createImage(alt, source, title, context) {
    const resolved = resolveImageSource(source, context.docPath);
    if (!resolved) {
      const fallback = document.createElement('span');
      fallback.className = 'mdv-link-blocked';
      fallback.textContent = alt || source;
      return fallback;
    }
    const image = document.createElement('img');
    image.src = resolved;
    image.alt = alt || '';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    if (title) image.title = title;
    return image;
  }

  function parseAutolinkAt(source, start) {
    const match = /^<((?:https?:\/\/|mailto:)[^>\s]+)>/.exec(source.slice(start));
    if (!match) return null;
    const href = safeHref(match[1]);
    if (!href) return null;
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.textContent = match[1];
    if (/^https?:/i.test(href)) {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    }
    return { node: anchor, end: start + match[0].length };
  }

  function parseLinkAt(source, start, context) {
    const close = findClosingBracket(source, start);
    if (close === -1) return null;
    const label = source.slice(start + 1, close);
    const after = close + 1;
    if (source[after] === '(') {
      const paren = findClosingParen(source, after);
      if (paren === -1) return null;
      const destination = parseDestination(source.slice(after + 1, paren));
      if (!destination) return null;
      return { node: createLink(label, destination, context), end: paren + 1 };
    }
    if (source[after] === '[') {
      const refClose = source.indexOf(']', after + 1);
      if (refClose === -1) return null;
      const id = source.slice(after + 1, refClose) || label;
      const ref = context.refs && context.refs[id.toLowerCase()];
      if (!ref) return null;
      return { node: createLink(label, ref, context), end: refClose + 1 };
    }
    const ref = context.refs && context.refs[label.toLowerCase()];
    if (ref) return { node: createLink(label, ref, context), end: close + 1 };
    return null;
  }

  function parseImageAt(source, start, context) {
    const bracket = start + 1;
    if (source[bracket] !== '[') return null;
    const close = findClosingBracket(source, bracket);
    if (close === -1) return null;
    const alt = source.slice(bracket + 1, close);
    const after = close + 1;
    if (source[after] === '(') {
      const paren = findClosingParen(source, after);
      if (paren === -1) return null;
      const destination = parseDestination(source.slice(after + 1, paren));
      if (!destination) return null;
      return { node: createImage(alt, destination.href, destination.title, context), end: paren + 1 };
    }
    if (source[after] === '[') {
      const refClose = source.indexOf(']', after + 1);
      if (refClose === -1) return null;
      const id = source.slice(after + 1, refClose) || alt;
      const ref = context.refs && context.refs[id.toLowerCase()];
      if (!ref) return null;
      return { node: createImage(alt, ref.href, ref.title, context), end: refClose + 1 };
    }
    const ref = context.refs && context.refs[alt.toLowerCase()];
    if (ref) return { node: createImage(alt, ref.href, ref.title, context), end: close + 1 };
    return null;
  }

  function renderInline(text, context) {
    const fragment = document.createDocumentFragment();
    const source = String(text == null ? '' : text);
    let index = 0;
    let buffer = '';
    const flush = () => {
      if (buffer) {
        fragment.appendChild(document.createTextNode(decodeEntities(buffer)));
        buffer = '';
      }
    };

    while (index < source.length) {
      const ch = source[index];
      if (ch === '\\' && index + 1 < source.length && ESCAPABLE_INLINE.test(source[index + 1])) {
        buffer += source[index + 1];
        index += 2;
        continue;
      }
      if (ch === '`') {
        const run = countRun(source, index, '`');
        const close = findRun(source, index + run, '`', run);
        if (close !== -1) {
          flush();
          const code = document.createElement('code');
          code.textContent = source.slice(index + run, close).replace(/^ /, '').replace(/ $/, '');
          fragment.appendChild(code);
          index = close + run;
          continue;
        }
      }
      if (ch === '!' && source[index + 1] === '[') {
        const image = parseImageAt(source, index, context);
        if (image) {
          flush();
          fragment.appendChild(image.node);
          index = image.end;
          continue;
        }
      }
      if (ch === '[') {
        const link = parseLinkAt(source, index, context);
        if (link) {
          flush();
          fragment.appendChild(link.node);
          index = link.end;
          continue;
        }
      }
      if (ch === '<') {
        const br = /^<br\s*\/?>/i.exec(source.slice(index));
        if (br) {
          flush();
          fragment.appendChild(document.createElement('br'));
          index += br[0].length;
          continue;
        }
        const auto = parseAutolinkAt(source, index);
        if (auto) {
          flush();
          fragment.appendChild(auto.node);
          index = auto.end;
          continue;
        }
      }
      if (ch === '*' || ch === '_' || ch === '~') {
        const doubled = source.startsWith(ch + ch, index);
        const delimiter = ch === '~' ? '~~' : (doubled ? ch + ch : ch);
        if (source.startsWith(delimiter, index)) {
          const close = findDelimiter(source, index + delimiter.length, delimiter);
          if (close !== -1 && close > index + delimiter.length) {
            flush();
            const tag = delimiter === '~~' ? 'del' : delimiter.length === 2 ? 'strong' : 'em';
            const node = document.createElement(tag);
            node.appendChild(renderInline(source.slice(index + delimiter.length, close), context));
            fragment.appendChild(node);
            index = close + delimiter.length;
            continue;
          }
        }
      }
      if (ch === '\n') {
        if (buffer.endsWith('  ')) {
          buffer = buffer.slice(0, -2);
          flush();
          fragment.appendChild(document.createElement('br'));
        } else {
          buffer += ' ';
        }
        index += 1;
        continue;
      }
      buffer += ch;
      index += 1;
    }
    flush();
    return fragment;
  }

  /* ------------------------------ HTML sanitizer -------------------------- */

  const SAFE_TAGS = new Set([
    'a', 'abbr', 'b', 'blockquote', 'br', 'caption', 'cite', 'code', 'col', 'colgroup',
    'dd', 'del', 'details', 'dfn', 'div', 'dl', 'dt', 'em', 'figcaption', 'figure',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'ins', 'kbd', 'li', 'mark',
    'ol', 'p', 'pre', 'q', 's', 'samp', 'section', 'small', 'span', 'strong', 'sub',
    'summary', 'sup', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'u', 'ul', 'var',
  ]);
  const DROP_TAGS = new Set([
    'audio', 'base', 'button', 'canvas', 'embed', 'form', 'frame', 'frameset', 'iframe',
    'input', 'link', 'math', 'meta', 'noscript', 'object', 'option', 'script', 'select',
    'source', 'style', 'svg', 'template', 'textarea', 'track', 'video', 'applet',
  ]);
  const SAFE_ATTRIBUTES = new Set([
    'align', 'alt', 'cite', 'colspan', 'datetime', 'dir', 'height', 'href', 'lang',
    'open', 'rowspan', 'span', 'src', 'start', 'title', 'type', 'width',
  ]);

  function sanitizeNode(source, context) {
    if (!source) return null;
    if (source.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(source.nodeValue || '');
    }
    if (source.nodeType !== Node.ELEMENT_NODE) return null;
    const tag = source.tagName.toLowerCase();
    if (DROP_TAGS.has(tag)) return null;
    if (!SAFE_TAGS.has(tag)) {
      const fragment = document.createDocumentFragment();
      for (const child of Array.from(source.childNodes)) {
        const safe = sanitizeNode(child, context);
        if (safe) fragment.appendChild(safe);
      }
      return fragment;
    }
    const element = document.createElement(tag);
    for (const attribute of Array.from(source.attributes)) {
      const name = attribute.name.toLowerCase();
      if (name.startsWith('on') || name === 'style' || name === 'srcdoc' || name === 'formaction' || name === 'xlink:href') continue;
      if (!SAFE_ATTRIBUTES.has(name) && !name.startsWith('aria-')) continue;
      let value = attribute.value;
      if (name === 'href') {
        const safe = safeHref(value);
        if (!safe) continue;
        value = safe;
        if (/^https?:/i.test(safe)) {
          element.setAttribute('target', '_blank');
          element.setAttribute('rel', 'noopener noreferrer');
        }
      }
      if (name === 'src') {
        const safe = resolveImageSource(value, context.docPath);
        if (!safe) continue;
        value = safe;
        element.setAttribute('loading', 'lazy');
        element.setAttribute('decoding', 'async');
        element.setAttribute('referrerpolicy', 'no-referrer');
      }
      element.setAttribute(name, value);
    }
    for (const child of Array.from(source.childNodes)) {
      const safe = sanitizeNode(child, context);
      if (safe) element.appendChild(safe);
    }
    return element;
  }

  function renderSafeHtml(html, context) {
    const parsed = new DOMParser().parseFromString(String(html || ''), 'text/html');
    const root = parsed.body || parsed.documentElement;
    const fragment = document.createDocumentFragment();
    for (const child of Array.from(root.childNodes)) {
      const safe = sanitizeNode(child, context);
      if (safe) fragment.appendChild(safe);
    }
    return fragment;
  }

  /* ------------------------------ syntax highlighting --------------------- */

  function normalizeLanguage(language) {
    const value = String(language || '').toLowerCase().split(/\s+/)[0];
    if (!value) return null;
    if (['js', 'javascript', 'jsx', 'ts', 'typescript', 'tsx', 'mjs', 'cjs'].includes(value)) return 'js';
    if (['json', 'jsonc'].includes(value)) return 'json';
    if (['html', 'xml', 'svg', 'xhtml'].includes(value)) return 'html';
    if (['css', 'scss', 'less'].includes(value)) return 'css';
    if (['bash', 'sh', 'shell', 'zsh', 'console'].includes(value)) return 'bash';
    if (['py', 'python'].includes(value)) return 'python';
    if (['sql'].includes(value)) return 'sql';
    return null;
  }

  const HIGHLIGHT_RULES = {
    js: [
      ['com', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y],
      ['str', /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/y],
      ['num', /\b(?:0[xX][0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b/y],
      ['key', /\b(?:const|let|var|function|return|if|else|for|while|do|class|extends|new|import|export|from|as|async|await|try|catch|finally|throw|typeof|instanceof|in|of|switch|case|break|continue|default|delete|void|yield|static|get|set|this|super|null|undefined|true|false)\b/y],
      ['fn', /[A-Za-z_$][\w$]*(?=\s*\()/y],
    ],
    json: [
      ['com', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y],
      ['str', /"(?:\\.|[^"\\])*"/y],
      ['num', /-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/y],
      ['key', /\b(?:true|false|null)\b/y],
    ],
    html: [
      ['com', /<!--[\s\S]*?-->/y],
      ['tag', /<\/?[A-Za-z][\w:-]*/y],
      ['attr', /\s+[A-Za-z_:][\w:.-]*(?=\s*=)/y],
      ['str', /"[^"]*"|'[^']*'/y],
      ['num', /\b\d+(?:\.\d+)?\b/y],
    ],
    css: [
      ['com', /\/\*[\s\S]*?\*\//y],
      ['str', /"[^"]*"|'[^']*'/y],
      ['key', /--?[A-Za-z][\w-]*(?=\s*:)|[A-Za-z-]+(?=\s*:)/y],
      ['num', /#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s|ms)?\b/y],
    ],
    bash: [
      ['com', /#[^\n]*/y],
      ['str', /"(?:\\.|[^"\\])*"|'[^']*'/y],
      ['var', /\$\{[^}]+\}|\$\w+/y],
      ['num', /\b\d+\b/y],
      ['key', /\b(?:if|then|else|elif|fi|for|in|do|done|while|until|case|esac|function|return|local|export|set|unset|source|echo|cd|read|exit|shift)\b/y],
    ],
    python: [
      ['com', /#[^\n]*/y],
      ['str', /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/y],
      ['num', /\b(?:0[xX][0-9a-fA-F]+|\d+(?:\.\d+)?)\b/y],
      ['key', /\b(?:def|class|return|if|elif|else|for|while|in|is|not|and|or|import|from|as|try|except|finally|with|lambda|yield|pass|break|continue|raise|global|nonlocal|None|True|False|self|async|await)\b/y],
      ['fn', /[A-Za-z_]\w*(?=\s*\()/y],
    ],
    sql: [
      ['com', /--[^\n]*|\/\*[\s\S]*?\*\//y],
      ['str', /'(?:''|[^'])*'/y],
      ['num', /\b\d+(?:\.\d+)?\b/y],
      ['key', /\b(?:select|from|where|insert|into|values|update|set|delete|create|table|alter|drop|join|left|right|inner|outer|on|group|by|order|having|limit|offset|as|and|or|not|null|primary|key|foreign|references)\b/iy],
    ],
  };

  function highlightCode(code, language) {
    const normalized = normalizeLanguage(language);
    const text = String(code == null ? '' : code);
    if (!normalized || text.length > 200000) return document.createTextNode(text);
    const rules = HIGHLIGHT_RULES[normalized];
    if (!rules) return document.createTextNode(text);

    const fragment = document.createDocumentFragment();
    let index = 0;
    let plain = '';
    const flush = () => {
      if (plain) {
        fragment.appendChild(document.createTextNode(plain));
        plain = '';
      }
    };
    while (index < text.length) {
      let matched = null;
      for (const [type, regex] of rules) {
        regex.lastIndex = index;
        const result = regex.exec(text);
        if (result && result.index === index && result[0].length > 0) {
          matched = { type, text: result[0] };
          break;
        }
      }
      if (matched) {
        flush();
        const span = document.createElement('span');
        span.className = 'mdv-tok-' + matched.type;
        span.textContent = matched.text;
        fragment.appendChild(span);
        index += matched.text.length;
      } else {
        plain += text[index];
        index += 1;
      }
    }
    flush();
    return fragment;
  }

  /* ------------------------------ block renderers ------------------------- */

  function appendTools(element, t) {
    const tools = document.createElement('span');
    tools.className = 'mdv-tools';
    tools.setAttribute('contenteditable', 'false');
    tools.addEventListener('mousedown', (event) => event.preventDefault());
    const add = makeButton('mdv-tool', 'plus', t('addBlock'), t('addBlock'));
    add.dataset.tool = 'add';
    const menu = makeButton('mdv-tool', 'more', t('blockActions'), t('blockActions'));
    menu.dataset.tool = 'menu';
    tools.appendChild(add);
    tools.appendChild(menu);
    element.appendChild(tools);
  }

  function renderCodeBlock(block, context, t) {
    const wrap = document.createElement('div');
    wrap.className = 'mdv-block mdv-code';
    wrap.dataset.blockId = block.id;

    const head = document.createElement('div');
    head.className = 'mdv-code-head';
    const language = document.createElement('span');
    language.className = 'mdv-code-lang';
    language.textContent = String(block.language || 'code').replace(/[^a-z0-9+#._-]/gi, '');
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'mdv-code-copy';
    copy.dataset.tool = 'copy';
    copy.appendChild(icon('copy', 12));
    copy.appendChild(document.createTextNode(t('copy')));
    head.appendChild(language);
    head.appendChild(copy);

    const pre = document.createElement('pre');
    const code = document.createElement('code');
    code.appendChild(highlightCode(block.code, block.language));
    pre.appendChild(code);
    wrap.appendChild(head);
    wrap.appendChild(pre);
    appendTools(wrap, t);
    return wrap;
  }

  function renderTableBlock(block, context, t) {
    const wrap = document.createElement('div');
    wrap.className = 'mdv-block mdv-table-wrap';
    wrap.dataset.blockId = block.id;
    const scroll = document.createElement('div');
    scroll.className = 'mdv-table-scroll';
    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    block.table.headers.forEach((cell, index) => {
      const th = document.createElement('th');
      const align = block.table.aligns[index];
      if (align) th.style.textAlign = align;
      th.appendChild(renderInline(cell, context));
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);
    if (block.table.rows.length) {
      const tbody = document.createElement('tbody');
      for (const row of block.table.rows) {
        const tr = document.createElement('tr');
        const width = Math.max(block.table.headers.length, row.length);
        for (let index = 0; index < width; index += 1) {
          const td = document.createElement('td');
          const align = block.table.aligns[index];
          if (align) td.style.textAlign = align;
          td.appendChild(renderInline(row[index] == null ? '' : row[index], context));
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
    }
    scroll.appendChild(table);
    wrap.appendChild(scroll);
    appendTools(wrap, t);
    return wrap;
  }

  function renderFrontmatterBlock(block, context, t) {
    const wrap = document.createElement('div');
    wrap.className = 'mdv-block mdv-frontmatter';
    wrap.dataset.blockId = block.id;
    const list = document.createElement('dl');
    if (block.entries && block.entries.length) {
      for (const entry of block.entries) {
        const dt = document.createElement('dt');
        dt.textContent = entry.key || 'value';
        const dd = document.createElement('dd');
        dd.appendChild(renderInline(entry.value, context));
        list.appendChild(dt);
        list.appendChild(dd);
      }
    } else {
      const dt = document.createElement('dt');
      dt.textContent = 'frontmatter';
      const dd = document.createElement('dd');
      dd.textContent = t('frontmatterEmpty');
      list.appendChild(dt);
      list.appendChild(dd);
    }
    wrap.appendChild(list);
    appendTools(wrap, t);
    return wrap;
  }

  function renderBlock(block, context, t) {
    let element;
    switch (block.type) {
      case 'heading': {
        const level = clamp(block.level || 1, 1, 6);
        element = document.createElement('h' + level);
        element.className = 'mdv-block mdv-heading';
        element.dataset.blockId = block.id;
        if (block.anchorId) element.id = block.anchorId;
        const anchor = document.createElement('a');
        anchor.className = 'mdv-anchor';
        anchor.href = '#' + (block.anchorId || '');
        anchor.textContent = '#';
        anchor.setAttribute('aria-label', t('linkToHeading'));
        element.appendChild(anchor);
        element.appendChild(renderInline(block.heading, context));
        break;
      }
      case 'code':
        return renderCodeBlock(block, context, t);
      case 'table':
        return renderTableBlock(block, context, t);
      case 'quote': {
        element = document.createElement('blockquote');
        element.className = 'mdv-block mdv-quote';
        element.dataset.blockId = block.id;
        const paragraphs = String(block.quote || '').split(/\n{2,}/);
        for (const paragraph of paragraphs) {
          const p = document.createElement('p');
          p.className = 'mdv-quote-p';
          p.appendChild(renderInline(paragraph.replace(/\n/g, ' '), context));
          element.appendChild(p);
        }
        break;
      }
      case 'hr': {
        element = document.createElement('div');
        element.className = 'mdv-block mdv-hr';
        element.dataset.blockId = block.id;
        element.appendChild(document.createElement('hr'));
        break;
      }
      case 'frontmatter':
        return renderFrontmatterBlock(block, context, t);
      case 'html': {
        element = document.createElement('div');
        element.className = 'mdv-block mdv-html';
        element.dataset.blockId = block.id;
        const safe = renderSafeHtml(block.html, context);
        if (safe.childNodes.length) {
          element.appendChild(safe);
        } else {
          const empty = document.createElement('span');
          empty.className = 'mdv-empty-doc';
          empty.textContent = t('htmlEmpty');
          element.appendChild(empty);
        }
        break;
      }
      case 'definition':
        return null;
      case 'paragraph':
      default: {
        element = document.createElement('p');
        element.className = 'mdv-block mdv-p';
        element.dataset.blockId = block.id;
        element.appendChild(renderInline(block.text, context));
        break;
      }
    }
    appendTools(element, t);
    return element;
  }

  function renderListItem(block, context, t) {
    const li = document.createElement('li');
    li.className = 'mdv-block mdv-li';
    li.dataset.blockId = block.id;
    if (block.checked !== null) {
      li.classList.add('is-task');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.className = 'mdv-task-box';
      box.checked = block.checked;
      box.disabled = context.mode !== 'edit';
      box.dataset.task = '1';
      box.setAttribute('aria-label', t('toggleTask'));
      li.appendChild(box);
    }
    const text = document.createElement('span');
    text.className = 'mdv-li-text';
    text.appendChild(renderInline(block.itemText, context));
    li.appendChild(text);
    appendTools(li, t);
    return li;
  }

  function buildListTree(items) {
    const root = { children: [], indent: -1, item: null };
    const stack = [root];
    for (const item of items) {
      while (stack.length > 1 && item.indent <= stack[stack.length - 1].indent) stack.pop();
      const parent = stack[stack.length - 1];
      const node = { item, children: [], indent: item.indent };
      parent.children.push(node);
      stack.push(node);
    }
    return root;
  }

  function renderListGroup(items, context, t) {
    const fragment = document.createDocumentFragment();
    const tree = buildListTree(items);
    const renderChildren = (node, container) => {
      let list = null;
      let ordered = null;
      for (const child of node.children) {
        if (!list || child.item.ordered !== ordered) {
          list = document.createElement(child.item.ordered ? 'ol' : 'ul');
          list.className = 'mdv-list';
          if (child.item.ordered && child.item.number !== 1) list.start = child.item.number;
          container.appendChild(list);
          ordered = child.item.ordered;
        }
        const li = renderListItem(child.item, context, t);
        list.appendChild(li);
        if (child.children.length) renderChildren(child, li);
      }
    };
    renderChildren(tree, fragment);
    return fragment;
  }

  function baseName(path) {
    const value = String(path == null ? '' : path).replace(/[\\/]+$/, '');
    const at = Math.max(value.lastIndexOf('/'), value.lastIndexOf('\\'));
    return at >= 0 ? value.slice(at + 1) : value;
  }

  function dirName(path) {
    const value = String(path == null ? '' : path);
    const at = Math.max(value.lastIndexOf('/'), value.lastIndexOf('\\'));
    if (at < 0) return '';
    if (at === 0) return '/';
    if (at === 2 && /^[A-Za-z]:/.test(value)) return value.slice(0, 3);
    return value.slice(0, at);
  }

  function isEditableTarget(target) {
    return target instanceof Element && Boolean(target.closest('textarea, input, [contenteditable="true"]'));
  }

  let lastSession = null;

  class MarkdownViewerController {
    constructor(host, env) {
      this.host = host;
      this.env = env || {};
      this.t = typeof this.env.translate === 'function' ? this.env.translate : makeTranslator(this.env.locale);
      this.source = '';
      this.doc = null;
      this.path = null;
      this.absPath = '';
      this.version = null;
      this.lastSavedSource = '';
      this.dirty = false;
      this.mode = 'view';
      this.tocOpen = true;
      this.autosave = false;
      this.history = [];
      this.future = [];
      this.editor = null;
      this.blockEls = new Map();
      this.headings = [];
      this.recent = [];
      this.lastDir = '';
      this.saving = false;
      this.polling = false;
      this.pollTimer = null;
      this.autosaveTimer = null;
      this.scrollFrame = 0;
      this.menu = null;
      this.menuOutside = null;
      this.modal = null;
      this.previousFocus = null;
      this.banner = null;
      this.externalVersion = null;
      this.destroyed = false;
      this._onKeyDown = (event) => this.handleWindowKeyDown(event);
      this._onBeforeUnload = (event) => this.handleBeforeUnload(event);
      this._onVisibility = () => { if (!document.hidden) this.poll(); };
      this._onResize = () => { if (this.editor) this.positionEditor(this.editor); };
    }

    mount() {
      if (!this.host || this.destroyed) return;
      this.root = h('div', 'mdv-root');
      this.root.dataset.mode = 'view';
      this.root.dataset.theme = this.initialScheme();
      this.root.dataset.toc = 'open';
      this.buildShell();
      this.host.appendChild(this.root);
      this.loadPreferences();
      this.root.dataset.toc = this.tocOpen ? 'open' : 'closed';
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('beforeunload', this._onBeforeUnload);
      window.addEventListener('resize', this._onResize);
      document.addEventListener('visibilitychange', this._onVisibility);
      this.restoreSession();
      this.updateUI();
      this.startPolling();
    }

    initialScheme() {
      const theme = this.env.theme;
      if (theme && typeof theme.getTheme === 'function') {
        try {
          const snapshot = theme.getTheme();
          if (snapshot && snapshot.active && snapshot.active.colorScheme) return snapshot.active.colorScheme;
        } catch {
          /* fall through */
        }
      }
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    applyTheme(snapshot) {
      if (!this.root) return;
      const scheme = snapshot && snapshot.active && snapshot.active.colorScheme
        ? snapshot.active.colorScheme
        : this.initialScheme();
      this.root.dataset.theme = scheme === 'dark' ? 'dark' : 'light';
    }

    readStorage(key) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    }

    writeStorage(key, value) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        /* storage may be unavailable */
      }
    }

    loadPreferences() {
      let recent = null;
      try {
        recent = JSON.parse(this.readStorage('mdv.recent.v1') || '[]');
      } catch {
        recent = null;
      }
      if (Array.isArray(recent)) {
        this.recent = recent
          .filter((entry) => entry && typeof entry.path === 'string')
          .slice(0, 8);
      }
      this.tocOpen = this.readStorage('mdv.toc.v1') !== 'closed';
      this.autosave = this.readStorage('mdv.autosave.v1') === 'on';
      this.lastDir = this.readStorage('mdv.lastDir.v1') || '';
    }

    saveSession() {
      lastSession = this.path
        ? {
            path: this.path,
            absPath: this.absPath || this.path,
            source: this.source,
            version: this.version,
            lastSavedSource: this.lastSavedSource,
            dirty: this.dirty,
          }
        : null;
    }

    restoreSession() {
      if (lastSession && lastSession.path) {
        this.path = lastSession.path;
        this.absPath = lastSession.absPath || lastSession.path;
        this.source = typeof lastSession.source === 'string' ? lastSession.source : '';
        this.doc = Core.parseDocument(this.source);
        this.version = lastSession.version;
        this.lastSavedSource = lastSession.lastSavedSource || '';
        this.dirty = Boolean(lastSession.dirty) || this.source !== this.lastSavedSource;
        this.renderAll({ preserveScroll: false });
        this.setMode('view');
        this.updateUI();
        if (this.dirty) this.toast(this.t('restored'));
      } else {
        this.renderEmpty();
      }
    }

    buildShell() {
      this.toolbarEl = this.buildToolbar();
      this.bannerEl = h('div', 'mdv-banner');
      this.bannerEl.hidden = true;
      this.tocEl = h('aside', 'mdv-toc');
      this.tocEl.setAttribute('aria-label', this.t('contents'));
      const tocTitle = h('div', 'mdv-toc-title', this.t('contents'));
      this.tocList = h('nav', 'mdv-toc-list');
      this.tocEl.append(tocTitle, this.tocList);
      this.mainEl = h('div', 'mdv-main');
      this.docEl = h('div', 'mdv-doc');
      this.docEl.setAttribute('role', 'document');
      this.mainEl.appendChild(this.docEl);
      this.bodyEl = h('div', 'mdv-body');
      this.bodyEl.append(this.tocEl, this.mainEl);
      this.statusEl = this.buildStatus();
      this.toastLayer = h('div', 'mdv-toast-layer');
      this.root.append(this.toolbarEl, this.bannerEl, this.bodyEl, this.statusEl, this.toastLayer);
      this.docEl.addEventListener('click', (event) => this.onDocClick(event));
      this.mainEl.addEventListener('scroll', () => this.onScroll(), { passive: true });
    }

    buildToolbar() {
      const toolbar = h('header', 'mdv-toolbar');
      const brand = h('div', 'mdv-brand');
      const mark = h('span', 'mdv-brand-icon');
      mark.appendChild(icon('doc', 17));
      brand.appendChild(mark);
      const file = h('div', 'mdv-file');
      this.fileNameEl = h('div', 'mdv-file-name');
      this.fileNameText = h('span', null, this.t('noFile'));
      this.dirtyEl = h('span', 'mdv-dirty');
      this.dirtyEl.hidden = true;
      this.fileNameEl.append(this.fileNameText, this.dirtyEl);
      this.filePathEl = h('div', 'mdv-file-path', '');
      file.append(this.fileNameEl, this.filePathEl);
      brand.appendChild(file);
      toolbar.appendChild(brand);

      const actions = h('div', 'mdv-actions');
      this.openBtn = this.labeledButton('folder', this.t('open'), this.t('open'), () => {
        this.openBrowser(this.lastDir || (this.path ? dirName(this.path) : ''));
      });
      actions.appendChild(this.openBtn);

      const mode = h('div', 'mdv-mode');
      this.viewBtn = h('button', null, this.t('view'));
      this.viewBtn.type = 'button';
      this.editBtn = h('button', null, this.t('edit'));
      this.editBtn.type = 'button';
      this.viewBtn.addEventListener('click', () => this.setMode('view'));
      this.editBtn.addEventListener('click', () => this.setMode('edit'));
      mode.append(this.viewBtn, this.editBtn);
      actions.appendChild(mode);

      actions.appendChild(h('span', 'mdv-sep'));
      this.saveBtn = this.labeledButton('save', this.t('save'), this.t('save') + ' (Ctrl+S)', () => this.save());
      this.saveBtn.classList.add('primary');
      actions.appendChild(this.saveBtn);

      this.undoBtn = makeButton('mdv-btn', 'undo', this.t('undo'), this.t('undo') + ' (Ctrl+Z)');
      this.undoBtn.addEventListener('click', () => this.undo());
      this.redoBtn = makeButton('mdv-btn', 'redo', this.t('redo'), this.t('redo') + ' (Ctrl+Y)');
      this.redoBtn.addEventListener('click', () => this.redo());
      actions.append(this.undoBtn, this.redoBtn);

      actions.appendChild(h('span', 'mdv-sep'));
      this.tocBtn = makeButton('mdv-btn', 'toc', this.t('toggleToc'), this.t('toggleToc'));
      this.tocBtn.addEventListener('click', () => this.setToc(!this.tocOpen));
      this.reloadBtn = makeButton('mdv-btn', 'reload', this.t('reload'), this.t('reload'));
      this.reloadBtn.addEventListener('click', () => this.reloadFromDisk());
      this.autosaveBtn = h('button', 'mdv-btn', this.t('autosave'));
      this.autosaveBtn.type = 'button';
      this.autosaveBtn.title = this.t('autosaveTooltip');
      this.autosaveBtn.addEventListener('click', () => this.setAutosave(!this.autosave));
      actions.append(this.tocBtn, this.reloadBtn, this.autosaveBtn);

      toolbar.appendChild(actions);
      return toolbar;
    }

    labeledButton(iconName, label, title, handler) {
      const button = makeButton('mdv-btn', iconName, title || label, title || label);
      button.appendChild(h('span', 'mdv-btn-label', label));
      if (handler) button.addEventListener('click', handler);
      return button;
    }

    buildStatus() {
      const status = h('footer', 'mdv-status');
      const left = h('div', 'mdv-status-group');
      this.statusDot = h('span', 'mdv-status-dot');
      this.statusText = h('span', null, '');
      left.append(this.statusDot, this.statusText);
      this.statusHint = h('span', 'mdv-status-hint', '');
      const spacer = h('span', 'mdv-status-spacer');
      const right = h('div', 'mdv-status-group');
      this.statusCounts = h('span', null, '');
      this.statusVersion = h('span', null, '');
      this.statusMode = h('span', null, '');
      right.append(this.statusCounts, this.statusVersion, this.statusMode);
      status.append(left, this.statusHint, spacer, right);
      return status;
    }

    setMode(mode) {
      const next = mode === 'edit' ? 'edit' : 'view';
      if (next === this.mode && this.mode === 'view') {
        this.updateUI();
        return;
      }
      if (next === 'view' && this.editor) this.commitEditor();
      this.mode = next;
      if (this.root) this.root.dataset.mode = next;
      for (const box of this.docEl.querySelectorAll('.mdv-task-box')) box.disabled = next !== 'edit';
      if (next === 'view') this.closeMenu();
      this.updateUI();
      if (this.editor) this.positionEditor(this.editor);
    }

    toggleMode() {
      this.setMode(this.mode === 'view' ? 'edit' : 'view');
    }

    updateUI() {
      if (!this.root) return;
      const hasDoc = Boolean(this.doc && this.path);
      this.root.dataset.mode = this.mode;
      this.root.dataset.toc = this.tocOpen && hasDoc ? 'open' : 'closed';
      this.viewBtn.setAttribute('aria-pressed', String(this.mode === 'view'));
      this.editBtn.setAttribute('aria-pressed', String(this.mode === 'edit'));
      this.viewBtn.disabled = !hasDoc;
      this.editBtn.disabled = !hasDoc;
      this.saveBtn.disabled = !hasDoc || this.saving || this.opening || (!this.dirty && !this.editor);
      this.undoBtn.disabled = !hasDoc || this.history.length === 0;
      this.redoBtn.disabled = !hasDoc || this.future.length === 0;
      this.reloadBtn.disabled = !hasDoc;
      this.tocBtn.disabled = !hasDoc || this.headings.length === 0;
      this.tocBtn.setAttribute('aria-pressed', String(this.tocOpen && hasDoc));
      this.autosaveBtn.disabled = !hasDoc;
      this.autosaveBtn.setAttribute('aria-pressed', String(this.autosave));
      this.fileNameText.textContent = hasDoc ? baseName(this.path) : this.t('noFile');
      this.filePathEl.textContent = hasDoc ? (this.absPath || this.path) : '';
      this.filePathEl.title = hasDoc ? (this.absPath || this.path) : '';
      this.dirtyEl.hidden = !hasDoc || !this.dirty;
      let state = this.t('saved');
      let dotClass = 'mdv-status-dot';
      if (this.saving) {
        state = this.t('saving');
      } else if (this.editor) {
        state = this.t('editing');
        dotClass += ' is-dirty';
      } else if (this.dirty) {
        state = this.t('unsaved');
        dotClass += ' is-dirty';
      } else if (this.externalVersion) {
        state = this.t('conflict');
        dotClass += ' is-error';
      }
      this.statusDot.className = dotClass;
      this.statusText.textContent = hasDoc ? state : '';
      this.statusHint.textContent = hasDoc
        ? (this.editor || this.mode === 'edit' ? this.t('modeHintEdit') : this.t('modeHintView'))
        : '';
      const words = this.source.trim() ? (this.source.trim().match(/\S+/g) || []).length : 0;
      const lines = this.source ? this.source.split(/\r\n|\n|\r/).length : 0;
      this.statusCounts.textContent = hasDoc ? `${words} ${this.t('words')} · ${lines} ${this.t('lines')}` : '';
      this.statusVersion.textContent = hasDoc && this.version ? String(this.version).slice(-8) : '';
      this.statusMode.textContent = hasDoc
        ? (this.mode === 'edit' ? this.t('statusEdit') : this.t('statusView'))
        : '';
    }

    renderContext() {
      return {
        refs: this.doc ? this.doc.refs : Object.create(null),
        docPath: this.absPath || this.path || '',
        mode: this.mode,
        t: this.t,
      };
    }

    renderEmpty() {
      this.doc = null;
      this.path = null;
      this.absPath = '';
      this.source = '';
      this.version = null;
      this.lastSavedSource = '';
      this.dirty = false;
      this.history = [];
      this.future = [];
      this.headings = [];
      this.blockEls.clear();
      this.closeMenu();
      this.clearBanner();
      this.docEl.classList.add('is-empty');
      clear(this.docEl);

      const empty = h('div', 'mdv-empty');
      const emptyIcon = h('div', 'mdv-empty-icon');
      emptyIcon.appendChild(icon('doc', 54));
      empty.appendChild(emptyIcon);
      empty.appendChild(h('h2', 'mdv-empty-title', this.t('emptyTitle')));
      empty.appendChild(h('p', 'mdv-empty-text', this.t('emptyText')));

      const primary = makeButton('mdv-btn primary', 'folder', this.t('open'), this.t('open'));
      primary.style.height = '36px';
      primary.style.padding = '0 14px';
      primary.appendChild(h('span', 'mdv-btn-label', this.t('open')));
      primary.addEventListener('click', () => this.openBrowser(this.lastDir));
      empty.appendChild(primary);

      const row = h('div', 'mdv-open-row');
      const input = h('input', 'mdv-input');
      input.type = 'text';
      input.placeholder = this.t('pathPlaceholder');
      input.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        const value = input.value.trim();
        if (!value) {
          this.toast(this.t('pathRequired'));
          return;
        }
        this.openPath(value);
      });
      const openPath = h('button', 'mdv-btn', this.t('openPath'));
      openPath.type = 'button';
      openPath.style.border = '1px solid var(--mdv-border)';
      openPath.addEventListener('click', () => {
        const value = input.value.trim();
        if (!value) {
          this.toast(this.t('pathRequired'));
          return;
        }
        this.openPath(value);
      });
      row.append(input, openPath);
      empty.appendChild(row);

      const recent = h('div', 'mdv-recent');
      this.renderRecentList(recent);
      if (recent.childNodes.length) empty.appendChild(recent);
      empty.appendChild(h('p', 'mdv-empty-tip', this.t('modeHintView')));
      this.docEl.appendChild(empty);
      this.buildToc();
      this.updateUI();
    }

    renderRecentList(container, options = {}) {
      if (!this.recent.length) return;
      container.appendChild(h('div', 'mdv-recent-title', this.t('recent')));
      for (const entry of this.recent) {
        const button = h('button', 'mdv-recent-item');
        button.type = 'button';
        button.title = entry.path;
        button.appendChild(h('span', 'mdv-recent-name', entry.name || baseName(entry.path)));
        button.appendChild(h('span', 'mdv-recent-path', entry.path));
        button.addEventListener('click', () => {
          this.openPath(entry.path);
          if (options.closeModal) this.closeModal();
        });
        container.appendChild(button);
      }
    }

    addRecent(path) {
      const name = baseName(path);
      this.recent = [{ path, name, at: Date.now() }, ...this.recent.filter((entry) => entry.path !== path)].slice(0, 8);
      this.writeStorage('mdv.recent.v1', JSON.stringify(this.recent));
    }

    removeRecent(path) {
      this.recent = this.recent.filter((entry) => entry.path !== path);
      this.writeStorage('mdv.recent.v1', JSON.stringify(this.recent));
    }

    renderAll(options = {}) {
      if (!this.doc) {
        this.renderEmpty();
        return;
      }
      const scroll = options.preserveScroll ? this.mainEl.scrollTop : 0;
      this.docEl.classList.remove('is-empty');
      clear(this.docEl);
      const context = this.renderContext();
      const blocks = this.doc.blocks;
      if (!blocks.length) {
        const empty = h('div', 'mdv-empty-doc');
        empty.appendChild(h('div', null, this.t('emptyDoc')));
        if (this.path) {
          const add = h('button', 'mdv-btn', this.t('addFirstBlock'));
          add.type = 'button';
          add.style.marginTop = '12px';
          add.style.border = '1px solid var(--mdv-border)';
          add.addEventListener('click', () => this.addBlockAfter(null));
          empty.appendChild(add);
        }
        this.docEl.appendChild(empty);
      } else {
        const fragment = document.createDocumentFragment();
        let index = 0;
        while (index < blocks.length) {
          if (blocks[index].type === 'listItem') {
            let end = index;
            while (end < blocks.length && blocks[end].type === 'listItem') end += 1;
            fragment.appendChild(renderListGroup(blocks.slice(index, end), context, this.t));
            index = end;
          } else {
            const element = renderBlock(blocks[index], context, this.t);
            if (element) fragment.appendChild(element);
            index += 1;
          }
        }
        this.docEl.appendChild(fragment);
      }
      this.indexBlockElements();
      this.mainEl.scrollTop = scroll;
      this.buildToc();
      this.updateUI();
      this.saveSession();
      if (options.scrollToId) {
        const target = this.blockEls.get(options.scrollToId);
        if (target) target.scrollIntoView({ block: 'nearest' });
      }
    }

    indexBlockElements() {
      this.blockEls.clear();
      for (const element of this.docEl.querySelectorAll('[data-block-id]')) {
        const id = element.dataset.blockId;
        if (id && !this.blockEls.has(id)) this.blockEls.set(id, element);
      }
    }

    buildToc() {
      if (!this.tocList) return;
      clear(this.tocList);
      this.headings = this.doc ? this.doc.blocks.filter((block) => block.type === 'heading') : [];
      if (!this.headings.length) {
        this.tocList.appendChild(h('div', 'mdv-toc-empty', this.doc ? this.t('noHeadings') : this.t('tocNoDoc')));
      } else {
        for (const block of this.headings) {
          const button = h('button', 'mdv-toc-item', String(block.heading || '').replace(/[`*_~]/g, ''));
          button.type = 'button';
          button.dataset.level = String(block.level || 1);
          button.dataset.target = block.anchorId || '';
          button.title = String(block.heading || '');
          button.addEventListener('click', () => this.scrollToHeading(block.anchorId));
          this.tocList.appendChild(button);
        }
      }
      if (this.tocBtn) this.tocBtn.disabled = !this.doc || !this.headings.length;
    }

    setToc(open) {
      this.tocOpen = Boolean(open);
      this.writeStorage('mdv.toc.v1', this.tocOpen ? 'open' : 'closed');
      this.updateUI();
      if (this.tocOpen && !this.headings.length) this.toast(this.t('noHeadings'));
      if (this.editor) this.positionEditor(this.editor);
    }

    scrollToHeading(id) {
      if (!id) return;
      const target = document.getElementById(id);
      if (!target) return;
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      for (const button of this.tocList.querySelectorAll('.mdv-toc-item')) {
        button.classList.toggle('is-active', button.dataset.target === id);
      }
    }

    onScroll() {
      if (this.scrollFrame) return;
      this.scrollFrame = window.requestAnimationFrame(() => {
        this.scrollFrame = 0;
        this.updateActiveHeading();
      });
    }

    updateActiveHeading() {
      if (!this.headings.length) return;
      const top = this.mainEl.getBoundingClientRect().top + 96;
      let active = this.headings[0];
      for (const block of this.headings) {
        if (!block.anchorId) continue;
        const element = document.getElementById(block.anchorId);
        if (!element) continue;
        if (element.getBoundingClientRect().top <= top) active = block;
        else break;
      }
      for (const button of this.tocList.querySelectorAll('.mdv-toc-item')) {
        button.classList.toggle('is-active', button.dataset.target === (active && active.anchorId));
      }
    }

    markDirty() {
      this.dirty = this.source !== this.lastSavedSource;
      this.updateUI();
      this.saveSession();
    }

    pushHistory() {
      this.history.push(this.source);
      if (this.history.length > 100) this.history.shift();
      this.future.length = 0;
      this.updateUI();
    }

    undo() {
      if (this.editor || !this.history.length) return;
      this.future.push(this.source);
      this.source = this.history.pop();
      this.doc = Core.parseDocument(this.source);
      this.renderAll({ preserveScroll: true });
      this.dirty = this.source !== this.lastSavedSource;
      this.updateUI();
      this.saveSession();
    }

    redo() {
      if (this.editor || !this.future.length) return;
      this.history.push(this.source);
      this.source = this.future.pop();
      this.doc = Core.parseDocument(this.source);
      this.renderAll({ preserveScroll: true });
      this.dirty = this.source !== this.lastSavedSource;
      this.updateUI();
      this.saveSession();
    }

    applySource(newSource, options = {}) {
      const oldDoc = this.doc;
      const oldBlocks = oldDoc ? oldDoc.blocks : [];
      const oldIndex = options.editedIndex;
      const oldType = options.oldType;
      this.source = newSource;
      this.doc = Core.parseDocument(newSource);
      this.dirty = this.source !== this.lastSavedSource;

      let replaced = false;
      if (oldIndex != null && oldBlocks[oldIndex] && this.doc.blocks.length === oldBlocks.length) {
        const newBlock = this.doc.blocks[oldIndex];
        const oldElement = this.blockEls.get(oldBlocks[oldIndex].id);
        if (newBlock && oldElement && newBlock.type === oldType) {
          const compatible = newBlock.type !== 'listItem'
            || (newBlock.indent === oldBlocks[oldIndex].indent && newBlock.ordered === oldBlocks[oldIndex].ordered);
          if (compatible) {
            if (newBlock.type === 'listItem' && oldElement.querySelector(':scope > .mdv-list')) {
              replaced = false;
            } else {
              const replacement = newBlock.type === 'listItem'
                ? renderListItem(newBlock, this.renderContext(), this.t)
                : renderBlock(newBlock, this.renderContext(), this.t);
              if (replacement) {
                oldElement.replaceWith(replacement);
                this.indexBlockElements();
                this.buildToc();
                this.updateUI();
                replaced = true;
              }
            }
          }
        }
      }
      if (!replaced) this.renderAll({ preserveScroll: true });
      this.updateUI();
      this.saveSession();
    }

    openEditor(block, options = {}) {
      if (!this.doc || !block || this.mode !== 'edit') return;
      if (this.editor) {
        const index = this.editor.index;
        this.commitEditor();
        if (!this.doc || !this.doc.blocks.length) return;
        block = this.doc.blocks[Math.min(index, this.doc.blocks.length - 1)];
        if (!block) return;
      }
      const element = this.blockEls.get(block.id);
      if (!element || element.dataset.editing === 'true') return;

      let spacer = element;
      const restore = [];
      if (block.type === 'listItem') {
        const text = element.querySelector(':scope > .mdv-li-text');
        const box = element.querySelector(':scope > .mdv-task-box');
        if (text) {
          spacer = text;
          restore.push(() => {
            text.style.visibility = '';
            text.style.display = '';
            text.style.height = '';
            text.style.overflow = '';
          });
          text.style.visibility = 'hidden';
          text.style.display = 'block';
          text.style.overflow = 'hidden';
        }
        if (box) {
          restore.push(() => { box.style.visibility = ''; });
          box.style.visibility = 'hidden';
        }
        restore.push(() => { element.style.listStyle = ''; });
        element.style.listStyle = 'none';
      } else {
        restore.push(() => {
          element.style.visibility = '';
          element.style.height = '';
          element.style.overflow = '';
        });
        element.style.visibility = 'hidden';
        element.style.overflow = 'hidden';
      }
      element.dataset.editing = 'true';

      const wrap = h('div', 'mdv-editor-wrap');
      const ta = document.createElement('textarea');
      ta.className = 'mdv-editor' + (block.type === 'code' || block.type === 'table' || block.type === 'frontmatter' ? ' is-code' : '');
      ta.value = Core.normalizeDisplay(block.text);
      ta.rows = 1;
      ta.spellcheck = false;
      ta.setAttribute('aria-label', this.t('editBlock'));
      const computed = getComputedStyle(spacer);
      const monospace = block.type === 'code' || block.type === 'table' || block.type === 'frontmatter';
      ta.style.fontFamily = monospace ? 'var(--mdv-mono)' : computed.fontFamily;
      ta.style.fontSize = monospace ? '12.75px' : computed.fontSize;
      ta.style.lineHeight = computed.lineHeight;
      ta.style.fontWeight = computed.fontWeight;
      ta.style.fontStyle = computed.fontStyle;
      ta.style.letterSpacing = computed.letterSpacing;
      ta.style.textAlign = computed.textAlign;
      wrap.appendChild(ta);
      this.docEl.appendChild(wrap);

      const editor = {
        block,
        index: block.index,
        el: element,
        spacer,
        wrap,
        ta,
        original: ta.value,
        caretLine: options.caretLine || 0,
        closing: false,
        virtual: false,
        restore,
      };
      this.editor = editor;
      this.root.classList.add('is-editing');
      this.positionEditor(editor);
      this.autoGrowEditor(editor);
      this.updateUI();

      ta.addEventListener('input', () => this.onEditorInput());
      ta.addEventListener('keydown', (event) => this.onEditorKeyDown(event));
      ta.addEventListener('blur', () => this.onEditorBlur());
      ta.addEventListener('paste', (event) => this.onEditorPaste(event));
      ta.addEventListener('dragover', (event) => event.preventDefault());
      ta.addEventListener('drop', (event) => this.onEditorDrop(event));

      window.requestAnimationFrame(() => {
        if (this.destroyed || this.editor !== editor) return;
        ta.focus({ preventScroll: true });
        this.setCaretLine(ta, editor.caretLine);
        const mainRect = this.mainEl.getBoundingClientRect();
        const rect = wrap.getBoundingClientRect();
        if (rect.bottom > mainRect.bottom - 16) {
          this.mainEl.scrollTop += rect.bottom - mainRect.bottom + 28;
        }
        this.updateUI();
      });
    }

    openVirtualEditor(block, geometry) {
      const wrap = h('div', 'mdv-editor-wrap');
      wrap.style.left = Math.max(0, geometry.left) + 'px';
      wrap.style.top = Math.max(0, geometry.top) + 'px';
      wrap.style.width = Math.max(180, geometry.width) + 'px';
      const ta = document.createElement('textarea');
      ta.className = 'mdv-editor';
      ta.placeholder = this.t('addBlockPlaceholder');
      ta.rows = 1;
      ta.spellcheck = false;
      ta.setAttribute('aria-label', this.t('editBlock'));
      const computed = getComputedStyle(this.docEl);
      ta.style.fontFamily = computed.fontFamily;
      ta.style.fontSize = '15.5px';
      ta.style.lineHeight = '1.72';
      wrap.appendChild(ta);
      this.docEl.appendChild(wrap);

      const editor = {
        block,
        index: block.index,
        el: null,
        spacer: null,
        wrap,
        ta,
        original: '',
        caretLine: 0,
        closing: false,
        virtual: true,
        restore: [],
      };
      this.editor = editor;
      this.root.classList.add('is-editing');
      this.autoGrowEditor(editor);
      this.updateUI();
      ta.addEventListener('input', () => this.onEditorInput());
      ta.addEventListener('keydown', (event) => this.onEditorKeyDown(event));
      ta.addEventListener('blur', () => this.onEditorBlur());
      ta.addEventListener('paste', (event) => this.onEditorPaste(event));
      ta.addEventListener('dragover', (event) => event.preventDefault());
      ta.addEventListener('drop', (event) => this.onEditorDrop(event));
      window.requestAnimationFrame(() => {
        if (this.destroyed || this.editor !== editor) return;
        ta.focus({ preventScroll: true });
      });
    }

    positionEditor(editor) {
      if (!editor || !editor.wrap || !editor.spacer) return;
      const cardRect = this.docEl.getBoundingClientRect();
      const outer = editor.el ? editor.el.getBoundingClientRect() : null;
      const inner = editor.spacer.getBoundingClientRect();
      const isList = editor.block && editor.block.type === 'listItem';
      const left = (isList && outer ? outer.left : inner.left) - cardRect.left - this.docEl.clientLeft;
      const top = inner.top - cardRect.top - this.docEl.clientTop;
      const width = isList && outer ? outer.width : inner.width;
      const height = inner.height;
      editor.wrap.style.left = Math.max(0, left) + 'px';
      editor.wrap.style.top = Math.max(0, top) + 'px';
      editor.wrap.style.width = Math.max(120, width) + 'px';
      editor.wrap.style.minHeight = Math.max(34, height) + 'px';
    }

    autoGrowEditor(editor) {
      if (!editor || !editor.ta) return;
      const ta = editor.ta;
      ta.style.height = 'auto';
      const height = Math.max(34, ta.scrollHeight);
      ta.style.height = height + 'px';
      if (editor.spacer) editor.spacer.style.height = height + 'px';
      editor.wrap.style.minHeight = height + 'px';
    }

    setCaretLine(ta, line) {
      const lines = ta.value.split('\n');
      const target = clamp(Number(line) || 0, 0, Math.max(0, lines.length - 1));
      let offset = 0;
      for (let index = 0; index < target; index += 1) offset += lines[index].length + 1;
      ta.setSelectionRange(offset, offset);
    }

    onEditorInput() {
      if (!this.editor) return;
      this.autoGrowEditor(this.editor);
      this.updateUI();
    }

    onEditorBlur() {
      if (!this.editor || this.editor.closing) return;
      this.commitEditor();
    }

    onEditorKeyDown(event) {
      const editor = this.editor;
      if (!editor || event.target !== editor.ta) return;
      const ta = editor.ta;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (this.menu) this.closeMenu();
        else this.commitEditor();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        this.commitEditor({ save: true });
        return;
      }
      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey) {
        const key = event.key.toLowerCase();
        if (key === 'b') {
          event.preventDefault();
          this.applyFormat('bold');
          return;
        }
        if (key === 'i') {
          event.preventDefault();
          this.applyFormat('italic');
          return;
        }
        if (key === 'k') {
          event.preventDefault();
          this.applyFormat('link');
          return;
        }
        if (key === '`') {
          event.preventDefault();
          this.applyFormat('code');
          return;
        }
      }
      if (event.key === 'Tab') {
        event.preventDefault();
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        ta.setRangeText('  ', start, end, 'end');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      if (event.key === 'Enter' && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey && !editor.virtual) {
        const block = editor.block;
        const splittable = block.type === 'paragraph' || block.type === 'heading'
          || block.type === 'quote' || block.type === 'listItem';
        if (!splittable) return;
        const value = ta.value;
        const start = ta.selectionStart;
        const lineStart = value.lastIndexOf('\n', start - 1) + 1;
        let lineEnd = value.indexOf('\n', start);
        if (lineEnd === -1) lineEnd = value.length;
        const line = value.slice(lineStart, lineEnd);
        if (line.trim() !== '') return;
        event.preventDefault();
        const tail = value.slice(lineEnd + 1).replace(/^\n+/, '');
        if (tail.trim() === '') {
          const before = value.slice(0, lineStart).replace(/\n+$/, '');
          const index = editor.index;
          this.commitEditor({ value: before });
          this.addBlockAfter(index);
        } else {
          this.applyEditorSplit(lineStart);
        }
      }
    }

    onEditorPaste(event) {
      const items = event.clipboardData && event.clipboardData.items;
      if (!items) return;
      for (const item of items) {
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (!file) continue;
          event.preventDefault();
          this.insertImageFile(file);
          return;
        }
      }
    }

    onEditorDrop(event) {
      const files = event.dataTransfer && event.dataTransfer.files;
      if (!files || !files.length) return;
      for (const file of files) {
        if (file.type && file.type.startsWith('image/')) {
          event.preventDefault();
          this.insertImageFile(file);
          return;
        }
      }
    }

    insertImageFile(file) {
      if (file.size > 2 * 1024 * 1024) {
        this.toast(this.t('imageTooLarge'), 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        if (!dataUrl) return;
        this.insertAtCaret('![' + this.t('pastedImage') + '](' + dataUrl + ')');
      };
      reader.onerror = () => this.toast(this.t('imageTooLarge'), 'error');
      reader.readAsDataURL(file);
    }

    insertAtCaret(text) {
      const editor = this.editor;
      if (!editor) return;
      const ta = editor.ta;
      ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.focus();
    }

    applyFormat(kind) {
      const editor = this.editor;
      if (!editor) return;
      const ta = editor.ta;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const selected = ta.value.slice(start, end);
      if (kind === 'link') {
        const label = selected || 'text';
        const url = /^https?:\/\//i.test(selected) ? selected : 'https://';
        const replacement = '[' + label + '](' + url + ')';
        ta.setRangeText(replacement, start, end, 'end');
        const urlStart = start + label.length + 3;
        ta.setSelectionRange(urlStart, urlStart + url.length);
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.focus();
        return;
      }
      const marker = kind === 'bold' ? '**' : kind === 'italic' ? '*' : '`';
      if (selected.length >= marker.length * 2 && selected.startsWith(marker) && selected.endsWith(marker)) {
        const inner = selected.slice(marker.length, -marker.length);
        ta.setRangeText(inner, start, end, 'end');
        ta.setSelectionRange(start, start + inner.length);
      } else {
        ta.setRangeText(marker + selected + marker, start, end, 'end');
        ta.setSelectionRange(start + marker.length, start + marker.length + selected.length);
      }
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.focus();
    }

    commitEditor(options = {}) {
      const editor = this.editor;
      if (!editor || editor.closing) return;
      let value = options.value != null ? String(options.value) : editor.ta.value;
      value = Core.normalizeDisplay(value).replace(/\n+$/, '');
      const original = Core.normalizeDisplay(editor.original).replace(/\n+$/, '');
      const changed = value !== original;
      editor.closing = true;
      this.closeEditorDom(editor);
      this.editor = null;

      if (editor.virtual) {
        if (!value) {
          this.updateUI();
          return;
        }
        const anchor = editor.block.anchor || null;
        const afterIndex = anchor
          ? anchor.index
          : (this.doc && this.doc.blocks.length ? this.doc.blocks.length - 1 : null);
        this.pushHistory();
        this.source = Core.insertBlockSource(this.doc, afterIndex, value);
        this.doc = Core.parseDocument(this.source);
        this.renderAll({ preserveScroll: true });
        const target = this.doc.blocks[afterIndex == null ? 0 : Math.min(afterIndex + 1, this.doc.blocks.length - 1)];
        if (target) {
          const element = this.blockEls.get(target.id);
          if (element) element.scrollIntoView({ block: 'nearest' });
        }
        this.markDirty();
        this.scheduleAutosave();
        if (options.save) this.save();
        return;
      }

      if (!changed) {
        this.updateUI();
        return;
      }

      const index = editor.index;
      const oldType = editor.block.type;
      this.pushHistory();
      if (!value) {
        this.source = Core.deleteBlockSource(this.doc, index);
        this.doc = Core.parseDocument(this.source);
        this.renderAll({ preserveScroll: true });
        this.markDirty();
        this.scheduleAutosave();
        if (options.save) this.save();
        return;
      }
      this.source = Core.replaceBlockSource(this.doc, index, value);
      this.applySource(this.source, { editedIndex: index, oldType });
      this.markDirty();
      this.scheduleAutosave();
      if (options.save) this.save();
    }

    closeEditorDom(editor) {
      if (!editor) return;
      for (const restore of editor.restore || []) {
        try {
          restore();
        } catch {
          /* ignore */
        }
      }
      if (editor.el) delete editor.el.dataset.editing;
      if (editor.wrap && editor.wrap.parentNode) editor.wrap.parentNode.removeChild(editor.wrap);
      if (this.root) this.root.classList.remove('is-editing');
      if (this.editor === editor) this.editor = null;
    }

    addBlockAfter(index) {
      if (this.editor) this.commitEditor();
      if (!this.doc || !this.root) return;
      const blocks = this.doc.blocks;
      let anchor = null;
      if (typeof index === 'number' && blocks[index]) anchor = blocks[index];
      else if (blocks.length) anchor = blocks[blocks.length - 1];
      const cardRect = this.docEl.getBoundingClientRect();
      let left = 56;
      let top = 48;
      let width = Math.max(240, this.docEl.clientWidth - 112);
      if (anchor) {
        const element = this.blockEls.get(anchor.id);
        if (element) {
          const rect = element.getBoundingClientRect();
          left = rect.left - cardRect.left - this.docEl.clientLeft;
          top = rect.bottom - cardRect.top - this.docEl.clientTop + 6;
          width = rect.width;
        }
      }
      const virtual = {
        id: '__new__',
        index: anchor ? anchor.index : -1,
        type: 'paragraph',
        start: anchor ? anchor.end + anchor.sep.length : 0,
        end: 0,
        sep: '',
        text: '',
        virtual: true,
        anchor,
      };
      this.openVirtualEditor(virtual, { left, top, width });
    }

    deleteBlock(index) {
      if (this.editor) this.commitEditor();
      if (!this.doc || !this.doc.blocks[index]) return;
      this.pushHistory();
      this.source = Core.deleteBlockSource(this.doc, index);
      this.doc = Core.parseDocument(this.source);
      this.renderAll({ preserveScroll: true });
      this.markDirty();
      this.scheduleAutosave();
    }

    moveBlock(index, delta) {
      if (this.editor) this.commitEditor();
      if (!this.doc) return;
      const newSource = Core.moveBlockSource(this.doc, index, delta);
      if (!newSource) return;
      this.pushHistory();
      this.source = newSource;
      this.doc = Core.parseDocument(this.source);
      this.renderAll({ preserveScroll: true });
      const moved = this.doc.blocks[index + delta];
      if (moved) {
        const element = this.blockEls.get(moved.id);
        if (element) element.scrollIntoView({ block: 'nearest' });
      }
      this.markDirty();
      this.scheduleAutosave();
    }

    applyEditorSplit(caret) {
      const editor = this.editor;
      if (!editor || editor.virtual) return false;
      const index = editor.index;
      const newSource = Core.splitBlockSource(this.doc, index, caret, editor.ta.value);
      if (!newSource) return false;
      this.pushHistory();
      editor.closing = true;
      this.closeEditorDom(editor);
      this.editor = null;
      this.source = newSource;
      this.doc = Core.parseDocument(this.source);
      this.renderAll({ preserveScroll: true });
      this.markDirty();
      this.scheduleAutosave();
      const target = this.doc.blocks[Math.min(index + 1, this.doc.blocks.length - 1)];
      if (target) this.openEditor(target, { caretLine: 0 });
      return true;
    }

    splitAtCursor() {
      const editor = this.editor;
      if (!editor || editor.virtual || !this.applyEditorSplit(editor.ta.selectionStart)) {
        this.toast(this.t('splitUnavailable'));
      }
    }

    openBlockMenu(anchorButton, block) {
      this.closeMenu();
      const menu = h('div', 'mdv-menu');
      const item = (iconName, label, handler, options = {}) => {
        const button = h('button', 'mdv-menu-item');
        button.type = 'button';
        button.appendChild(icon(iconName, 14));
        button.appendChild(h('span', null, label));
        if (options.disabled) button.disabled = true;
        if (options.danger) button.classList.add('danger');
        button.addEventListener('click', () => {
          this.closeMenu();
          if (!button.disabled) handler();
        });
        return button;
      };
      menu.appendChild(item('plus', this.t('addBlock'), () => this.addBlockAfter(block.index)));
      const noSplit = block.type === 'code' || block.type === 'table' || block.type === 'html' || block.type === 'frontmatter';
      menu.appendChild(item('split', this.t('splitBlock'), () => this.splitAtCursor(), {
        disabled: noSplit || !this.editor || this.editor.virtual || this.editor.index !== block.index,
      }));
      menu.appendChild(h('div', 'mdv-menu-sep'));
      menu.appendChild(item('up', this.t('moveUp'), () => this.moveBlock(block.index, -1), {
        disabled: block.index === 0,
      }));
      menu.appendChild(item('down', this.t('moveDown'), () => this.moveBlock(block.index, 1), {
        disabled: block.index === this.doc.blocks.length - 1,
      }));
      menu.appendChild(h('div', 'mdv-menu-sep'));
      menu.appendChild(item('trash', this.t('deleteBlock'), () => this.deleteBlock(block.index), { danger: true }));
      menu.addEventListener('mousedown', (event) => event.preventDefault());
      this.root.appendChild(menu);
      this.menu = menu;
      this.menuOutside = (event) => {
        if (this.menu && !this.menu.contains(event.target)) this.closeMenu();
      };
      document.addEventListener('pointerdown', this.menuOutside, true);
      const rect = anchorButton.getBoundingClientRect();
      menu.style.left = rect.left + 'px';
      menu.style.top = (rect.bottom + 4) + 'px';
      const menuRect = menu.getBoundingClientRect();
      if (menuRect.right > window.innerWidth - 8) {
        menu.style.left = Math.max(8, window.innerWidth - menuRect.width - 8) + 'px';
      }
      if (menuRect.bottom > window.innerHeight - 8) {
        menu.style.top = Math.max(8, rect.top - menuRect.height - 4) + 'px';
      }
    }

    closeMenu() {
      if (this.menu && this.menu.parentNode) this.menu.parentNode.removeChild(this.menu);
      this.menu = null;
      if (this.menuOutside) {
        document.removeEventListener('pointerdown', this.menuOutside, true);
        this.menuOutside = null;
      }
    }

    toggleTask(block) {
      if (this.mode !== 'edit' || !this.doc) return;
      const newSource = Core.toggleTaskSource(this.doc, block.index);
      if (!newSource) return;
      this.pushHistory();
      this.source = newSource;
      this.doc = Core.parseDocument(this.source);
      this.renderAll({ preserveScroll: true });
      this.markDirty();
      this.scheduleAutosave();
    }

    copyCode(button) {
      const wrap = button.closest('.mdv-code');
      const code = wrap ? wrap.querySelector('code') : null;
      const text = code ? code.textContent || '' : '';
      const done = () => this.toast(this.t('copied'));
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => this.fallbackCopy(text, done));
      } else {
        this.fallbackCopy(text, done);
      }
    }

    fallbackCopy(text, done) {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.left = '-9999px';
      area.style.top = '0';
      this.root.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
        done();
      } catch {
        this.toast(this.t('copyUnavailable'), 'error');
      } finally {
        if (area.parentNode) area.parentNode.removeChild(area);
      }
    }

    onDocClick(event) {
      if (this.modal) return;
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const tool = target.closest('[data-tool]');
      if (tool) {
        event.preventDefault();
        event.stopPropagation();
        const action = tool.dataset.tool;
        if (action === 'copy') {
          this.copyCode(tool);
          return;
        }
        const blockElement = tool.closest('[data-block-id]');
        const block = blockElement ? this.findBlock(blockElement.dataset.blockId) : null;
        if (!block) return;
        if (action === 'add') this.addBlockAfter(block.index);
        else if (action === 'menu') this.openBlockMenu(tool, block);
        return;
      }
      if (this.mode !== 'edit') return;
      const blockElement = target.closest('[data-block-id]');
      if (!blockElement) return;
      const block = this.findBlock(blockElement.dataset.blockId);
      if (!block) return;
      if (target.closest('a')) event.preventDefault();
      if (target.closest('.mdv-task-box')) {
        event.preventDefault();
        this.toggleTask(block);
        return;
      }
      event.preventDefault();
      const line = this.caretLineFor(block, blockElement, event.clientY);
      this.openEditor(block, { caretLine: line });
    }

    findBlock(id) {
      if (!this.doc) return null;
      return this.doc.blocks.find((block) => block.id === id) || null;
    }

    caretLineFor(block, blockElement, clientY) {
      const target = block.type === 'listItem'
        ? (blockElement.querySelector(':scope > .mdv-li-text') || blockElement)
        : blockElement;
      const computed = getComputedStyle(target);
      const lineHeight = Number.parseFloat(computed.lineHeight)
        || (Number.parseFloat(computed.fontSize) || 16) * 1.5;
      const rect = target.getBoundingClientRect();
      const top = rect.top + (Number.parseFloat(computed.paddingTop) || 0);
      return Math.max(0, Math.floor((clientY - top) / lineHeight));
    }

    async api(name, payload) {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 20000);
      try {
        let response;
        try {
          response = await fetch('/api/markdown-viewer/' + name, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload || {}),
            credentials: 'same-origin',
            signal: controller.signal,
          });
        } catch (error) {
          if (error && error.name === 'AbortError') throw new ApiError('The request timed out.', 'timeout');
          throw new ApiError('Could not reach the Harness.', 'network');
        }
        const text = await response.text();
        let data = null;
        try {
          data = text ? JSON.parse(text) : {};
        } catch {
          data = null;
        }
        if (response.status === 401) throw new ApiError(this.t('sessionExpired'), 'auth', 401, data);
        if (response.status === 403) throw new ApiError('Request blocked by the Harness origin policy.', 'forbidden', 403, data);
        if (response.status === 404 && !data) throw new ApiError(this.t('hostUnavailable'), 'unavailable', 404);
        if (!response.ok) {
          throw new ApiError(
            (data && data.message) || ('HTTP ' + response.status),
            (data && data.code) || 'http',
            response.status,
            data,
          );
        }
        if (data && data.ok === false) {
          throw new ApiError(data.message || 'Request failed.', data.code || 'error', response.status, data);
        }
        return data || {};
      } finally {
        window.clearTimeout(timeout);
      }
    }

    handleApiError(error, fallback) {
      if (error && error.code === 'conflict' && error.data && error.data.current) {
        this.showConflict(error.data.current);
        return;
      }
      if (error && error.code === 'missing') {
        this.showBanner('removed');
        return;
      }
      if (error && error.code === 'auth') {
        this.toast(this.t('sessionExpired'), 'error');
        return;
      }
      if (error && error.code === 'unavailable') {
        this.toast(this.t('hostUnavailable'), 'error');
        return;
      }
      const message = error && error.message ? error.message : String(error || 'Unknown error.');
      this.toast(fallback ? fallback + ' ' + message : message, 'error');
    }

    async openPath(path, options = {}) {
      const value = String(path || '').trim();
      if (!value) {
        this.toast(this.t('pathRequired'));
        return;
      }
      if (this.saving) {
        this.toast(this.t('saving'));
        return;
      }
      if (this.opening) return;
      if (this.editor) this.commitEditor();
      if (this.dirty && !options.force) {
        const okay = await this.confirmDiscard();
        if (!okay) return;
      }
      this.opening = true;
      this.updateUI();
      try {
        const data = await this.api('open', { path: value, base: options.base });
        if (this.destroyed) return;
        this.setDocument(data.file, { preserveScroll: Boolean(options.preserveScroll) });
        if (options.closeModal) this.closeModal();
      } catch (error) {
        if (this.destroyed) return;
        if (error && error.code === 'not-found') this.removeRecent(value);
        this.handleApiError(error, this.t('loadFailed'));
      } finally {
        this.opening = false;
        this.updateUI();
      }
    }

    setDocument(file, options = {}) {
      if (!this.docEl || !this.root) return;
      if (this.editor) {
        const editor = this.editor;
        editor.closing = true;
        this.closeEditorDom(editor);
        this.editor = null;
      }
      this.closeMenu();
      this.clearBanner();
      this.source = typeof file.text === 'string' ? file.text : '';
      this.doc = Core.parseDocument(this.source);
      this.path = file.path;
      this.absPath = file.absolutePath || file.path;
      this.version = String(file.version);
      this.lastSavedSource = this.source;
      this.dirty = false;
      this.externalVersion = null;
      this.history = [];
      this.future = [];
      this.renderAll({ preserveScroll: Boolean(options.preserveScroll) });
      if (!options.keepMode) this.setMode('view');
      this.addRecent(file.path);
      this.lastDir = dirName(file.path);
      this.writeStorage('mdv.lastDir.v1', this.lastDir);
      this.updateUI();
      this.saveSession();
      this.startPolling();
      if (!options.silent) this.toast(this.t('opened') + ' ' + baseName(file.path));
      if (this.source.length > 1024 * 1024) this.toast(this.t('largeFile'));
    }

    async save(options = {}) {
      if (!this.doc || !this.path) return;
      if (this.saving || this.opening) return;
      if (this.editor) this.commitEditor();
      if (!this.dirty && !options.force) {
        this.toast(this.t('noChanges'));
        return;
      }
      this.saving = true;
      this.updateUI();
      try {
        const data = await this.api('save', {
          path: this.absPath || this.path,
          text: this.source,
          baseVersion: this.version,
          force: options.force === true,
        });
        if (this.destroyed) return;
        this.version = String(data.file.version);
        this.lastSavedSource = this.source;
        this.dirty = false;
        this.externalVersion = null;
        this.clearBanner();
        this.updateUI();
        this.saveSession();
        if (!options.autosave) this.toast(this.t('saveOk'));
      } catch (error) {
        if (this.destroyed) return;
        if (error && error.code === 'conflict' && error.data && error.data.current) {
          this.showConflict(error.data.current);
          this.setAutosave(false);
        } else if (error && error.code === 'missing') {
          this.showBanner('removed');
        } else {
          this.handleApiError(error, this.t('saveFailed'));
        }
      } finally {
        this.saving = false;
        this.updateUI();
      }
    }

    async reloadFromDisk() {
      if (!this.path) return;
      if (this.editor) this.commitEditor();
      if (this.dirty) {
        const okay = await this.confirmDiscard();
        if (!okay) return;
      }
      this.openPath(this.path, { force: true, preserveScroll: true });
    }

    startPolling() {
      if (this.pollTimer) return;
      if (!this.path) return;
      this.pollTimer = window.setInterval(() => this.poll(), 3000);
    }

    stopPolling() {
      if (this.pollTimer) {
        window.clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
    }

    async poll() {
      if (!this.path || !this.doc || this.saving || this.polling || document.hidden || this.destroyed) return;
      this.polling = true;
      try {
        const data = await this.api('stat', { path: this.absPath || this.path });
        if (this.destroyed || this.saving) return;
        if (!data.exists) {
          if (this.banner !== 'removed') this.showBanner('removed');
          return;
        }
        if (String(data.version) !== String(this.version)) {
          this.externalVersion = String(data.version);
          if (this.dirty || this.editor) {
            this.showBanner('external');
            this.setAutosave(false);
          } else {
            const opened = await this.api('open', { path: this.absPath || this.path });
            if (this.destroyed || this.saving) return;
            this.setDocument(opened.file, { preserveScroll: true, keepMode: true, silent: true });
            this.toast(this.t('reloaded'));
          }
        }
      } catch {
        /* A transient poll failure must not disturb editing. */
      } finally {
        this.polling = false;
      }
    }

    showConflict(current) {
      if (current && current.version) this.externalVersion = String(current.version);
      this.showBanner('conflict');
    }

    showBanner(kind) {
      if (!this.bannerEl) return;
      this.banner = kind;
      this.bannerEl.hidden = false;
      this.bannerEl.dataset.kind = kind;
      clear(this.bannerEl);
      const text = h('span', 'mdv-banner-text', kind === 'conflict'
        ? this.t('conflictText')
        : kind === 'removed'
          ? this.t('removedText')
          : this.t('externalText'));
      const actions = h('span', 'mdv-banner-actions');
      const action = (label, className, handler) => {
        const button = h('button', 'mdv-btn ' + className, label);
        button.type = 'button';
        button.addEventListener('click', handler);
        return button;
      };
      if (kind === 'conflict') {
        actions.appendChild(action(this.t('reloadFromDisk'), '', () => this.reloadFromDisk()));
        actions.appendChild(action(this.t('overwrite'), 'danger', () => this.confirmOverwriteAndSave()));
        actions.appendChild(action(this.t('keepEditing'), '', () => this.clearBanner()));
      } else if (kind === 'removed') {
        actions.appendChild(action(this.t('saveAnyway'), 'primary', () => this.save({ force: true })));
        actions.appendChild(action(this.t('dismiss'), '', () => this.clearBanner()));
      } else {
        actions.appendChild(action(this.t('reload'), '', () => this.reloadFromDisk()));
        actions.appendChild(action(this.t('keepEditing'), '', () => {
          this.clearBanner();
          this.setAutosave(false);
        }));
      }
      this.bannerEl.append(text, actions);
      this.updateUI();
    }

    clearBanner() {
      if (!this.bannerEl) return;
      this.bannerEl.hidden = true;
      clear(this.bannerEl);
      this.banner = null;
      this.updateUI();
    }

    async confirmOverwriteAndSave() {
      const okay = await this.confirmOverwrite();
      if (!okay) return;
      this.save({ force: true });
    }

    confirmDiscard() {
      return this.confirmModal(this.t('discardTitle'), this.t('discardText'), this.t('discard'), 'danger');
    }

    confirmOverwrite() {
      return this.confirmModal(this.t('overwriteTitle'), this.t('overwriteText'), this.t('overwrite'), 'danger');
    }

    confirmModal(title, message, confirmLabel, kind) {
      return new Promise((resolve) => {
        let settled = false;
        const done = (value) => {
          if (settled) return;
          settled = true;
          resolve(value);
        };
        this.openModal(title, h('p', null, message), {
          actions: [
            { label: this.t('cancel'), onClick: () => done(false) },
            { label: confirmLabel, kind: kind || 'primary', onClick: () => done(true) },
          ],
          onClose: () => done(false),
        });
      });
    }

    openModal(title, body, options = {}) {
      if (!this.root) return;
      this.closeMenu();
      this.closeModal();
      this.previousFocus = document.activeElement;
      const layer = h('div', 'mdv-modal-layer');
      const dialog = h('div', 'mdv-modal' + (options.wide ? ' is-wide' : ''));
      const head = h('div', 'mdv-modal-head');
      head.appendChild(h('h2', 'mdv-modal-title', title));
      const close = makeButton('mdv-btn', 'close', this.t('close'), this.t('close'));
      close.addEventListener('click', () => this.closeModal());
      head.appendChild(close);
      const content = h('div', 'mdv-modal-body');
      if (body instanceof Node) content.appendChild(body);
      else content.textContent = String(body == null ? '' : body);
      dialog.append(head, content);
      const actionNodes = [];
      if (options.actions && options.actions.length) {
        const footer = h('div', 'mdv-modal-actions');
        for (const spec of options.actions) {
          const button = h('button', 'mdv-btn' + (spec.kind ? ' ' + spec.kind : ''), spec.label);
          button.type = 'button';
          button.addEventListener('click', () => {
            const result = spec.onClick ? spec.onClick() : undefined;
            if (result !== false) this.closeModal();
          });
          footer.appendChild(button);
          actionNodes.push(button);
        }
        dialog.appendChild(footer);
      }
      layer.appendChild(dialog);
      layer.addEventListener('mousedown', (event) => {
        if (event.target === layer) this.closeModal();
      });
      this.root.appendChild(layer);
      this.modal = { layer, onClose: options.onClose };
      window.requestAnimationFrame(() => {
        const focusTarget = actionNodes[0] || close;
        if (focusTarget && this.modal) focusTarget.focus();
      });
    }

    closeModal() {
      if (!this.modal) return;
      const modal = this.modal;
      this.modal = null;
      if (modal.layer.parentNode) modal.layer.parentNode.removeChild(modal.layer);
      this.browser = null;
      if (this.previousFocus && typeof this.previousFocus.focus === 'function') {
        try {
          this.previousFocus.focus();
        } catch {
          /* ignore */
        }
      }
      this.previousFocus = null;
      if (modal.onClose) {
        try {
          modal.onClose();
        } catch {
          /* ignore */
        }
      }
    }

    openBrowser(startPath) {
      const body = h('div', 'mdv-browser');
      const bar = h('div', 'mdv-browser-bar');
      const up = makeButton('mdv-btn', 'chevronUp', this.t('parentFolder'), this.t('parentFolder'));
      const pathLabel = h('span', 'mdv-browser-path', '');
      const refresh = makeButton('mdv-btn', 'reload', this.t('reload'), this.t('reload'));
      bar.append(up, pathLabel, refresh);
      const list = h('div', 'mdv-browser-list');
      const foot = h('div', 'mdv-browser-foot');
      const input = h('input', 'mdv-input');
      input.type = 'text';
      input.placeholder = this.t('pathPlaceholder');
      const open = h('button', 'mdv-btn primary', this.t('openPath'));
      open.type = 'button';
      foot.append(input, open);
      const recent = h('div', 'mdv-recent');
      this.renderRecentList(recent, { closeModal: true });
      body.append(bar, list, foot);
      if (recent.childNodes.length) body.appendChild(recent);

      this.openModal(this.t('browserTitle'), body, { wide: true });
      this.browser = { list, pathLabel, up, refresh, input, currentPath: '', parent: null };

      up.addEventListener('click', () => {
        if (this.browser && this.browser.parent) this.loadBrowserDir(this.browser.parent);
      });
      refresh.addEventListener('click', () => {
        if (this.browser) this.loadBrowserDir(this.browser.currentPath);
      });
      const openTyped = () => {
        const value = input.value.trim();
        if (!value) {
          this.toast(this.t('pathRequired'));
          return;
        }
        this.openPath(value, { base: this.browser ? this.browser.currentPath : '', closeModal: true });
      };
      open.addEventListener('click', openTyped);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          openTyped();
        }
      });
      this.loadBrowserDir(startPath || this.lastDir || '');
    }

    async loadBrowserDir(path) {
      if (!this.browser) return;
      const browser = this.browser;
      clear(browser.list);
      browser.list.appendChild(h('div', 'mdv-browser-empty', this.t('loading')));
      try {
        const data = await this.api('list', { path });
        if (this.destroyed || this.browser !== browser) return;
        browser.currentPath = data.path;
        browser.parent = data.parent;
        browser.pathLabel.textContent = data.path;
        browser.pathLabel.title = data.path;
        browser.up.disabled = !data.parent;
        browser.input.value = '';
        this.lastDir = data.path;
        this.writeStorage('mdv.lastDir.v1', this.lastDir);
        clear(browser.list);
        if (!data.entries.length) {
          browser.list.appendChild(h('div', 'mdv-browser-empty', this.t('noMarkdown')));
          return;
        }
        for (const entry of data.entries) {
          const button = h('button', 'mdv-entry');
          button.type = 'button';
          const iconWrap = h('span', 'mdv-entry-icon');
          iconWrap.appendChild(icon(entry.type === 'directory' ? 'folder' : 'file', 16));
          button.appendChild(iconWrap);
          button.appendChild(h('span', 'mdv-entry-name', entry.name));
          if (entry.type === 'file' && entry.bytes != null) {
            button.appendChild(h('span', 'mdv-entry-meta', formatBytes(entry.bytes)));
          }
          button.addEventListener('click', () => {
            if (entry.type === 'directory') this.loadBrowserDir(entry.path);
            else this.openPath(entry.path, { base: data.path, closeModal: true });
          });
          browser.list.appendChild(button);
        }
      } catch (error) {
        if (this.destroyed || this.browser !== browser) return;
        clear(browser.list);
        const message = error && error.message ? error.message : this.t('browserError');
        browser.list.appendChild(h('div', 'mdv-browser-error', message));
      }
    }

    setAutosave(value) {
      this.autosave = Boolean(value);
      this.writeStorage('mdv.autosave.v1', this.autosave ? 'on' : 'off');
      if (this.autosave) this.scheduleAutosave();
      else if (this.autosaveTimer) {
        window.clearTimeout(this.autosaveTimer);
        this.autosaveTimer = null;
      }
      this.updateUI();
    }

    scheduleAutosave() {
      if (this.autosaveTimer) window.clearTimeout(this.autosaveTimer);
      this.autosaveTimer = null;
      if (!this.autosave || !this.dirty || this.saving || this.editor) return;
      this.autosaveTimer = window.setTimeout(() => {
        this.autosaveTimer = null;
        if (!this.destroyed && this.autosave && this.dirty && !this.saving && !this.editor) {
          this.save({ autosave: true });
        }
      }, 1400);
    }

    toast(message, kind) {
      if (!this.toastLayer || this.destroyed) return;
      const node = h('div', 'mdv-toast' + (kind === 'error' ? ' is-error' : ''), message);
      this.toastLayer.appendChild(node);
      while (this.toastLayer.children.length > 3) this.toastLayer.removeChild(this.toastLayer.firstChild);
      window.setTimeout(() => {
        if (node.parentNode) node.parentNode.removeChild(node);
      }, kind === 'error' ? 4200 : 2800);
    }

    handleWindowKeyDown(event) {
      if (this.modal) {
        if (event.key === 'Escape') {
          event.preventDefault();
          this.closeModal();
        }
        return;
      }
      if (event.defaultPrevented) return;
      const modifier = event.metaKey || event.ctrlKey;
      const key = typeof event.key === 'string' ? event.key.toLowerCase() : '';
      if (modifier && key === 's') {
        event.preventDefault();
        this.save();
        return;
      }
      if (modifier && key === 'e') {
        event.preventDefault();
        this.toggleMode();
        return;
      }
      if (event.key === 'Escape') {
        if (this.menu) {
          event.preventDefault();
          this.closeMenu();
          return;
        }
        if (this.editor) {
          event.preventDefault();
          this.commitEditor();
          return;
        }
        if (this.banner) {
          event.preventDefault();
          this.clearBanner();
          return;
        }
      }
      if (modifier && !event.altKey && !isEditableTarget(event.target)) {
        if (key === 'z') {
          event.preventDefault();
          if (event.shiftKey) this.redo();
          else this.undo();
          return;
        }
        if (key === 'y') {
          event.preventDefault();
          this.redo();
        }
      }
    }

    handleBeforeUnload(event) {
      const activeEdit = this.editor && this.editor.ta.value !== this.editor.original;
      if (!this.dirty && !activeEdit) return undefined;
      event.preventDefault();
      event.returnValue = '';
      return '';
    }

    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      if (this.editor) {
        try {
          this.commitEditor();
        } catch {
          /* ignore */
        }
      }
      this.stopPolling();
      if (this.autosaveTimer) {
        window.clearTimeout(this.autosaveTimer);
        this.autosaveTimer = null;
      }
      this.closeMenu();
      this.closeModal();
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('beforeunload', this._onBeforeUnload);
      window.removeEventListener('resize', this._onResize);
      document.removeEventListener('visibilitychange', this._onVisibility);
      this.saveSession();
      if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
      this.root = null;
    }
  }

  window.MarkdownViewerInternals = {
    Core,
    MarkdownViewerController,
    renderBlock,
    renderInline,
    renderSafeHtml,
    highlightCode,
  };

  window.__ModuleLoader__.load({
    id: '@local/markdown-viewer',
    factory(require) {
      const React = require('react');
      const create = React.createElement;

      function NavIcon(props) {
        const size = (props && props.size) || 20;
        const active = Boolean(props && props.active);
        return create('svg', {
          viewBox: '0 0 24 24',
          width: size,
          height: size,
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: active ? 2.1 : 1.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
          style: { display: 'block' },
        },
        create('path', { d: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z', key: 'a' }),
        create('path', { d: 'M14 3v5h5', key: 'b' }),
        create('path', { d: 'M12 11v6M9 14l3 3 3-3', key: 'c' }));
      }

      return {
        inject: ['slots'],
        apply(ctx) {
          const locale = ctx.get('locale');
          const theme = ctx.get('theme');
          if (locale && typeof locale.register === 'function') {
            try {
              ctx.effect(() => locale.register('markdownViewer', 'en', EN));
            } catch {
              /* A host-side reload can leave the namespace registered. */
            }
          }
          const translate = makeTranslator(locale);

          function Panel() {
            const hostRef = React.useRef(null);
            const [error, setError] = React.useState(null);
            React.useEffect(() => {
              if (!hostRef.current) return undefined;
              let controller = null;
              try {
                controller = new MarkdownViewerController(hostRef.current, { theme, locale, translate });
                controller.mount();
                if (theme && typeof theme.getTheme === 'function') {
                  try {
                    controller.applyTheme(theme.getTheme());
                  } catch {
                    /* keep the initial scheme */
                  }
                }
              } catch (mountError) {
                if (controller) {
                  try {
                    controller.destroy();
                  } catch {
                    /* ignore */
                  }
                }
                setError(mountError && mountError.message ? mountError.message : 'The viewer could not start.');
                return undefined;
              }
              const offTheme = typeof ctx.on === 'function'
                ? ctx.on('theme/change', (snapshot) => controller.applyTheme(snapshot))
                : () => {};
              return () => {
                offTheme();
                if (controller) controller.destroy();
              };
            }, []);
            return create('div', {
              style: { display: 'flex', width: '100%', height: '100%', minHeight: 0, flex: '1 1 auto' },
            },
            create('style', { key: 'mdv-styles' }, CSS),
            error
              ? create('div', {
                  style: {
                    display: 'grid',
                    placeItems: 'center',
                    width: '100%',
                    padding: '32px',
                    color: 'var(--dsw-alias-state-error-primary, #cf222e)',
                    font: '13px/1.6 ui-sans-serif, system-ui, sans-serif',
                    textAlign: 'center',
                  },
                }, 'Markdown Viewer could not start: ' + error)
              : create('div', {
                  ref: hostRef,
                  style: { display: 'flex', flex: '1 1 auto', width: '100%', height: '100%', minHeight: 0 },
                }));
          }

          ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
            name: 'sidebar.panellist',
            id: 'markdown-viewer',
            order: 15,
            label: translate('appTitle'),
          }, NavIcon));

          ctx.slots.inject('main', () => ctx.slots.register({
            name: 'main',
            key: 'markdown-viewer',
          }, Panel));
        },
      };
    },
  });
})();
