import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const clientDir = path.join(root, 'dist', 'client');
const serverDir = path.join(root, 'dist', 'server');
const pagesDir = path.join(root, 'dist', 'pages');
const workerDir = path.join(pagesDir, '_worker.js');

if (!fs.existsSync(clientDir) || !fs.existsSync(serverDir)) {
  throw new Error('Missing dist/client or dist/server. Run `npm run build:vinext` first.');
}

fs.rmSync(pagesDir, { recursive: true, force: true });
fs.mkdirSync(workerDir, { recursive: true });

const CLIENT_SKIP = new Set(['.vite', '.assetsignore', 'wrangler.json', '.dev.vars']);
const SERVER_SKIP_DIRS = new Set(['.wrangler', 'node_modules']);
const SERVER_SKIP_FILES = new Set(['wrangler.json', '.dev.vars', 'BUILD_ID', 'RSC_BUILD_ID']);

function copyFiltered(src, dest, isServer) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const name = entry.name;
    if (isServer) {
      if (entry.isDirectory() && SERVER_SKIP_DIRS.has(name)) continue;
      if (!entry.isDirectory() && (SERVER_SKIP_FILES.has(name) || name.endsWith('.map'))) continue;
    } else {
      if (CLIENT_SKIP.has(name)) continue;
    }
    const srcPath = path.join(src, name);
    const destPath = path.join(dest, name);
    if (entry.isDirectory()) {
      copyFiltered(srcPath, destPath, isServer);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

copyFiltered(clientDir, pagesDir, false);
copyFiltered(serverDir, workerDir, true);

// Rename vinext server entrypoint inside _worker.js/ and attach Pages env bridge
const vinextEntry = path.join(workerDir, 'index.js');
const renamedEntry = path.join(workerDir, '_vinext_entry.js');
if (!fs.existsSync(vinextEntry)) {
  throw new Error('Expected dist/server/index.js to exist.');
}
fs.renameSync(vinextEntry, renamedEntry);
fs.writeFileSync(
  vinextEntry,
  `import worker from "./_vinext_entry.js";
export default {
  async fetch(request, env, ctx) {
    globalThis.__SHRABON_CF_ENV = env;
    return worker.fetch(request, env, ctx);
  }
};
`,
  'utf8'
);

// Route static assets directly from Pages CDN without invoking _worker.js quota
fs.writeFileSync(
  path.join(pagesDir, '_routes.json'),
  JSON.stringify(
    {
      version: 1,
      include: ['/*'],
      exclude: ['/_next/static/*', '/images/*', '/icons/*', '/sw.js', '/offline.html', '/favicon.ico'],
    },
    null,
    2
  ) + '\n',
  'utf8'
);

console.log('Prepared Cloudflare Pages bundle at dist/pages');
