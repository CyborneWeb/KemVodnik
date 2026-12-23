import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { buildCrisisSummary } from "../src/utils/crisisSummary.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, "..");

function makeSubstance(overrides = {}) {
  return {
    id: 1,
    un_number: "1202",
    name_en: "GAS OIL or DIESEL FUEL",
    name_sl: "PLINSKO OLJE ali DIZELSKO GORIVO",
    adr_class: "3",
    classification_code: "F1",
    packing_group: "III",
    labels: "3",
    kemler_hin: "30",
    tunnel_code: "(D/E)",
    erg_guide_id: 128,
    has_polymerization: 0,
    is_tih_green: 0,
    ...overrides,
  };
}

function makeGuide(overrides = {}) {
  return {
    guide_number: 128,
    title_en: "Flammable Liquids (Water-Immiscible)",
    title_sl: "Vnetljive tekočine (vodonetopne)",
    hazards_fire_en: "HIGHLY FLAMMABLE. Vapors may form explosive mixtures with air.",
    hazards_fire_sl: "ZELO VNETLJIVO.",
    hazards_health_en: "Inhalation or contact with material may irritate skin and eyes.",
    hazards_health_sl: "Vdihavanje ali stik draži kožo in oči.",
    public_safety_en: "",
    public_safety_sl: "",
    protective_clothing_en:
      "• Wear positive pressure self-contained breathing apparatus (SCBA).\n• Structural firefighters' protective clothing provides thermal protection but only limited chemical protection.",
    protective_clothing_sl: "",
    evacuation_en:
      "Immediate Precautionary Measure\n• Isolate spill or leak area for at least 50 meters in all directions.\nLarge Spill\n• Consider initial downwind evacuation for at least 300 meters.\nFire\n• If tank, rail car or tank truck is involved in a fire, ISOLATE for 800 meters in all directions.",
    evacuation_sl:
      "Takojšen previdnostni ukrep\n• Izolirajte območje razlitja za najmanj 50 metrov v vse smeri.\nVečje razlitje\n• Evakuirajte najmanj 300 metrov v smeri vetra.\nPožar\n• Če gori cisterna, izolirajte 800 metrov v vse smeri.",
    response_fire_en:
      "CAUTION: The majority of these products have a very low flash point. Use of water spray when fighting fire may be inefficient.\nSmall Fire\n• Dry chemical, CO2, water spray or regular foam.\nLarge Fire\n• Water spray, fog or regular foam.\n• Avoid aiming straight or solid streams directly onto the product.",
    response_fire_sl: "",
    response_spill_en: "",
    response_spill_sl: "",
    first_aid_en: "",
    first_aid_sl: "",
    ...overrides,
  };
}

test("buildCrisisSummary returns 4 concise tiles with correct tab targets for flammable liquid (UN 1202)", () => {
  const detail = {
    substance: makeSubstance(),
    guide: makeGuide(),
    kemler: {
      code: "30",
      description_en: "Flammable liquid",
      description_sl: "Vnetljiva tekočina",
      reacts_with_water: 0,
    },
    greenDistances: [],
  };

  const summarySl = buildCrisisSummary(detail, { language: "sl" });
  assert.equal(summarySl.title, "30-SEKUNDNI KRIZNI POVZETEK");
  assert.equal(summarySl.tiles.length, 4);

  const [fire, ppe, iso, hazard] = summarySl.tiles;
  assert.equal(fire.key, "extinguishing");
  assert.equal(fire.targetTab, "response");
  assert.match(fire.headline, /PENA|PRAH/i);

  assert.equal(ppe.key, "ppe");
  assert.equal(ppe.label, "ZAŠČITNA OPREMA");
  assert.equal(ppe.targetTab, "ppe");
  assert.equal(ppe.headline, "IDA + GASILSKA OBLEKA");

  assert.equal(iso.key, "isolation");
  assert.equal(iso.targetTab, "ppe");
  assert.equal(iso.headline, "50 m");
  assert.match(iso.detail, /800 m/);

  assert.equal(hazard.key, "hazard");
  assert.equal(hazard.targetTab, "hazards");
  assert.equal(hazard.headline, "VNETLJIVA TEKOČINA");

  const summaryEn = buildCrisisSummary(detail, { language: "en" });
  assert.equal(summaryEn.title, "30-SECOND CRISIS SUMMARY");
  assert.equal(summaryEn.tiles[1].label, "PROTECTIVE GEAR");
  assert.equal(summaryEn.tiles[1].headline, "SCBA + TURNOUT GEAR");
  assert.equal(summaryEn.tiles[2].headline, "50 m");
  assert.equal(summaryEn.tiles[3].headline, "FLAMMABLE LIQUID");
});

