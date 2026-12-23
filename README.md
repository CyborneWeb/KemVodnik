<p align="center">
  <img src="website/public/assets/icon.png" alt="KemVodnik" width="110" />
</p>

<h1 align="center">KemVodnik</h1>

<p align="center">
  <strong>Odprtokodni offline vodnik za nevarne snovi (ADR 2025 &amp; ERG 2024) za slovenske gasilce in prve posredovalce.</strong>
</p>

<p align="center">
  <a href="https://cyborneweb.github.io/KemVodnik/"><strong>Predstavitvena spletna stran</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/CyborneWeb/KemVodnik/releases/latest"><strong>Prenesi Android APK (v1.4.0)</strong></a>
  &nbsp;·&nbsp;
  <a href="#posnetki-zaslona"><strong>Posnetki zaslona</strong></a>
</p>

**KemVodnik** je odprtokodna mobilna aplikacija (Android / iOS), zasnovana za slovenske gasilce in prve posredovalce. Omogoča hitro iskanje nevarnih snovi po **UN številki**, **Kemlerjevi (HIN) kodi** ali **imenu snovi** (v slovenščini ali angleščini) ter takojšen pregled nevarnosti, osebne varovalne opreme (OVO), izolacijskih/evakuacijskih razdalj in ukrepov posredovanja — **popolnoma brez internetne povezave**.

Aplikacija je bila **navdihnjena z obstoječo slovensko aplikacijo NevSnov**, vendar gre za popolnoma samostojen, neodvisen in na novo zasnovan projekt, ki ni povezan z avtorji ali vzdrževalci aplikacije NevSnov oziroma URSZR.

---

## Posnetki zaslona

### Nočni način (privzeto za nočne intervencije)

<table>
  <tr>
    <td align="center"><img src="website/public/screenshots/home-dark.jpg" width="200" alt="Začetni zaslon – ADR oranžna tabla" /><br /><sub><b>Začetni zaslon &amp; ADR tabla</b></sub></td>
    <td align="center"><img src="website/public/screenshots/zones-map-dark.jpg" width="200" alt="Satelitska skica varnostnih con" /><br /><sub><b>Satelitska skica con (GPS)</b></sub></td>
    <td align="center"><img src="website/public/screenshots/detail-hazards-dark.jpg" width="200" alt="Podrobnosti snovi – Nevarnosti" /><br /><sub><b>Nevarnosti &amp; Kemler</b></sub></td>
    <td align="center"><img src="website/public/screenshots/detail-protection-dark.jpg" width="200" alt="Zaščita (OVO) in razdalje" /><br /><sub><b>OVO &amp; Evakuacija</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="website/public/screenshots/detail-actions-dark.jpg" width="200" alt="Ukrepi in gašenje požara" /><br /><sub><b>Ukrepi &amp; Gašenje</b></sub></td>
    <td align="center"><img src="website/public/screenshots/tools-kemler-dark.jpg" width="200" alt="Kemler dekodirnik" /><br /><sub><b>Kemler (HIN) dekodirnik</b></sub></td>
    <td align="center"><img src="website/public/screenshots/tools-placards-dark.jpg" width="200" alt="ADR nalepke nevarnosti" /><br /><sub><b>ADR razredi 1–9</b></sub></td>
    <td align="center"><img src="website/public/screenshots/tools-emergency-dark.jpg" width="200" alt="Slovenske nujne številke" /><br /><sub><b>Nujne številke (SI)</b></sub></td>
  </tr>
</table>

### Dnevni način (visok kontrast za močno sonce)

<table>
  <tr>
    <td align="center"><img src="website/public/screenshots/home-light.jpg" width="200" alt="Začetni zaslon – Dnevni način" /><br /><sub><b>Začetni zaslon (Dan)</b></sub></td>
    <td align="center"><img src="website/public/screenshots/zones-map-light.jpg" width="200" alt="Satelitska skica con – Dnevni način" /><br /><sub><b>Satelitska skica con (Dan)</b></sub></td>
    <td align="center"><img src="website/public/screenshots/detail-hazards-light.jpg" width="200" alt="Nevarnosti – Dnevni način" /><br /><sub><b>Podrobnosti snovi (Dan)</b></sub></td>
    <td align="center"><img src="website/public/screenshots/tools-kemler-light.jpg" width="200" alt="Kemler dekodirnik – Dnevni način" /><br /><sub><b>Kemler dekodirnik (Dan)</b></sub></td>
  </tr>
