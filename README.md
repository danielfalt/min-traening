# Min træning

En enkel træningsapp til telefonen: dagens program, vægt, fremskridt og kalender.

Appen ligger på https://danielfalt.github.io/min-traening/

- `index.html`: hele appen
- `fb.js`: forbindelsen til Firebase, bygget fra `kilde/fb-src.js`
- `firestore.rules`: databasens regler. De skal indsættes i Firebase under Firestore > Rules
- `sw.js`: gør, at appen virker uden net

Byg `fb.js` igen: `npm i firebase@13 esbuild` og derefter
`npx esbuild kilde/fb-src.js --bundle --minify --format=iife --target=safari15 --legal-comments=eof --outfile=fb.js`

Nøglen i `fb-src.js` er offentlig af natur. Det er reglerne, der beskytter data.