test("buildCrisisSummary highlights water prohibition for Kemler X and water-reactive materials (UN 1428)", () => {
  const detail = {
    substance: makeSubstance({
      un_number: "1428",
      name_en: "SODIUM",
      name_sl: "NATRIJ",
      adr_class: "4.3",
      kemler_hin: "X423",
      erg_guide_id: 138,
    }),
    guide: makeGuide({
      guide_number: 138,
      title_en: "Substances - Water-Reactive (Emitting Flammable Gases)",
      protective_clothing_en:
        "• Wear positive pressure self-contained breathing apparatus (SCBA).\n• Wear chemical protective clothing that is specifically recommended by the manufacturer when there is NO RISK OF FIRE.",
      response_fire_en:
        "• DO NOT USE WATER OR FOAM.\nSmall Fire\n• Dry chemical, soda ash, lime or sand.",
    }),
    kemler: {
      code: "X423",
      description_en: "Flammable solid which reacts dangerously with water",
      description_sl: "Vnetljiva trdna snov, ki nevarno reagira z vodo",
      reacts_with_water: 1,
    },
    greenDistances: [],
  };

  const summary = buildCrisisSummary(detail, { language: "sl" });
  const [fire, ppe, , hazard] = summary.tiles;

  assert.equal(fire.severity, "danger");
  assert.equal(fire.tag, "X");
  assert.match(fire.headline, /NE VODA/i);
  assert.match(fire.detail, /Prah|pesek/i);

  assert.equal(ppe.severity, "warning");
  assert.equal(ppe.headline, "IDA + KEMIČNA OBLEKA");

  assert.equal(hazard.severity, "danger");
  assert.equal(hazard.headline, "VODOREAKTIVNO (X)");
});

test("buildCrisisSummary handles explosives (Guide 112) with DO NOT FIGHT CARGO and 500 m danger isolation", () => {
  const detail = {
    substance: makeSubstance({
      un_number: "0004",
      name_en: "AMMONIUM PICRATE",
      name_sl: "AMONIJEV PIKRAT",
      adr_class: "1",
      kemler_hin: null,
      erg_guide_id: 112,
    }),
    guide: makeGuide({
      guide_number: 112,
      response_fire_en:
        "CARGO Fire\n• DO NOT fight fire when fire reaches cargo! Cargo may EXPLODE!",
      evacuation_sl:
        "Takojšen previdnostni ukrep\n• Takoj izolirajte območje razlitja za najmanj 500 metrov v vse smeri.\nPožar\n• Izolirajte 1600 metrov v vse smeri.",
    }),
    kemler: null,
    greenDistances: [],
  };

  const summary = buildCrisisSummary(detail, { language: "sl" });
  const [fire, , iso, hazard] = summary.tiles;

  assert.equal(fire.severity, "danger");
  assert.equal(fire.headline, "NE GASI TOVORA!");
  assert.equal(iso.severity, "danger");
  assert.equal(iso.headline, "500 m");
  assert.match(iso.detail, /1,6 km/);
  assert.equal(hazard.severity, "danger");
  assert.equal(hazard.headline, "EKSPLOZIVNOST");
});