</table>

---

> [!WARNING]
> **POMEMBNO VARNOSTNO OPOZORILO (DISCLAIMER)**
>
> Podatki v podatkovni bazi (`kemvodnik.db`) so bili **samodejno izluščeni (parsani) iz uradnih PDF dokumentov (ADR 2025 in ERG 2024) ter prevedeni v slovenski jezik s pomočjo AI / LLM modelov**.
>
> Zaradi avtomatiziranega parsanja in strojnega/AI prevajanja **obstaja možnost napak, pomanjkljivosti ali odstopanj** v imenih snovi, klasifikacijah, varnostnih razdaljah ali opisih ukrepov.
>
> - Aplikacija **ni uradni priročnik** in služi **izključno kot informativni pripomoček**.
> - Pred operativnimi odločitvami na intervencijah se **izrecno priporoča dodatno preverjanje pri uradnih in drugih zanesljivih virih podatkov** (uradna izdaja ADR, uradni ERG 2024, ERI-karte, varnostni listi proizvajalca – SDS, Center za klinično toksikologijo UKC Ljubljana, ELME ter veljavni operativni postopki GZS/URSZR).
> - Avtorji ne prevzemajo odgovornosti za kakršno koli škodo ali posledice, nastale zaradi uporabe aplikacije ali morebitnih netočnosti v podatkih.

---

## Ključne funkcionalnosti

### 1. 100 % delovanje brez povezave (Offline-First SQLite + FTS5)
- Vsa vsebina je shranjena v lokalni SQLite bazi (`kemvodnik.db`, ~1,45 MB), vgrajeni neposredno v aplikacijo:
  - **2.953 vnosov nevarnih snovi** (**2.361 unikatnih UN/ID številk**) iz **ADR 2025 (Poglavje 3.2, Tabela A)** in **ERG 2024 (Rumena sekcija)**.
  - **62 aktivnih oranžnih vodnikov ERG 2024** (vodniki 111–174; prazna vodnika 121 in 167 sta preskočena).
  - **98 Kemlerjevih (HIN) kod** z oznako vodoreaktivnosti.
  - **537 metričnih zapisov Zelene tabele (TIH)** iz ERG 2024 Tabele 1 in Tabele 2 (za vseh 272 snovi TIH, vključno s 108 vodoreaktivnimi zapisi in sproščenimi strupenimi plini).
- **Trenutno FTS5 iskanje (`< 50 ms`)** brez internetne povezave, odporno na šumnike (npr. iskanje `zveplova` najde `ŽVEPLOVA KISLINA`).
- **Enoklikni preklop `SL / EN`**: celoten vmesnik in vsa lokalna baza (ERG 2024 vodniki, Kemler/HIN, Zelena tabela TIH, predorske kode, skica con) delujeta v **slovenščini** (privzeto) ali v **izvirni angleščini ERG 2024** brez ponovnega poizvedovanja baze in brez interneta.

### 2. Začetni zaslon – Interaktivna ADR oranžna tabla in iskalnik
- **Interaktivna ADR oranžna tabla**: zvesta grafična ponazoritev evropske oranžne table:
  - **Zgornje polje (Kemler / HIN)**: neposreden vnos kode nevarnosti z velikim gumbom **`X`** za hitro preklapljanje predpone za nevarno reakcijo z vodo ter **sprotnim dekodiranjem kode** pod tablo.
  - **Spodnje polje (UN število)**: vnos 4-mestne številke UN z ohranjanjem vodilnih ničel (npr. `0004` za eksplozive razreda 1).
- **Tekstu prilagojen iskalnik**: iskanje po slovenskem ali angleškem imenu snovi, UN številki ali Kemler kodi.
- **Pogoste intervencije**: hitri gumbi za najpogostejše snovi na terenu (`1202` Kurilno olje/Dizel, `1203` Bencin, `1075` UNP, `1005` Amoniak, `1017` Klor, `1830` Žveplova kislina).
- **Zadnji ogledi**: samodejno shranjevanje zadnjih 10 pregledanih snovi lokalno na napravi.

