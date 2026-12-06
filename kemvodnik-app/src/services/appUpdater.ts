import Constants from "expo-constants";
import { File, Paths } from "expo-file-system";
import * as IntentLauncher from "expo-intent-launcher";
import { Linking, Platform } from "react-native";
import type { ContentLanguage } from "../types/models";
import {
  compareVersions,
  isPrereleaseVersion,
  normalizeVersion,
} from "../utils/versionCompare";

export { compareVersions, isPrereleaseVersion };

export const GITHUB_REPO_OWNER = "CyborneWeb";
export const GITHUB_REPO_NAME = "KemVodnik";
export const GITHUB_LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases/latest`;
export const GITHUB_ALL_RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases?per_page=10`;
export const GITHUB_RELEASES_PAGE = `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases`;

const REQUEST_TIMEOUT_MS = 8000;
const APK_MIME_TYPE = "application/vnd.android.package-archive";
// Intent.FLAG_GRANT_READ_URI_PERMISSION
const FLAG_GRANT_READ_URI_PERMISSION = 1;

export interface ReleaseInfo {
  tagName: string;
  version: string;
  releaseName: string;
  notes: string;
  publishedAt: string | null;
  htmlUrl: string;
  apkUrl: string | null;
  apkName: string | null;
  apkSizeBytes: number | null;
}

export type UpdateCheckResult =
  | { status: "up-to-date"; currentVersion: string; release: ReleaseInfo }
  | { status: "update-available"; currentVersion: string; release: ReleaseInfo }
  | { status: "offline"; currentVersion: string }
  | { status: "error"; currentVersion: string; message: string };

export interface DownloadProgressInfo {
  bytesWritten: number;
  totalBytes: number;
  ratio: number; // 0..1, or -1 if indeterminate
}

interface GithubAssetResponse {
  name?: string;
  browser_download_url?: string;
  size?: number;
}

interface GithubLatestReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  draft?: boolean;
  prerelease?: boolean;
  published_at?: string;
  html_url?: string;
  assets?: GithubAssetResponse[];
}

export function getCurrentAppVersion(): string {
  return Constants.expoConfig?.version ?? "1.3.0";
}

export function formatMegabytes(
  bytes: number | null | undefined,
  lang: ContentLanguage = "sl"
): string {
  if (!bytes || bytes <= 0) return "";
  const raw = (bytes / (1024 * 1024)).toFixed(1);
  return `${lang === "en" ? raw : raw.replace(".", ",")} MB`;
}

