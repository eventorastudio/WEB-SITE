import { execFileSync } from 'node:child_process';
import { copyFileSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECURITY_META_TAG } from './security-policy.mjs';

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const output = resolve(root, '.hosting-public');
const outputInfo = lstatSync(output, { throwIfNoEntry: false });
if (dirname(output) !== root || (outputInfo && !outputInfo.isDirectory())) {
  throw new Error('La carpeta de publicación no es una carpeta local válida.');
}
rmSync(output, { recursive: true, force: true });
mkdirSync(output);

const pages = new Set([
  'admin', 'assets', 'disenos', 'Invitaciones', 'legal', 'mantenimiento',
  'mensajes', 'paquetes', 'principal', 'proyectos', 'ruletas', 'shared', 'solicitar', 'eagles',
  'styles', 'yogurt-arte-sanar', 'pruebas',
]);
const rootFiles = new Set(['404.html', 'CNAME', 'index.html', 'robots.txt', 'sitemap.xml']);
const licenseFiles = new Set([
  'Invitaciones/paulette/assets/vendor/three/THREE-LICENSE.txt',
  'ruletas/rifas/vendor/SHEETJS-LICENSE.txt',
]);
const media = /\.(?:avif|css|gif|glb|html|ico|jpe?g|js|mp3|mp4|png|svg|webmanifest|webm|webp|woff2)$/i;
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
  .split('\0').filter(Boolean);

function copy(path, destination = path) {
  const source = join(root, path);
  if (!lstatSync(source).isFile()) throw new Error(`Archivo público inválido: ${path}`);
  const target = join(output, destination);
  mkdirSync(dirname(target), { recursive: true });
  if (!/\.html?$/i.test(path)) {
    copyFileSync(source, target);
    return;
  }
  const html = readFileSync(source, 'utf8');
  const securedHtml = html.includes('http-equiv="Content-Security-Policy"')
    ? html
    : html.replace(/<head\b[^>]*>/i, (head) => `${head}\n  ${SECURITY_META_TAG}`);
  writeFileSync(target, securedHtml);
}

for (const path of tracked) {
  const parts = path.split('/');
  if (parts.some(part => part.startsWith('.'))) continue;
  if (!rootFiles.has(path) && !licenseFiles.has(path) && !(pages.has(parts[0]) && media.test(path))) continue;
  if (path === 'Invitaciones/paulette/produccion.html') continue;
  copy(path);

  // GitHub Pages distingue mayúsculas y no procesa los rewrites de Firebase.
  if (process.argv.includes('--github-pages') && path.startsWith('Invitaciones/')) {
    if (process.platform !== 'linux') throw new Error('El destino GitHub Pages se prepara en Linux.');
    copy(path, path.replace(/^Invitaciones\//, 'invitaciones/'));
  }
}