test("buildCrisisSummary reflects dynamic TIH Green Table distances and chemical PPE (UN 1017 Chlorine)", () => {
  const detail = {
    substance: makeSubstance({
      un_number: "1017",
      name_en: "CHLORINE",
      name_sl: "KLOR",
      adr_class: "2",
      kemler_hin: "265",
      erg_guide_id: 124,
      is_tih_green: 1,
    }),
    guide: makeGuide({
      guide_number: 124,
      protective_clothing_en:
        "• Wear positive pressure self-contained breathing apparatus (SCBA).\n• Wear chemical protective clothing that is specifically recommended by the manufacturer when there is NO RISK OF FIRE.",
      response_fire_en:
        "Small Fire\n• Dry chemical or CO2.\nLarge Fire\n• Water spray, fog or regular foam.",
    }),
    kemler: {
      code: "265",
      description_en: "Toxic oxidizing gas",
      description_sl: "Strupen oksidacijski plin",
      reacts_with_water: 0,
    },
    greenDistances: [
      {
        id: 1,
        un_number: "1017",
        material_name_en: "Chlorine",
        material_name_sl: "Klor",
        when_spilled_in_water: 0,
        small_isolate_m: 60,
        small_day_km: 0.3,
        small_night_km: 1.5,
        large_isolate_m: 300,
        large_day_km: 2.2,
        large_night_km: 5.5,
        generated_gases_en: "",
        generated_gases_sl: "",
      },
    ],
  };

  const smallDay = buildCrisisSummary(detail, {
    language: "sl",
    tihSelection: { spillSize: "small", timeOfDay: "day", inWater: false },
  });
  assert.equal(smallDay.tiles[1].headline, "IDA + KEMIČNA OBLEKA");
  assert.equal(smallDay.tiles[2].severity, "tih");
  assert.equal(smallDay.tiles[2].tag, "TIH");
  assert.equal(smallDay.tiles[2].headline, "60 m");
  assert.match(smallDay.tiles[2].detail, /300 m/);
  assert.equal(smallDay.tiles[3].headline, "TIH – STRUPEN VDIH");
  assert.match(smallDay.tiles[3].detail, /BLEVE/);

  const largeNightEn = buildCrisisSummary(detail, {
    language: "en",
    tihSelection: { spillSize: "large", timeOfDay: "night", inWater: false },
  });
  assert.equal(largeNightEn.tiles[2].headline, "300 m");
  assert.match(largeNightEn.tiles[2].detail, /5\.5 km/);
  assert.match(largeNightEn.tiles[2].detail, /large, night/);
});

test("buildCrisisSummary captures polymerization, BLEVE, and special ERG exceptions accurately", () => {
  // Polymerization + BLEVE (UN 1010 Butadiene, Guide 116)
  const polySummary = buildCrisisSummary(
    {
      substance: makeSubstance({
        un_number: "1010",
        name_en: "BUTADIENES, STABILIZED",
        name_sl: "BUTADIENI, STABILIZIRANI",
        adr_class: "2",
        kemler_hin: "239",
        erg_guide_id: 116,
        has_polymerization: 1,
      }),
      guide: makeGuide({
        guide_number: 116,
        response_fire_en:
          "• DO NOT EXTINGUISH A LEAKING GAS FIRE UNLESS LEAK CAN BE STOPPED.",
      }),
      kemler: null,
      greenDistances: [],
    },
    { language: "sl" }
  );
  assert.equal(polySummary.tiles[0].headline, "NE GASI UHAJANJA");
  assert.equal(polySummary.tiles[3].headline, "POLIMERIZACIJA (P)");
  assert.match(polySummary.tiles[3].detail, /BLEVE/);

  // Alcohol-resistant foam + invisible flame (UN 1170 Ethanol, Guide 127)
  const ethanolSummary = buildCrisisSummary(
    {
      substance: makeSubstance({
        un_number: "1170",
        name_en: "ETHANOL",
        name_sl: "ETANOL",
        adr_class: "3",
        kemler_hin: "33",
        erg_guide_id: 127,
      }),
      guide: makeGuide({
        guide_number: 127,
        response_fire_en:
          "CAUTION: The majority of these products have a very low flash point.\nSmall Fire\n• Dry chemical, CO2, water spray or alcohol-resistant foam.",
      }),
      kemler: null,
      greenDistances: [],
    },
    { language: "sl" }
  );
  assert.equal(ethanolSummary.tiles[0].headline, "ALK. PENA / PRAH");
  assert.match(ethanolSummary.tiles[0].detail, /Neviden plamen/i);

  // LNG UN 1972 water prohibition override inside Guide 115
  const lngSummary = buildCrisisSummary(
    {
      substance: makeSubstance({
        un_number: "1972",
        name_en: "METHANE, REFRIGERATED LIQUID",
        name_sl: "METAN, GLOBOKO OHLAJENA TEKOČINA",
        adr_class: "2",
        kemler_hin: "223",
        erg_guide_id: 115,
      }),
      guide: makeGuide({
        guide_number: 115,
        protective_clothing_en:
          "• Wear positive pressure self-contained breathing apparatus (SCBA).\n• Always wear thermal protective clothing when handling refrigerated/cryogenic liquids.",
        response_fire_en:
          "• DO NOT EXTINGUISH A LEAKING GAS FIRE UNLESS LEAK CAN BE STOPPED.",
      }),
      kemler: null,
      greenDistances: [],
    },
    { language: "sl" }
  );
  assert.equal(lngSummary.tiles[0].severity, "danger");
  assert.match(lngSummary.tiles[0].headline, /BREZ VODE NA LNG/i);
  assert.equal(lngSummary.tiles[1].headline, "IDA + GASILSKA / TERMO");
  assert.equal(lngSummary.tiles[3].headline, "BLEVE / VNETLJIV PLIN");
  assert.doesNotMatch(lngSummary.tiles[3].detail, /^Vnetljiv plin$/);
});