### 3. Podroben pregled snovi (3 pregledni zavihki + 30-sekundni krizni povzetek)
- **Glava z ADR podatki**:
  - ADR oranžna tabla, slovensko ime snovi + angleški podnaslov, številka ERG vodnika, **ADR razred**, **klasifikacijska oznaka**, **embalažna skupina (PG)** in **predorska omejitvena koda** s slovensko razlago (npr. `(D/E)`, `(B1000C)`).
  - **Vizualne SVG ADR nalepke nevarnosti** (avtomatski izris rombov glede na stolpec nalepk, npr. `2.3+5.1+8`).
- **Krizni povzetek za vodjo intervencije (zložljiva 2×2 kartica)**:
  - Takoj pod glavo snovi prikaže 4 čiste, visokokontrastne ploščice: **Gašenje** (s posebnim opozorilom za prepoved vode / `X`), **Zaščitna oprema** (IDA + gasilska ali kemična obleka), **Izolacija** (dinamični polmer iz TIH ali ERG) in **Ključna nevarnost** (TIH, BLEVE, polimerizacija, vodoreaktivnost, eksplozivnost). Dotik posamezne ploščice takoj skoči na ustrezen zavihek.
- **Kritični varnostni pasovi**:
  - **`X` / vodoreaktivnost**: rdeč opozorilni pas **»NEVARNA REAKCIJA Z VODO!«**
  - **Polimerizacija (`P`)**: oranžen opozorilni pas **»NEVARNOST POLIMERIZACIJE (P)«**
  - **Strupeno pri vdihavanju (`TIH`)**: zelen opozorilni pas **»STRUPENO PRI VDIHAVANJU (TIH) – Poglej razdalje!«** s hitrim skokom na kartico razdalj.
- **Zavihek 1 – Nevarnosti**:
  - Celotna razlaga Kemlerjeve kode ter razčlenitev po posameznih števkah.
  - **Požar ali eksplozija** in **Nevarnost za zdravje** iz ustreznega oranžnega vodnika ERG (z izpostavljenimi okviri `POZOR:` / `OPOMBA:`).
- **Zavihek 2 – Zaščita & Razdalje**:
  - **Interaktivna kartica Zelene tabele (TIH)** za strupene snovi pri vdihavanju:
    - Preklop **Majhno razlitje (≤ 200 L) / Veliko razlitje (> 200 L)**.
    - Preklop **Dan / Noč**.
    - Preklop **Na kopnem / Razlitje v vodo** pri snovih z obema scenarijema (npr. `UN 1746`, `UN 1836`).
    - Izpis **sproščenih strupenih plinov ob stiku z vodo (Tabela 2)** (npr. `H2S (Vodikov sulfid), SO2 (Žveplov dioksid)`).
    - Posebno opozorilo za **ERG Tabelo 3** pri velikem razlitju pogostih plinov TIH (`UN 1005`, `1017`, `1040`, `1050`, `1052`, `1079`, `2186`).
  - **Satelitska skica varnostnih con (celozaslonski prikaz)**:
    - Samodejno skicira **rdečo** (vročo / izolacijsko), **rumeno** (toplo / dekontaminacijsko), **zeleno** (hladno / varno) cono ter **cono priporočene evakuacije** v natančnem merilu na satelitski podlagi (Esri World Imagery) z avtomatskim preklopom na offline metrično mrežo brez interneta.
    - Podpira tekoče **60 FPS GPU premikanje karte z enim prstom**, **približevanje/oddaljevanje s ščipom (pinch-to-zoom) v točki dotika** ter **tap za premik centra izliva**, ročne smerne puščice (`25–250 m`) in ročni vnos koordinat (npr. iz ReCO 112).
    - **Kompasna orientacija na terenu:** lokacija gasilca je prikazana kot **usmerjena puščica s snopom pogleda** glede na kompas telefona, z gumbom na robu zemljevida pa lahko vklopite tudi **samodejno vrtenje zemljevida v smer pogleda (Heading-Up)** za lažjo orientacijo na neznanem terenu (deljenje PNG skice se samodejno zaklene nazaj proti severu).
    - **Avtomatski veter (vreme) in smer vetra s kompasom:** gumb **»Pridobi veter«** (Open-Meteo za koordinate izliva — zahteva internet) samodejno pridobi hitrost (`m/s` in `km/h`) in obrne smer zavetrja; gumb **»Veter s kompasom«** (`100 % offline`) omogoča ročno usmeritev telefona v smer širjenja oblaka/dima in zaklep smeri z enim dotikom; ročna izbira (`360°`, `S–SZ`) ostane vedno na voljo.
    - **Deljenje situacije za ReCO 112 in enote (`Deli` / `Kopiraj sporočilo`):** samodejno centrira skico in deli PNG sliko varnostnih con skupaj s čistim strukturiranim poročilom (UN, ime snovi, Kemler/HIN, ERG vodnik, koordinate, povezava na zemljevid, polmeri con, smer in hitrost vetra) ali kopira offline predlogo za SMS.
    - Prikazuje oddaljenost in smer vašega GPS položaja glede na center izliva ter omogoča preklop **Razlitje / Požar cisterne**.
  - **Osebna varovalna oprema (OVO)** (IDA, gasilska / kemična / termozaščitna obleka), **Evakuacija in izolacija** (izključno metrične enote: `m`, `km`) ter **Varnost ljudi**.
