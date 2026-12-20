# Caterpillar

Hra s housenkou. Hraj na https://vesely266.github.io/Caterpillar/

Na iPhonu: otevři odkaz v Safari, Sdílet → Přidat na plochu.

## Sestavení a kontroly

Zdrojem hry je jediný soubor `android/app/src/main/assets/index.html`. Webový `index.html` z něj vytvoří `build.py`.

```sh
npm install                          # Playwright v zamčené verzi
npx playwright install chromium
npm test                             # sestavení + regresní kontroly + doplňkové kontroly
```

Výsledek regresních kontrol se uloží do `tests/kontrola.md`. Stejné kontroly běží na GitHubu před každým sestavením APK. Bez nastaveného podpisového klíče se APK veřejně nevydá, zůstane jen jako artefakt sestavení.
