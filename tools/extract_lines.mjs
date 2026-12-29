import fs from 'node:fs';
import { parseScript, allLines } from '../src/engine/script.js';
const rd = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const lines = allLines(parseScript(rd('../src/content/beats.txt'), rd('../src/content/mixins.txt')));
process.stdout.write(JSON.stringify(lines));
console.error(lines.length, 'lines', lines.reduce((n, l) => n + l.text.split(/\s+/).length, 0), 'words');
