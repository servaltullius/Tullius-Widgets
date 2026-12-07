// Builds mockup.html (standard icons) and mockup-doro.html (Dororong art in the slots only)
// from template.html, inlining the project's own Lucide icons.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const VIEW = process.env.HOME + '/Tullius Widgets/view';
const ICONS = `${VIEW}/node_modules/lucide-react/dist/esm/icons`;
const kebab = name => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').toLowerCase();

async function svg(name, size, color, strokeWidth = 1.9) {
  const mod = await import(pathToFileURL(`${ICONS}/${kebab(name)}.js`).href);
  const body = mod.__iconNode.map(([tag, attrs]) => {
    const a = Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${v}"`).join(' ');
    return `<${tag} ${a}/>`;
  }).join('');
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

const mode = process.argv[2] ?? 'file'; // 'file' = absolute file:// URLs (local render), 'web' = relative (artifact)
const FONT = mode === 'web' ? 'fonts' : pathToFileURL(`${VIEW}/node_modules/pretendard/dist/web/static/woff2-subset`).href;
const BG = mode === 'web' ? 'img/qa-scene-1080p.jpg' : pathToFileURL(process.env.HOME + '/Tullius Widgets/docs/design/qa-scene-1080p.jpg').href;
const DORO = mode === 'web' ? 'img' : pathToFileURL(`${VIEW}/src/assets/dororong-mini`).href;

let tpl = fs.readFileSync(path.join(here, 'template.html'), 'utf8')
  .replaceAll('{{FONT}}', FONT).replaceAll('{{BG}}', BG);
for (const m of [...tpl.matchAll(/\{\{i:(\w+):(\d+):(#[0-9a-fA-F]{6})\}\}/g)]) {
  tpl = tpl.replace(m[0], await svg(m[1], Number(m[2]), m[3]));
}

const standard = tpl
  .replace('{{SLOT_R}}', await svg('Swords', 24, '#ece7db', 1.8))
  .replace('{{SLOT_Z}}', await svg('AudioLines', 24, '#ece7db', 1.8))
  .replace('{{PEEK}}', '');
const doro = tpl
  .replace('{{SLOT_R}}', `<img src="${DORO}/slot-greatsword.png" alt="">`)
  .replace('{{SLOT_Z}}', `<img src="${DORO}/slot-voice.png" alt="">`)
  .replace('{{PEEK}}', '');

const out = mode === 'web' ? path.join(here, 'site') : here;
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'mockup.html'), standard);
fs.writeFileSync(path.join(out, 'mockup-doro.html'), doro);
console.log('written', out);
