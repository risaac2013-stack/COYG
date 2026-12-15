// Construit un unique fichier HTML autonome (JS + CSS inline) : dist/index.html
import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

mkdirSync('dist', { recursive: true });
execSync('npx tailwindcss -c tailwind.config.cjs -i src/styles.css -o dist/app.css --minify', { stdio: 'inherit' });
const r = await build({
  entryPoints: ['src/main.jsx'], bundle: true, minify: true, format: 'iife', write: false,
  jsx: 'automatic', loader: { '.mp3': 'base64' }, define: { 'process.env.NODE_ENV': '"production"' }, target: ['es2020'], legalComments: 'none',
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const font = (f) => readFileSync('assets/fonts/' + f).toString('base64');
// Polices embarquées (SIL Open Font License) : pas de dépendance réseau dans le visualiseur
const fonts = `@font-face{font-family:'Anton';font-style:normal;font-weight:400;font-display:swap;src:url(data:font/woff2;base64,${font('Anton-Regular.woff2')}) format('woff2')}
@font-face{font-family:'Plus Jakarta Sans';font-style:normal;font-weight:200 800;font-display:swap;src:url(data:font/woff2;base64,${font('PlusJakartaSans-latin.woff2')}) format('woff2')}`;
const css = fonts + readFileSync('dist/app.css', 'utf8');
const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Vestiaire</title>
<meta name="claude:search" content="Jeu mobile de gestion de club de football avec les vrais clubs de sept championnats (Premier League, Championship, Ligue 1, Ligue 2, LaLiga, Serie A, Bundesliga) et des joueurs générés. Tactique, mercato avec négociation, plafond salarial et fair-play financier, centre de formation, matchs minute par minute, montées et descentes sur plusieurs saisons. Habillage The Gunners Fuse : fond bleu nuit, jaune pâle, rouge, crème, typographie Anton.">
<meta name="theme-color" content="#131A3A">
<style>${css}</style>
</head>
<body>
<div id="root"><div style="padding:40px 20px;font-family:system-ui;color:#AEB3CF;background:#131A3A;min-height:100%">Chargement…</div></div>
<script>${js}</script>
</body>
</html>
`;
writeFileSync('dist/index.html', html);
console.log('dist/index.html', (html.length / 1024).toFixed(0), 'ko');