- **Zavihek 3 – Ukrepi**:
  - **Gašenje požara**, **Razlitje ali uhajanje**, **Prva pomoč** in hiter gumb za klic primarne nujne številke izbrane države (privzeto **112**).

### 4. Terenska orodja (`Orodja`)
- **Kemler (HIN) dekodirnik**:
  - Velika tipkovnica za rokavice (`X`, `2–9`, `0`, `Briši`, `Počisti`) in iskalnik po vseh 98 Kemlerjevih kodah.
  - Sprotna razlaga celotne kode in posameznih števk po ADR 5.3.2.3.
- **ADR razredi in nalepke nevarnosti (1–9)**:
  - Vizualni pregled vseh 15 ADR razredov/podrazredov z SVG nalepkami in opisi nevarnosti.
  - Referenčni pregled **predorskih omejitvenih kod** (`(B)`–`(E)`, `(-)`).
- **Nujne številke po državah (`SI`, `DE`, `US`)** s takojšnjim klicem (`tel:`), neodvisno od izbranega jezika `SL / EN`:
  - **Slovenija (`SI`, privzeto)**: **112** (ReCO / Gasilci / NMP / ELME), **113** (Policija), **01 522 52 83** (Center za klinično toksikologijo – UKC Ljubljana), **01 471 33 22** (URSZR), **01 472 11 00** (URSJV), **1970** (PIC).
  - **Nemčija (`DE`)** in **ZDA (`US`)**: preverjene lokalne številke za klic v sili in zastrupitve (izbira ob prvem zagonu ali v *Nastavitvah*).

### 5. Terensko prilagojen dizajn, Nastavitve in posodobitve
- **Ohranjanje prižganega zaslona (Keep Screen Awake):** med ogledom podrobnosti snovi in celozaslonske satelitske skice con zaslon ostane prižgan (idealno za delo v rokavicah), ob vrnitvi na začetni zaslon pa se zaklepanje znova sprosti za varčevanje z baterijo; kadarkoli nastavljivo v **Nastavitvah**.
- **Visokokontrastni nočni način** (privzeto, zmanjša bleščanje pri nočnih intervencijah) z enim klikom na **dnevni način** (`Dan / Noč`) za dobro čitljivost na močnem soncu.
- **Rokavicam prijazni gumbi** (najmanj `48 × 48 dp`), jasna tipografija in dosledna uporaba **metričnih enot** (`m`, `km`).
- **Stranski meni & Nastavitve:** hiter dostop do jezika (`SL / EN`), države in nujnih številk, dnevnega/nočnega načina, ohranjanja zaslona, izbire kanala posodobitev (**Stabilne / Beta**) in stanja lokacijskega dovoljenja GPS.
- **Vgrajeno preverjanje posodobitev** na zaslonu *O aplikaciji*: preveri najnovejšo izdajo na GitHub Releases, prikaže oblikovane opombe izdaje (Markdown) ter (na Androidu) neposredno prenese in zažene namestitev posodobitvenega `.apk`.

