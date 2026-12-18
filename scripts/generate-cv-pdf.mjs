import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const cvHtmlPath = resolve(rootDir, 'cv.html');
const pdfOutPath = resolve(rootDir, 'public', 'cv-kevin-martinez.pdf');

function findBrowser() {
  const envPath = process.env.CHROME_PATH || process.env.EDGE_PATH;
  const candidates = [
    envPath,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);

  return candidates.find((p) => existsSync(p)) || null;
}

if (!existsSync(cvHtmlPath)) {
  console.error(`[generate-cv-pdf] No se encontró ${cvHtmlPath}`);
  process.exit(1);
}

const browser = findBrowser();
if (!browser) {
  if (existsSync(pdfOutPath)) {
    console.warn('[generate-cv-pdf] No se encontró Chrome/Edge; se conserva el PDF existente en public/cv-kevin-martinez.pdf.');
    process.exit(0);
  }
  console.error('[generate-cv-pdf] No se encontró Chrome ni Edge para generar el PDF.');
  process.exit(1);
}

mkdirSync(dirname(pdfOutPath), { recursive: true });
const cvUrl = pathToFileURL(cvHtmlPath).href;

execFileSync(
  browser,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-pdf-header-footer',
    `--print-to-pdf=${pdfOutPath}`,
    cvUrl,
  ],
  { stdio: 'inherit' }
);

const size = statSync(pdfOutPath).size;
const raw = readFileSync(pdfOutPath).toString('latin1');
const pages = (raw.match(/\/Type\s*\/Page\b/g) || []).length;
const uris = [...raw.matchAll(/\/URI\s*\(([^)]+)\)/g)].map((m) => m[1]);

console.log(`[generate-cv-pdf] OK: ${pdfOutPath} (${size} bytes, ${pages} pág., ${uris.length} enlaces clicables)`);
