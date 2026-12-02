import {
  ErgGreenDistance,
  ErgGuide,
  KemlerCode,
  Substance,
  SubstanceDetail,
  SubstanceSearchResult,
  stripDiacritics,
} from "../types/models";
import { getDatabase } from "./database";

const DEFAULT_LIMIT = 40;

/**
 * Build a safe FTS5 prefix MATCH expression from arbitrary user input.
 * Strips diacritics so Slovenian queries without č/š/ž (e.g. "zveplova") match cleanly.
 */
function buildFtsMatchQuery(rawQuery: string): string | null {
  const normalized = stripDiacritics(rawQuery).trim();
  // Keep only alphanumeric characters for FTS5 tokens to prevent syntax errors
  const tokens = normalized
    .split(/[^a-zA-Z0-9]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  if (tokens.length === 0) {
    return null;
  }

  return tokens.map((tok) => `"${tok.replace(/"/g, "")}"*`).join(" ");
}

/**
 * Instant offline search supporting:
 *  - ADR Orange Plate top field (Kemler/HIN prefix or exact code)
 *  - ADR Orange Plate bottom field (4-digit UN number prefix or exact code)
 *  - General text query via SQLite FTS5 (substance name SL/EN, UN number, or Kemler code)
 */
export async function searchSubstances(params: {
  unQuery?: string;
  kemlerQuery?: string;
  textQuery?: string;
  limit?: number;
}): Promise<SubstanceSearchResult[]> {
  const db = await getDatabase();
  const limit = params.limit ?? DEFAULT_LIMIT;

  const unClean = (params.unQuery ?? "").replace(/[^0-9]/g, "").slice(0, 4);
  const kemlerClean = (params.kemlerQuery ?? "")
    .toUpperCase()
    .replace(/[^X0-9.A-Z]/g, "")
    .slice(0, 5);
  const textClean = (params.textQuery ?? "").trim();

  // Case 1: Orange Plate lookup (UN and/or Kemler entered)
  if (unClean.length > 0 || kemlerClean.length > 0) {
    const whereClauses: string[] = [];
    const bindParams: (string | number)[] = [];

    if (unClean.length > 0) {
      whereClauses.push("s.un_number LIKE ?");
      bindParams.push(`${unClean}%`);
    }
    if (kemlerClean.length > 0) {
      whereClauses.push("UPPER(COALESCE(s.kemler_hin, '')) LIKE ?");
      bindParams.push(`${kemlerClean}%`);
    }

    // Optional text refinement alongside plate fields
    if (textClean.length > 0) {
      const likeTerm = `%${stripDiacritics(textClean).toLowerCase()}%`;
      whereClauses.push("(LOWER(s.name_en) LIKE ? OR LOWER(s.name_sl) LIKE ?)");
      bindParams.push(likeTerm, likeTerm);
    }

    const orderExactUn = unClean.length > 0 ? "CASE WHEN s.un_number = ? THEN 0 ELSE 1 END," : "";
    const orderExactKemler =
      kemlerClean.length > 0 ? "CASE WHEN UPPER(COALESCE(s.kemler_hin, '')) = ? THEN 0 ELSE 1 END," : "";

    const orderParams: (string | number)[] = [];
    if (unClean.length > 0) orderParams.push(unClean);
    if (kemlerClean.length > 0) orderParams.push(kemlerClean);

    const sql = `
      SELECT
        s.*,
        k.reacts_with_water AS kemler_reacts_with_water
      FROM substances s
      LEFT JOIN kemler_codes k ON s.kemler_hin = k.code
      WHERE ${whereClauses.join(" AND ")}
      ORDER BY
        ${orderExactUn}
        ${orderExactKemler}
        s.un_number ASC,
        s.packing_group ASC,
        s.id ASC
      LIMIT ?;
    `;

    return db.getAllAsync<SubstanceSearchResult>(sql, [...bindParams, ...orderParams, limit]);
  }

  // Case 2: Free-text search via FTS5 (name SL/EN, UN number, Kemler code)
  if (textClean.length === 0) {
    return [];
  }

  const ftsQuery = buildFtsMatchQuery(textClean);
  if (ftsQuery) {
    try {
      const exactCandidate = textClean.toUpperCase();
      const sql = `
        SELECT
          s.*,
          k.reacts_with_water AS kemler_reacts_with_water
        FROM substances_fts fts
        JOIN substances s ON s.id = fts.rowid
        LEFT JOIN kemler_codes k ON s.kemler_hin = k.code
        WHERE substances_fts MATCH ?
        ORDER BY
          CASE
            WHEN s.un_number = ? THEN 0
            WHEN UPPER(COALESCE(s.kemler_hin, '')) = ? THEN 1
            ELSE 2
          END,
          bm25(substances_fts, 10.0, 2.0, 3.0, 6.0),
          s.un_number ASC
        LIMIT ?;
      `;
      const ftsResults = await db.getAllAsync<SubstanceSearchResult>(sql, [
        ftsQuery,
        exactCandidate,
        exactCandidate,
        limit,
      ]);
      if (ftsResults.length > 0) {
        return ftsResults;
      }
    } catch (err) {
      console.warn("[KemVodnik DB] FTS5 query fallback:", err);
    }
  }

  // Fallback substring LIKE search (handles partial middle-of-word matches)
  const likePattern = `%${textClean}%`;
  return db.getAllAsync<SubstanceSearchResult>(
    `
      SELECT
        s.*,
        k.reacts_with_water AS kemler_reacts_with_water
      FROM substances s
      LEFT JOIN kemler_codes k ON s.kemler_hin = k.code
      WHERE s.un_number LIKE ?
         OR s.name_en LIKE ?
         OR s.name_sl LIKE ?
         OR COALESCE(s.kemler_hin, '') LIKE ?
      ORDER BY s.un_number ASC, s.id ASC
      LIMIT ?;
    `,
    [likePattern, likePattern, likePattern, likePattern, limit]
  );
}

/**
 * Look up an exact Kemler/HIN code definition (used for live Orange Plate decoding & Kemler tool).
 */
export async function getKemlerCode(code: string): Promise<KemlerCode | null> {
  const clean = code.trim().toUpperCase();
  if (!clean) {
    return null;
  }
  const db = await getDatabase();
  const row = await db.getFirstAsync<KemlerCode>(
    "SELECT * FROM kemler_codes WHERE UPPER(code) = ? LIMIT 1;",
    [clean]
  );
  return row ?? null;
}

/**
 * Search Kemler/HIN codes by prefix or keyword (for Reference Tools screen).
 */
export async function searchKemlerCodes(query: string): Promise<KemlerCode[]> {
  const db = await getDatabase();
  const clean = query.trim();
  if (!clean) {
    return db.getAllAsync<KemlerCode>("SELECT * FROM kemler_codes ORDER BY code ASC;");
  }
  const upper = clean.toUpperCase();
  const likeTerm = `%${clean}%`;
  return db.getAllAsync<KemlerCode>(
    `
      SELECT * FROM kemler_codes
      WHERE UPPER(code) LIKE ?
         OR description_en LIKE ?
         OR description_sl LIKE ?
      ORDER BY
        CASE WHEN UPPER(code) = ? THEN 0 WHEN UPPER(code) LIKE ? THEN 1 ELSE 2 END,
        code ASC;
    `,
    [`${upper}%`, likeTerm, likeTerm, upper, `${upper}%`]
  );
}

/**
 * Fetch complete detail record for a substance by its primary key ID.
 */
export async function getSubstanceDetailById(id: number): Promise<SubstanceDetail | null> {
  const db = await getDatabase();
  const substance = await db.getFirstAsync<Substance>(
    "SELECT * FROM substances WHERE id = ? LIMIT 1;",
    [id]
  );
  if (!substance) {
    return null;
  }

  const [guide, kemler, greenDistances] = await Promise.all([
    db.getFirstAsync<ErgGuide>(
      "SELECT * FROM erg_guides WHERE guide_number = ? LIMIT 1;",
      [substance.erg_guide_id]
    ),
    substance.kemler_hin
      ? db.getFirstAsync<KemlerCode>(
          "SELECT * FROM kemler_codes WHERE UPPER(code) = UPPER(?) LIMIT 1;",
          [substance.kemler_hin]
        )
      : Promise.resolve(null),
    db.getAllAsync<ErgGreenDistance>(
      `
        SELECT * FROM erg_green_distances
        WHERE un_number = ?
        ORDER BY when_spilled_in_water ASC, id ASC;
      `,
      [substance.un_number]
    ),
  ]);

  return {
    substance,
    guide: guide ?? null,
    kemler: kemler ?? null,
    greenDistances,
  };
}

/**
 * Fetch a single ERG Orange Guide by its guide number (used for cross-guide pop-up modal).
 */
export async function getErgGuideByNumber(guideNumber: number): Promise<ErgGuide | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ErgGuide>(
    "SELECT * FROM erg_guides WHERE guide_number = ? LIMIT 1;",
    [guideNumber]
  );
  return row ?? null;
}

/**
 * Fetch all ERG Orange Guides (for browsing/reference).
 */
export async function getAllErgGuides(): Promise<ErgGuide[]> {
  const db = await getDatabase();
  return db.getAllAsync<ErgGuide>("SELECT * FROM erg_guides ORDER BY guide_number ASC;");
}
