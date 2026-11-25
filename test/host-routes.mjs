/**
 * Host-route test for the Markdown Viewer.
 *
 * Run with: node test/host-routes.mjs
 *
 * The test mounts the Host half against an in-memory filesystem and the
 * connection Fetch registry, then drives the exact same routes the browser
 * calls. No Harness process or session cookie is required.
 */
import assert from 'node:assert/strict';
import { apply } from '../index.js';

let counter = 100;
const files = new Map([
  ['/workspace', { type: 'directory' }],
  ['/workspace/sub', { type: 'directory' }],
  ['/workspace/doc.md', { type: 'file', text: '# Title\n\nBody.\n', version: 'v1' }],
  ['/workspace/sub/other.md', { type: 'file', text: '# Other\n', version: 'v1' }],
  ['/workspace/img.png', { type: 'file', bytes: [0x89, 0x50, 0x4e, 0x47], version: 'v1' }],
]);

function normalize(input, cwd) {
  let path = String(input == null ? '' : input).replace(/\\/g, '/');
  if (!path) path = cwd || '/workspace';
  if (!path.startsWith('/')) path = String(cwd || '/workspace').replace(/\/+$/, '') + '/' + path;
  const parts = [];
  for (const segment of path.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') parts.pop();
    else parts.push(segment);
  }
  return '/' + parts.join('/');
}

function target(path) {
  return { displayPath: path, targetKey: path };
}

const sizeOf = (entry) => (entry.type === 'file' ? Buffer.byteLength(entry.text || '', 'utf8') : undefined);

const fs = {
  async resolve(input, options = {}) {
    return target(normalize(input, options.cwd || '/workspace'));
  },
  processPath(value) {
    return value.displayPath;
  },
  async stat(value) {
    const entry = files.get(value.displayPath);
    if (!entry) return undefined;
    return { version: entry.version, type: entry.type, size: sizeOf(entry) };
  },
  async readText(value) {
    const entry = files.get(value.displayPath);
    if (!entry || entry.type !== 'file') throw Object.assign(new Error('not found'), { code: 'FS_NOT_FOUND' });
    return entry.text;
  },
  async writeText(value, content, expected) {
    const current = files.get(value.displayPath);
    if (expected && expected.kind === 'replaceIfVersion') {
      if (!current || current.version !== expected.version) {
        throw Object.assign(new Error('stale version'), { code: 'FS_STALE_VERSION' });
      }
    }
    if (expected && expected.kind === 'createIfAbsent' && current) {
      throw Object.assign(new Error('already exists'), { code: 'FS_EXISTS' });
    }
    const before = current ? current.text : null;
    const version = 'v' + (++counter);
    files.set(value.displayPath, { type: 'file', text: content, version });
    return { operation: current ? 'update' : 'create', version, before, after: content };
  },
  async listDir(value) {
    const directory = value.displayPath.replace(/\/+$/, '');
    const entries = [];
    for (const [path, entry] of files) {
      if (!path.startsWith(directory + '/')) continue;
      const rest = path.slice(directory.length + 1);
      if (rest.includes('/')) continue;
      entries.push({ name: rest, type: entry.type, target: target(path), size: sizeOf(entry) });
    }
    return entries;
  },
  async readBytes(value, signal, maxBytes) {
    const entry = files.get(value.displayPath);
    if (!entry || entry.type !== 'file') throw Object.assign(new Error('not found'), { code: 'FS_NOT_FOUND' });
    const bytes = Buffer.from(entry.bytes || []);
    if (bytes.byteLength > maxBytes) throw Object.assign(new Error('too large'), { code: 'FS_TOO_LARGE' });
    return new Uint8Array(bytes);
  },
};

const routes = new Map();
const connection = {
  fetch: {
    register(route) {
      routes.set(route.path, route);
      return async () => routes.delete(route.path);
    },
  },
};
const ctx = {
  fs,
  connection,
  effect(callback) {
    callback();
  },
  get(name) {
    return name === 'workingDirectory' ? { defaultDirectory: '/workspace' } : undefined;
  },
};

apply(ctx, {});
assert.equal(routes.size, 5, 'five host routes register');