test("buildCrisisSummary produces valid, concise 4-tile summaries for every substance in offline SQLite DB", async () => {
  const dbPath = path.join(APP_ROOT, "assets", "db", "kemvodnik.db");
  assert.equal(fs.existsSync(dbPath), true, "Offline SQLite DB must exist");

  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(dbPath, { readOnly: true });

  const guidesMap = new Map(
    db
      .prepare("SELECT * FROM erg_guides")
      .all()
      .map((g) => [g.guide_number, g])
  );
  const kemlerMap = new Map(
    db
      .prepare("SELECT * FROM kemler_codes")
      .all()
      .map((k) => [k.code, k])
  );
  const greenMap = new Map();
  for (const row of db.prepare("SELECT * FROM erg_green_distances").all()) {
    if (!greenMap.has(row.un_number)) greenMap.set(row.un_number, []);
    greenMap.get(row.un_number).push(row);
  }

  const substances = db.prepare("SELECT * FROM substances").all();
  assert.ok(substances.length > 2000, "Expected full ADR/ERG substance catalog");

  for (const substance of substances) {
    const detail = {
      substance,
      guide: guidesMap.get(substance.erg_guide_id) ?? null,
      kemler: substance.kemler_hin
        ? (kemlerMap.get(substance.kemler_hin) ?? null)
        : null,
      greenDistances: greenMap.get(substance.un_number) ?? [],
    };

    for (const language of ["sl", "en"]) {
      const summary = buildCrisisSummary(detail, { language });
      assert.equal(summary.tiles.length, 4);
      for (const tile of summary.tiles) {
        assert.ok(
          tile.headline.trim().length > 0 && tile.headline.length <= 32,
          `Headline out of bounds for UN ${substance.un_number} (${language}/${tile.key}): "${tile.headline}"`
        );
        assert.ok(
          tile.detail.trim().length > 0 && tile.detail.length <= 64,
          `Detail out of bounds for UN ${substance.un_number} (${language}/${tile.key}): "${tile.detail}"`
        );
      }
    }
  }
});

test("CrisisSummaryCard is integrated right under substance header with collapse toggle and theme support", () => {
  const cardSource = fs.readFileSync(
    path.join(APP_ROOT, "src", "components", "CrisisSummaryCard.tsx"),
    "utf8"
  );
  const screenSource = fs.readFileSync(
    path.join(APP_ROOT, "app", "substance", "[id].tsx"),
    "utf8"
  );

  // Component uses theme palette for dark/light mode and supports collapsing
  assert.match(cardSource, /useTheme\(\)/);
  assert.match(cardSource, /setCollapsed/);
  assert.match(cardSource, /accessibilityState=\{\{ expanded: !collapsed \}\}/);
  assert.match(cardSource, /onSelectTile\?\.\(tile\.targetTab, tile\.key\)/);

  // Screen renders CrisisSummaryCard after headerCard and before alertsStack / tabBar
  const headerIdx = screenSource.indexOf("HEADER: ADR Orange Plate");
  const summaryIdx = screenSource.indexOf("<CrisisSummaryCard");
  const alertsIdx = screenSource.indexOf("CRITICAL SAFETY ALERTS BANNER");
  const tabBarIdx = screenSource.indexOf("GLOVE-FRIENDLY 3-TAB SEGMENTED VIEW");

  assert.ok(headerIdx > 0 && summaryIdx > headerIdx);
  assert.ok(alertsIdx > summaryIdx);
  assert.ok(tabBarIdx > alertsIdx);
  assert.match(screenSource, /onSelectTile=\{handleSelectCrisisTile\}/);
});