---

## Struktura repozitorija

```text
.
├── input/                    # Izvorni PDF dokumenti (ADR 2025 Vol. I & II, ERG 2024)
├── kemvodnik-etl/            # Python ETL cevovod (Extract -> Transform -> Translate -> Validate -> Load)
│   ├── data/
│   │   ├── raw/              # Povezave na izvorne PDF-je
│   │   └── processed/        # Vmesne JSON datoteke in prevajalski slovarji (i18n/)
│   ├── db/
│   │   ├── schema.sql        # Normalizirana SQLite shema + FTS5 + sprožilci
│   │   └── kemvodnik.db      # Generirana offline podatkovna baza
│   └── scripts/              # Parserji (ADR, ERG, Kemler), prevodi, gradnja in validacija baze
├── kemvodnik-app/            # Mobilna aplikacija (React Native + Expo Router + TypeScript)
│   ├── app/                  # Zasloni (Iskanje, Orodja, Podrobnosti snovi)
│   ├── assets/db/            # Vgrajena podatkovna baza kemvodnik.db
│   ├── src/                  # Komponente, podatkovna plast (expo-sqlite), teme in tipi
│   └── build-apk.sh          # Skripta za lokalno gradnjo Android APK
└── website/                  # Statična predstavitvena spletna stran (React + Vite + Tailwind, GitHub Pages)
    ├── public/               # Optimizirani posnetki zaslona, ADR nalepke in opcijska mapa downloads/
    └── src/                  # Komponente, interaktivni ADR demo in samodejni prenos iz GitHub Releases
```

---

## Viri podatkov
- **ADR 2025** (Sporazum o mednarodnem cestnem prevozu nevarnega blaga, UNECE – Vol. I, Poglavje 3.2 Tabela A & Vol. II, Poglavje 5.3)
- **ERG 2024** (*Emergency Response Guidebook 2024* – Rumena sekcija, Oranžni vodniki 111–174, Zelena tabela 1 & 2, Kemler/HIN tabela)

---

## Razvoj in gradnja

### 1. Ponovna gradnja in validacija podatkovne baze (`kemvodnik-etl`)
```bash
kemvodnik-etl/.venv/bin/python kemvodnik-etl/scripts/build_db.py && \
kemvodnik-etl/.venv/bin/python kemvodnik-etl/scripts/validate_db.py && \
cp kemvodnik-etl/db/kemvodnik.db kemvodnik-app/assets/db/kemvodnik.db
```

### 2. Zagon aplikacije v razvojnem načinu (Expo Go)
```bash
cd kemvodnik-app
npm install
npx expo start -c
```

### 3. Lokalna gradnja Android `.apk`
```bash
cd kemvodnik-app
./build-apk.sh
```
Končna namestitvena datoteka se samodejno ustvari glede na različico v `package.json` (npr. `kemvodnik-app/kemvodnik-1.4.0.apk`).

### 4. Predstavitvena spletna stran (`website/` — GitHub Pages)
```bash
cd website
npm install
npm run dev      # lokalni predogled
npm run build    # statična gradnja v website/dist/
```
Ob potisku v vejo `main` delovni tok `.github/workflows/deploy-pages.yml` samodejno zgradi in objavi statično spletno stran na GitHub Pages (v nastavitvah repozitorija **Settings → Pages → Source** izberite **GitHub Actions**). Gumb za prenos samodejno pridobi najnovejšo `.apk` datoteko iz **GitHub Releases** (po želji pa lahko v `website/src/config/release.ts` preklopite na lokalno datoteko v `website/public/downloads/`).

---

## Avtor in licenca

Avtor: **Matic Štucin** ([@CyborneWeb](https://github.com/CyborneWeb))  
Projekt je objavljen pod licenco **MIT** — podrobnosti so v datoteki [LICENSE](LICENSE).
