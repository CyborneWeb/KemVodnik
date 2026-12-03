# Lokalna mapa za prenos APK datoteke

Če želite, da gumb **Prenesi APK** na spletni strani prenese datoteko neposredno iz mape virov spletne strani namesto iz GitHub Releases:

1. Kopirajte zgrajeni APK (npr. `kemvodnik-1.1.0.apk`) v to mapo (`website/public/downloads/`).
2. V datoteki `website/src/config/release.ts` nastavite:
   ```ts
   export const RELEASE_CONFIG = {
     ...
     preferLocalResource: true,
     localApkPath: "./downloads/kemvodnik-1.1.0.apk",
   };
   ```
3. Ponovno zgradite stran (`npm run build`) ali potisnite spremembe na GitHub (`main`).

Privzeto spletna stran samodejno poišče najnovejšo izdajo in neposredno `.apk` povezavo prek GitHub Releases (`https://github.com/CyborneWeb/KemVodnik/releases/latest`).
