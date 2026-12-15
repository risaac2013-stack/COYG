// Construit un unique fichier HTML autonome (JS + CSS inline) : dist/index.html
import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

mkdirSync('dist', { recursive: true });
execSync('npx tailwindcss -c tailwind.config.cjs -i src/styles.css -o dist/app.css --minify', { stdio: 'inherit' });
const r = await build({
  entryPoints: ['src/main.jsx'], bundle: true, minify: true, format: 'iife', write: false,
  jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, target: ['es2020'], legalComments: 'none',
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync('dist/app.css', 'utf8');
const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Vestiaire</title>
<meta name="claude:search" content="Jeu mobile de gestion de club de football fictif, inspiré des simulateurs de management. On choisit ou crée un club, on règle la tactique, on recrute sous plafond salarial et fair-play financier, on forme des jeunes et on dispute des matchs en simulation rapide ou minute par minute sur plusieurs saisons. Interface sombre à onglets avec accents verts.">
<meta name="theme-color" content="#0a0e13">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Barlow:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${css}</style>
</head>
<body>
<div id="root"><div style="padding:40px 20px;font-family:system-ui;color:#8d9cb0">Chargement de Vestiaire…</div></div>
<script>${js}</script>
</body>
</html>
`;
writeFileSync('dist/index.html', html);
console.log('dist/index.html', (html.length / 1024).toFixed(0), 'ko');
