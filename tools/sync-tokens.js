#!/usr/bin/env node
'use strict';

/*
 * One design system for luch.dev and design.luch.dev.
 *
 * The tokens (colours, type, spacing, radii) are written once, in the :root
 * block of main.css. design.luch.dev is published separately and cannot load
 * that file, so this copies the block into its tokens.css.
 *
 *   node tools/sync-tokens.js           write the copy
 *   node tools/sync-tokens.js --check   fail if the copy is out of date
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SOURCE = path.join(ROOT, 'main.css');
const COPIES = [path.join(ROOT, 'design', 'concept', 'src', 'tokens.css')];

const block = fs.readFileSync(SOURCE, 'utf8').match(/^:root \{[\s\S]*?^\}/m);
if (!block) throw new Error('main.css has no :root block');

const css = '/* Generated from main.css by tools/sync-tokens.js. Edit the tokens there. */\n\n' + block[0] + '\n';

for (const file of COPIES) {
  const name = path.relative(ROOT, file);
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === css) { console.log(name + ' is up to date'); continue; }
  if (process.argv.includes('--check')) { console.error(name + ' is out of date, run: npm run tokens'); process.exitCode = 1; continue; }
  fs.writeFileSync(file, css);
  console.log('wrote ' + name);
}
