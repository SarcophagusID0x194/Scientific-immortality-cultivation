#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle, toHtml } from '../../skills/bundle/scripts/bundle.mjs';

process.removeAllListeners('warning');
const here = path.dirname(fileURLToPath(import.meta.url));
const { CFG } = await import('./src/game.ts');
const { code, files } = bundle(path.join(here, 'src', 'main.ts'));
const html = toHtml(code, { title: '剑修·重排', width: CFG.w, height: CFG.h });
const out = path.join(here, 'game.html');
fs.writeFileSync(out, html);
console.log(`game.html：${files.length} 个文件内联，${(html.length / 1024).toFixed(1)} KB`);
