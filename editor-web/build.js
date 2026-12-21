// Emballe la page compilée de l'éditeur dans un module JS importable par l'app.
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'dist', 'index.html'), 'utf8');
const out = path.join(__dirname, '..', 'src', 'editor', 'editorHtml.js');
fs.writeFileSync(
  out,
  '/* eslint-disable */\n// Généré par `npm run editor:build` (editor-web/) : ne pas modifier à la main.\n' +
    `export const editorHtml = ${JSON.stringify(html)};\n`,
);
fs.writeFileSync(out.replace(/\.js$/, '.d.ts'), 'export declare const editorHtml: string;\n');
console.log(`Éditeur : ${(html.length / 1024).toFixed(0)} Ko → ${path.relative(process.cwd(), out)}`);
