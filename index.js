/**
 * Host half of the Markdown Viewer bundle.
 *
 * The browser half never touches the filesystem directly. It calls four
 * authenticated Fetch routes mounted under the Harness `/api` bridge:
 *
 *   POST /api/markdown-viewer/open    read a UTF-8 Markdown file + version
 *   POST /api/markdown-viewer/save    version-guarded atomic write
 *   POST /api/markdown-viewer/stat    cheap freshness probe (polling)
 *   POST /api/markdown-viewer/list    directory listing for the file browser
 *   GET  /api/markdown-viewer/image   local image bytes for rendered Markdown
 *
 * `ctx.connection.fetch` composes these into the same authenticated handler
 * that owns the rest of `/api`; every route therefore requires the browser's
 * signed session cookie. `ctx.fs` provides reads and atomic, version-checked
 * writes, so a save either lands exactly once against the version the editor
 * started from or reports a conflict.
 */
import { dirname, extname } from 'node:path';

const DEFAULT_MAX_TEXT_BYTES = 8 * 1024 * 1024;
const DEFAULT_MAX_IMAGE_BYTES = 24 * 1024 * 1024;
const MAX_REQUEST_BYTES = 32 * 1024 * 1024;

const MARKDOWN_SUFFIXES = new Set(['.md', '.markdown', '.mdown', '.mkd']);
const IMAGE_MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
};

export const inject = ['fs', 'connection'];