async function call(path, payload, method) {
  const route = routes.get(path);
  assert.ok(route, 'route exists: ' + path);
  const verb = method || route.methods[0];
  const request = new Request('http://127.0.0.1:31559' + path, {
    method: verb,
    headers: { 'content-type': 'application/json' },
    body: verb === 'POST' ? JSON.stringify(payload || {}) : undefined,
  });
  const response = await route.fetch(request);
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}

async function getBytes(path) {
  const route = routes.get('/api/markdown-viewer/image');
  assert.ok(route, 'image route exists');
  const response = await route.fetch(new Request('http://127.0.0.1:31559' + path, { method: 'GET' }));
  const bytes = await response.arrayBuffer();
  return { status: response.status, contentType: response.headers.get('content-type'), bytes: bytes.byteLength };
}

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok - ' + name);
}

await (async () => {
  const opened = await call('/api/markdown-viewer/open', { path: 'doc.md' });
  check('open resolves a relative path and returns text, version, and absolute path', () => {
    assert.equal(opened.data.ok, true);
    assert.equal(opened.data.file.text, '# Title\n\nBody.\n');
    assert.equal(opened.data.file.version, 'v1');
    assert.equal(opened.data.file.absolutePath, '/workspace/doc.md');
  });

  const missing = await call('/api/markdown-viewer/open', { path: 'nope.md' });
  check('open reports a missing file', () => {
    assert.equal(missing.data.ok, false);
    assert.equal(missing.data.code, 'not-found');
  });

  const stat = await call('/api/markdown-viewer/stat', { path: 'doc.md' });
  check('stat reports the current version without reading content', () => {
    assert.equal(stat.data.ok, true);
    assert.equal(stat.data.exists, true);
    assert.equal(stat.data.version, 'v1');
  });

  const saved = await call('/api/markdown-viewer/save', {
    path: 'doc.md',
    text: '# Title\n\nChanged.\n',
    baseVersion: 'v1',
  });
  check('save writes once against the opened version', () => {
    assert.equal(saved.data.ok, true);
    assert.notEqual(saved.data.file.version, 'v1');
    assert.equal(files.get('/workspace/doc.md').text, '# Title\n\nChanged.\n');
  });

  const currentVersion = saved.data.file.version;
  const conflictText = files.get('/workspace/doc.md').text;
  const conflict = await call('/api/markdown-viewer/save', {
    path: 'doc.md',
    text: '# Title\n\nStale edit.\n',
    baseVersion: 'v1',
  });
  check('stale save is refused and does not overwrite', () => {
    assert.equal(conflict.data.ok, false);
    assert.equal(conflict.data.code, 'conflict');
    assert.equal(conflict.data.current.version, currentVersion);
    assert.equal(files.get('/workspace/doc.md').text, conflictText);
  });

  const forced = await call('/api/markdown-viewer/save', {
    path: 'doc.md',
    text: '# Forced\n',
    baseVersion: 'v1',
    force: true,
  });
  check('force save overwrites deliberately', () => {
    assert.equal(forced.data.ok, true);
    assert.equal(files.get('/workspace/doc.md').text, '# Forced\n');
  });

  const listed = await call('/api/markdown-viewer/list', { path: '/workspace' });
  check('list returns folders and Markdown files only', () => {
    assert.equal(listed.data.ok, true);
    const names = listed.data.entries.map((entry) => entry.name);
    assert.ok(names.includes('doc.md'));
    assert.ok(names.includes('sub'));
    assert.equal(names.includes('img.png'), false);
    assert.equal(listed.data.entries.find((entry) => entry.name === 'sub').type, 'directory');
  });

  const image = await getBytes('/api/markdown-viewer/image?path=img.png&base=/workspace/doc.md');
  check('image route resolves a sibling image and returns its bytes', () => {
    assert.equal(image.status, 200);
    assert.equal(image.contentType, 'image/png');
    assert.equal(image.bytes, 4);
  });

  const wrongType = await getBytes('/api/markdown-viewer/image?path=doc.md&base=/workspace/doc.md');
  check('image route refuses a non-image extension', () => {
    assert.equal(wrongType.status, 415);
  });

  const outside = await call('/api/markdown-viewer/open', { path: '/workspace/sub/other.md' });
  check('open accepts an absolute path', () => {
    assert.equal(outside.data.ok, true);
    assert.equal(outside.data.file.text, '# Other\n');
  });

  console.log('\n' + passed + ' host route checks passed.');
})();