export function formatReleaseDate(
  iso: string | null,
  lang: ContentLanguage = "sl"
): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  if (lang === "en") {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
      date.getDate()
    ).padStart(2, "0")}`;
  }
  return `${date.getDate()}. ${date.getMonth() + 1}. ${date.getFullYear()}`;
}

/**
 * Checks GitHub Releases for a newer version of KemVodnik.
 * - Stable builds check `/releases/latest` (stable releases only).
 * - Pre-release / beta builds check `/releases?per_page=10` so testers receive newer betas
 *   as well as the final stable release.
 * Only called on explicit user action so the app remains 100% offline-first.
 */
export async function checkForAppUpdate(
  lang: ContentLanguage = "sl",
  options?: { includePrereleases?: boolean }
): Promise<UpdateCheckResult> {
  const isEn = lang === "en";
  const currentVersion = getCurrentAppVersion();
  const includePrereleases =
    options?.includePrereleases !== undefined
      ? options.includePrereleases
      : isPrereleaseVersion(currentVersion);
  const endpoint = includePrereleases
    ? GITHUB_ALL_RELEASES_API
    : GITHUB_LATEST_RELEASE_API;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Accept: "application/vnd.github+json",
        "Cache-Control": "no-cache",
      },
    });

    clearTimeout(timeout);

    if (response.status === 404) {
      return {
        status: "error",
        currentVersion,
        message: isEn
          ? "No release has been published on GitHub Releases yet."
          : "Na GitHub Releases še ni objavljene izdaje.",
      };
    }

    if (response.status === 403) {
      return {
        status: "error",
        currentVersion,
        message: isEn
          ? "GitHub API temporarily rate-limited requests. Please try again in a few minutes."
          : "GitHub API je začasno omejil zahteve. Poskusite znova čez nekaj minut.",
      };
    }

    if (!response.ok) {
      return {
        status: "error",
        currentVersion,
        message: isEn
          ? `GitHub server error (HTTP ${response.status}).`
          : `Napaka strežnika GitHub (HTTP ${response.status}).`,
      };
    }

    let payload: GithubLatestReleaseResponse | null = null;
    if (includePrereleases) {
      const releases = (await response.json()) as GithubLatestReleaseResponse[];
      const published = (Array.isArray(releases) ? releases : []).filter(
        (r) => !r.draft && Boolean(r.tag_name)
      );
      payload =
        published.reduce<GithubLatestReleaseResponse | null>((best, curr) => {
          if (!best) return curr;
          return compareVersions(curr.tag_name ?? "", best.tag_name ?? "") > 0
            ? curr
            : best;
        }, null) ?? null;

      if (!payload) {
        return {
          status: "error",
          currentVersion,
          message: isEn
            ? "No release has been published on GitHub Releases yet."
            : "Na GitHub Releases še ni objavljene izdaje.",
        };
      }
    } else {
      payload = (await response.json()) as GithubLatestReleaseResponse;
    }

    const tagName = payload.tag_name ?? currentVersion;
    const latestVersion = normalizeVersion(tagName);
    const apkAsset = payload.assets?.find(
      (asset) =>
        typeof asset.name === "string" &&
        asset.name.toLowerCase().endsWith(".apk") &&
        typeof asset.browser_download_url === "string"
    );

    const release: ReleaseInfo = {
      tagName,
      version: latestVersion,
      releaseName:
        payload.name?.trim() ||
        (isEn ? `Version ${latestVersion}` : `Različica ${latestVersion}`),
      notes: payload.body?.trim() ?? "",
      publishedAt: payload.published_at ?? null,
      htmlUrl: payload.html_url ?? GITHUB_RELEASES_PAGE,
      apkUrl: apkAsset?.browser_download_url ?? null,
      apkName: apkAsset?.name ?? `kemvodnik-${latestVersion}.apk`,
      apkSizeBytes: apkAsset?.size ?? null,
    };

    if (compareVersions(latestVersion, currentVersion) > 0) {
      return { status: "update-available", currentVersion, release };
    }

    return { status: "up-to-date", currentVersion, release };
  } catch (err) {
    clearTimeout(timeout);
    const msg = err instanceof Error ? err.message : String(err);
    const isNetworkOrTimeout =
      (err instanceof Error && err.name === "AbortError") ||
      /network request failed|failed to fetch|offline|timed out|internet/i.test(msg);

    if (isNetworkOrTimeout) {
      return { status: "offline", currentVersion };
    }

    return {
      status: "error",
      currentVersion,
      message: isEn
        ? "Could not check for updates. Please try again later."
        : "Preverjanje posodobitev ni uspelo. Poskusite znova kasneje.",
    };
  }
}

function sanitizeFilename(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, "_");
  return cleaned.endsWith(".apk") ? cleaned : `${cleaned}.apk`;
}

/**
 * Downloads the APK into the app's cache directory with live progress reporting.
 * Returns the downloaded File reference (with `.contentUri` ready for Android installer).
 */
export async function downloadUpdateApk(
  release: ReleaseInfo,
  options?: {
    onProgress?: (progress: DownloadProgressInfo) => void;
    signal?: AbortSignal;
    lang?: ContentLanguage;
  }
): Promise<File> {
  const isEn = options?.lang === "en";
  if (!release.apkUrl) {
    throw new Error(
      isEn
        ? "This GitHub release does not contain an APK installer file."
        : "Ta izdaja na GitHubu ne vsebuje namestitvene datoteke APK."
    );
  }

  const fileName = sanitizeFilename(
    release.apkName ?? `kemvodnik-${release.version}.apk`
  );
  const targetFile = new File(Paths.cache, fileName);

  const expectedTotal = release.apkSizeBytes ?? -1;

  const downloaded = await File.downloadFileAsync(release.apkUrl, targetFile, {
    idempotent: true,
    signal: options?.signal,
    onProgress: ({ bytesWritten, totalBytes }) => {
      const effectiveTotal = totalBytes > 0 ? totalBytes : expectedTotal;
      const ratio =
        effectiveTotal > 0 ? Math.min(1, Math.max(0, bytesWritten / effectiveTotal)) : -1;
      options?.onProgress?.({
        bytesWritten,
        totalBytes: effectiveTotal,
        ratio,
      });
    },
  });

  return downloaded;
}

/**
 * Opens Android's native Package Installer for a downloaded APK File.
 * Requires `REQUEST_INSTALL_PACKAGES` in app.json (AndroidManifest.xml).
 */
export async function launchAndroidApkInstaller(
  apkFile: File,
  lang: ContentLanguage = "sl"
): Promise<void> {
  const isEn = lang === "en";
  if (Platform.OS !== "android") {
    throw new Error(
      isEn
        ? "Direct APK installation is only available on Android."
        : "Neposredna namestitev APK je na voljo le v sistemu Android."
    );
  }

  const contentUri = apkFile.contentUri;
  if (!contentUri) {
    throw new Error(
      isEn
        ? "Could not prepare URI for APK installation."
        : "Ni bilo mogoče pripraviti URI-ja za namestitev datoteke APK."
    );
  }

  await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
    data: contentUri,
    type: APK_MIME_TYPE,
    flags: FLAG_GRANT_READ_URI_PERMISSION,
  });
}

/**
 * Fallback helper that opens the APK link or GitHub Releases page in the device browser.
 */
export async function openReleaseInBrowser(release: ReleaseInfo): Promise<void> {
  const url = release.apkUrl ?? release.htmlUrl ?? GITHUB_RELEASES_PAGE;
  await Linking.openURL(url);
}