/** @param {import('@deepseek-ai/cordis').Context} ctx */
export function apply(ctx, config = {}) {
  const fs = ctx.fs;
  const connection = ctx.connection;
  const maxTextBytes = positiveInteger(config.maxFileBytes, DEFAULT_MAX_TEXT_BYTES);
  const maxImageBytes = positiveInteger(config.maxImageBytes, DEFAULT_MAX_IMAGE_BYTES);

  const configuredRoot = typeof config.startDirectory === 'string' && config.startDirectory.trim()
    ? config.startDirectory.trim()
    : undefined;

  function rootDirectory() {
    if (configuredRoot) return configuredRoot;
    const workingDirectory = ctx.get('workingDirectory');
    if (workingDirectory && typeof workingDirectory.defaultDirectory === 'string' && workingDirectory.defaultDirectory) {
      return workingDirectory.defaultDirectory;
    }
    return process.cwd();
  }

  async function resolveInput(input, base, signal, baseIsFile = false) {
    const raw = typeof input === 'string' ? input.trim() : '';
    if (raw.includes('\0')) throw new Error('The path contains a NUL byte.');
    const fallback = rootDirectory();
    const cwd = typeof base === 'string' && base.trim()
      ? (baseIsFile ? dirname(base.trim()) : base.trim())
      : fallback;
    return fs.resolve(raw || fallback, { cwd, signal });
  }

  function absolutePathOf(target) {
    try {
      return fs.processPath(target);
    } catch {
      return target.displayPath;
    }
  }

  function filePayload(target, info, text) {
    return {
      path: target.displayPath,
      absolutePath: absolutePathOf(target),
      text,
      version: String(info.version),
      bytes: typeof info.size === 'number' ? info.size : Buffer.byteLength(text, 'utf8'),
    };
  }

  async function readFile(target, signal) {
    const info = await fs.stat(target, signal);
    if (!info) return { error: { code: 'not-found', message: 'The file does not exist.' } };
    if (info.type !== 'file') return { error: { code: 'not-file', message: 'The path is not a regular file.' } };
    if (typeof info.size === 'number' && info.size > maxTextBytes) {
      return {
        error: {
          code: 'too-large',
          message: `The file is ${formatBytes(info.size)}; this viewer opens files up to ${formatBytes(maxTextBytes)}.`,
        },
      };
    }
    const text = await fs.readText(target, signal);
    if (typeof info.size !== 'number' && Buffer.byteLength(text, 'utf8') > maxTextBytes) {
      return { error: { code: 'too-large', message: `The file is larger than ${formatBytes(maxTextBytes)}.` } };
    }
    return { info, text };
  }

  function conflictPayload(target, info) {
    return {
      ok: false,
      code: 'conflict',
      message: 'The file changed on disk after you opened it. Your edits were not saved.',
      current: {
        path: target.displayPath,
        version: String(info.version),
        bytes: info.size,
      },
    };
  }

  async function openRoute(request) {
    try {
      const body = await readJson(request);
      const target = await resolveInput(body.path, body.base, request.signal);
      const result = await readFile(target, request.signal);
      if (result.error) return json({ ok: false, ...result.error });
      return json({ ok: true, file: filePayload(target, result.info, result.text) });
    } catch (error) {
      return failure(error);
    }
  }

  async function saveRoute(request) {
    try {
      const body = await readJson(request);
      if (typeof body.text !== 'string') {
        return json({ ok: false, code: 'bad-request', message: 'The save payload has no text.' });
      }
      const bytes = Buffer.byteLength(body.text, 'utf8');
      if (bytes > maxTextBytes) {
        return json({
          ok: false,
          code: 'too-large',
          message: `The document is ${formatBytes(bytes)}; this viewer saves files up to ${formatBytes(maxTextBytes)}.`,
        });
      }

      const target = await resolveInput(body.path, body.base, request.signal);
      const current = await fs.stat(target, request.signal);
      const force = body.force === true;

      if (!current) {
        if (!force) {
          return json({
            ok: false,
            code: 'missing',
            message: 'The file no longer exists on disk. Reload the folder or create the file again.',
          });
        }
        const outcome = await fs.writeText(target, body.text, { kind: 'createIfAbsent' }, request.signal);
        return json({
          ok: true,
          file: {
            path: target.displayPath,
            absolutePath: absolutePathOf(target),
            version: String(outcome.version),
            bytes,
          },
        });
      }

      if (current.type !== 'file') {
        return json({ ok: false, code: 'not-file', message: 'The path is not a regular file.' });
      }

      if (!force && String(body.baseVersion) !== String(current.version)) {
        return json(conflictPayload(target, current));
      }

      try {
        const outcome = await fs.writeText(
          target,
          body.text,
          force ? undefined : { kind: 'replaceIfVersion', version: current.version },
          request.signal,
        );
        return json({
          ok: true,
          file: {
            path: target.displayPath,
            absolutePath: absolutePathOf(target),
            version: String(outcome.version),
            bytes,
          },
        });
      } catch (error) {
        if (error && error.code === 'FS_STALE_VERSION') {
          const fresh = await fs.stat(target, request.signal);
          if (fresh && fresh.type === 'file') return json(conflictPayload(target, fresh));
        }
        throw error;
      }
    } catch (error) {
      return failure(error);
    }
  }

  async function statRoute(request) {
    try {
      const body = await readJson(request);
      const target = await resolveInput(body.path, body.base, request.signal);
      const info = await fs.stat(target, request.signal);
      if (!info) return json({ ok: true, exists: false, path: target.displayPath });
      return json({
        ok: true,
        exists: true,
        path: target.displayPath,
        type: info.type,
        version: String(info.version),
        bytes: info.size,
      });
    } catch (error) {
      return failure(error);
    }
  }

  async function listRoute(request) {
    try {
      const body = await readJson(request);
      const target = await resolveInput(body.path, body.base, request.signal);
      const info = await fs.stat(target, request.signal);
      if (!info) return json({ ok: false, code: 'not-found', message: 'The folder does not exist.' });
      if (info.type !== 'directory') {
        return json({ ok: false, code: 'not-directory', message: 'The path is not a folder.' });
      }
      const entries = await fs.listDir(target, request.signal);
      const folders = [];
      const files = [];
      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        if (entry.type === 'directory') {
          folders.push({ name: entry.name, type: 'directory', path: entry.target.displayPath });
        } else if (entry.type === 'file' && MARKDOWN_SUFFIXES.has(extname(entry.name).toLowerCase())) {
          files.push({
            name: entry.name,
            type: 'file',
            path: entry.target.displayPath,
            bytes: entry.size,
          });
        }
      }
      folders.sort((a, b) => a.name.localeCompare(b.name));
      files.sort((a, b) => a.name.localeCompare(b.name));
      const parent = dirname(target.displayPath);
      return json({
        ok: true,
        root: rootDirectory(),
        path: target.displayPath,
        parent: parent === target.displayPath ? null : parent,
        entries: [...folders, ...files],
      });
    } catch (error) {
      return failure(error);
    }
  }

  async function imageRoute(request) {
    try {
      const url = new URL(request.url);
      const target = await resolveInput(url.searchParams.get('path') || '', url.searchParams.get('base') || '', request.signal, true);
      const mime = IMAGE_MIME[extname(target.displayPath).toLowerCase()];
      if (!mime) return new Response('unsupported image type', { status: 415 });
      const info = await fs.stat(target, request.signal);
      if (!info || info.type !== 'file') return new Response('not found', { status: 404 });
      if (typeof info.size === 'number' && info.size > maxImageBytes) {
        return new Response('image too large', { status: 413 });
      }
      const bytes = await fs.readBytes(target, request.signal, maxImageBytes);
      return new Response(bytes, {
        headers: {
          'content-type': mime,
          'cache-control': 'no-store',
          'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'",
          'x-content-type-options': 'nosniff',
        },
      });
    } catch {
      return new Response('image unavailable', { status: 404 });
    }
  }

  const routes = [
    { path: '/api/markdown-viewer/open', methods: ['POST'], requestBody: 'buffered', fetch: openRoute },
    { path: '/api/markdown-viewer/save', methods: ['POST'], requestBody: 'buffered', fetch: saveRoute },
    { path: '/api/markdown-viewer/stat', methods: ['POST'], requestBody: 'buffered', fetch: statRoute },
    { path: '/api/markdown-viewer/list', methods: ['POST'], requestBody: 'buffered', fetch: listRoute },
    { path: '/api/markdown-viewer/image', methods: ['GET'], requestBody: 'buffered', fetch: imageRoute },
  ];

  for (const route of routes) {
    ctx.effect(() => connection.fetch.register(route), `markdown-viewer: ${route.path}`);
  }
}

function positiveInteger(value, fallback) {
  return Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return 'unknown size';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function readJson(request) {
  const text = await request.text();
  if (text.length > MAX_REQUEST_BYTES) throw new Error('The request body is too large.');
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('The request body is not valid JSON.');
  }
}

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function failure(error) {
  const code = error && typeof error.code === 'string' ? error.code : 'fs-error';
  const message = error && typeof error.message === 'string' ? error.message : 'The file operation failed.';
  return json({ ok: false, code, message });
}
