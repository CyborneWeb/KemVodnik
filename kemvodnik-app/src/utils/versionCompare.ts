/**
 * Pure SemVer comparison utilities supporting pre-release tags
 * (e.g. "1.3.0" > "1.3.0-beta.10" > "1.3.0-beta.2" > "1.3.0-beta.1" > "1.2.0").
 */

export function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, "");
}

export function isPrereleaseVersion(raw: string): boolean {
  const normalized = normalizeVersion(raw).split("+")[0];
  const dashIdx = normalized.indexOf("-");
  return dashIdx !== -1 && normalized.slice(dashIdx + 1).trim().length > 0;
}

function splitPrerelease(raw: string): { core: number[]; pre: string[] } {
  const withoutBuild = normalizeVersion(raw).split("+")[0];
  const dashIdx = withoutBuild.indexOf("-");
  const coreStr = dashIdx === -1 ? withoutBuild : withoutBuild.slice(0, dashIdx);
  const preStr = dashIdx === -1 ? "" : withoutBuild.slice(dashIdx + 1).trim();

  const core = coreStr.split(".").map((n) => parseInt(n, 10) || 0);
  const pre = preStr.length > 0 ? preStr.split(".") : [];
  return { core, pre };
}

/**
 * Compares two SemVer strings including pre-release identifiers.
 * Returns > 0 if `a > b`, < 0 if `a < b`, 0 if equal.
 */
export function compareVersions(a: string, b: string): number {
  const parsedA = splitPrerelease(a);
  const parsedB = splitPrerelease(b);

  const maxCore = Math.max(parsedA.core.length, parsedB.core.length);
  for (let i = 0; i < maxCore; i++) {
    const numA = parsedA.core[i] ?? 0;
    const numB = parsedB.core[i] ?? 0;
    if (numA !== numB) {
      return numA - numB;
    }
  }

  const hasPreA = parsedA.pre.length > 0;
  const hasPreB = parsedB.pre.length > 0;

  // Stable release (no pre-release suffix) is ALWAYS newer than pre-release of the same core version
  if (!hasPreA && !hasPreB) return 0;
  if (!hasPreA && hasPreB) return 1;
  if (hasPreA && !hasPreB) return -1;

  const maxPre = Math.max(parsedA.pre.length, parsedB.pre.length);
  for (let i = 0; i < maxPre; i++) {
    const idA = parsedA.pre[i];
    const idB = parsedB.pre[i];
    if (idA === undefined) return -1;
    if (idB === undefined) return 1;

    const isNumA = /^\d+$/.test(idA);
    const isNumB = /^\d+$/.test(idB);

    if (isNumA && isNumB) {
      const diff = parseInt(idA, 10) - parseInt(idB, 10);
      if (diff !== 0) return diff;
    } else if (isNumA !== isNumB) {
      // SemVer 2.0: numeric identifiers have lower precedence than non-numeric
      return isNumA ? -1 : 1;
    } else {
      const cmp = idA.localeCompare(idB);
      if (cmp !== 0) return cmp;
    }
  }

  return 0;
}
