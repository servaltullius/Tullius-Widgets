// Builds mockup2.html (solid game-icons) and mockup2-doro.html (Dororong art in the slots)
// from template2.html. Icons: game-icons.net (CC BY 3.0), via @iconify-json/game-icons.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const VIEW = process.env.HOME + '/Tullius Widgets/view';
const set = JSON.parse(fs.readFileSync(path.join(here, '..', 'icons-dl', 'game-icons.json'), 'utf8'));
const W = set.width ?? 512, H = set.height ?? 512;

function g(name, size, color) {
  const ic = set.icons[name];
  if (!ic) throw new Error('missing icon ' + name);
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${ic.width ?? W} ${ic.height ?? H}" fill="${color}" aria-hidden="true">${ic.body}</svg>`;
}

const mode = process.argv[2] ?? 'file';
const FONT = mode === 'web' ? 'fonts' : pathToFileURL(`${VIEW}/node_modules/pretendard/dist/web/static/woff2-subset`).href;
const BG = mode === 'web' ? 'img/qa-scene-1080p.jpg' : pathToFileURL(process.env.HOME + '/Tullius Widgets/docs/design/qa-scene-1080p.jpg').href;
const DORO = pathToFileURL(`${VIEW}/src/assets/dororong-mini`).href;

let tpl = fs.readFileSync(path.join(here, 'template2.html'), 'utf8').replaceAll('{{FONT}}', FONT).replaceAll('{{BG}}', BG);
tpl = tpl.replace(/\{\{g:([\w-]+):(\d+):(#[0-9a-fA-F]{6})\}\}/g, (_, n, s, c) => g(n, Number(s), c));

const solid = tpl
  .replace('{{SLOT_R}}', g('broadsword', 24, '#ece7db')).replace('{{SLOT_Z}}', g('shouting', 24, '#ece7db'))
  .replace('{{SLOT_R_BIG}}', g('broadsword', 28, '#ece7db')).replace('{{SLOT_Z_BIG}}', g('shouting', 28, '#ece7db'));
const doro = tpl
  .replace('{{SLOT_R}}', `<img src="${DORO}/slot-greatsword.png" alt="">`).replace('{{SLOT_Z}}', `<img src="${DORO}/slot-voice.png" alt="">`)
  .replace('{{SLOT_R_BIG}}', `<img src="${DORO}/slot-greatsword.png" alt="">`).replace('{{SLOT_Z_BIG}}', `<img src="${DORO}/slot-voice.png" alt="">`);

fs.writeFileSync(path.join(here, 'mockup2.html'), solid);
fs.writeFileSync(path.join(here, 'mockup2-doro.html'), doro);
console.log('written');
