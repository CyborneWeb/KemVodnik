import { useEffect, useState } from "react";

export const RELEASE_CONFIG = {
  repoOwner: "CyborneWeb",
  repoName: "KemVodnik",
  repoUrl: "https://github.com/CyborneWeb/KemVodnik",
  releasesPageUrl: "https://github.com/CyborneWeb/KemVodnik/releases",
  latestReleasePageUrl: "https://github.com/CyborneWeb/KemVodnik/releases/latest",
  fallbackVersion: "1.4.0",
  fallbackApkFilename: "kemvodnik-1.4.0.apk",
  /**
   * Direct GitHub Releases download fallback when the Releases API cannot be reached.
   * Uses GitHub's `/releases/latest/download/<asset>` redirect when an APK is uploaded
   * under the standard build-apk.sh filename, or falls back to the releases page.
   */
  fallbackDirectApkUrl:
    "https://github.com/CyborneWeb/KemVodnik/releases/download/v1.4.0/kemvodnik-1.4.0.apk",
  /**
   * Set to `true` and place your APK inside `website/public/downloads/`
   * if you want the Download button to serve the APK directly from GitHub Pages resources.
   */
  preferLocalResource: false,
  localApkPath: "./downloads/kemvodnik-1.4.0.apk",
} as const;

export interface ReleaseDownloadInfo {
  version: string;
  downloadUrl: string;
  releasePageUrl: string;
  assetName: string;
  sizeBytes: number | null;
  publishedAt: string | null;
  source: "local" | "github-api" | "fallback";
  isDirectFile: boolean;
  loading: boolean;
}

interface GithubReleaseAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

interface GithubReleasePayload {
  tag_name?: string;
  html_url?: string;
  published_at?: string;
  assets?: GithubReleaseAsset[];
}

export function formatBytes(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1).replace(".", ",")} MB`;
}

export function useLatestRelease(): ReleaseDownloadInfo {
  const [info, setInfo] = useState<ReleaseDownloadInfo>(() => {
    if (RELEASE_CONFIG.preferLocalResource) {
      return {
        version: RELEASE_CONFIG.fallbackVersion,
        downloadUrl: RELEASE_CONFIG.localApkPath,
        releasePageUrl: RELEASE_CONFIG.latestReleasePageUrl,
        assetName: RELEASE_CONFIG.fallbackApkFilename,
        sizeBytes: null,
        publishedAt: null,
        source: "local",
        isDirectFile: true,
        loading: false,
      };
    }

    return {
      version: RELEASE_CONFIG.fallbackVersion,
      downloadUrl: RELEASE_CONFIG.fallbackDirectApkUrl,
      releasePageUrl: RELEASE_CONFIG.latestReleasePageUrl,
      assetName: RELEASE_CONFIG.fallbackApkFilename,
      sizeBytes: null,
      publishedAt: null,
      source: "fallback",
      isDirectFile: true,
      loading: true,
    };
  });

  useEffect(() => {
    if (RELEASE_CONFIG.preferLocalResource) return;

    const controller = new AbortController();
    const apiUrl = `https://api.github.com/repos/${RELEASE_CONFIG.repoOwner}/${RELEASE_CONFIG.repoName}/releases/latest`;

    fetch(apiUrl, {
      signal: controller.signal,
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<GithubReleasePayload>;
      })
      .then((data) => {
        const version = (data.tag_name ?? RELEASE_CONFIG.fallbackVersion).replace(/^v/i, "");
        const apkAsset = data.assets?.find((a) => a.name.toLowerCase().endsWith(".apk"));

        if (apkAsset) {
          setInfo({
            version,
            downloadUrl: apkAsset.browser_download_url,
            releasePageUrl: data.html_url ?? RELEASE_CONFIG.latestReleasePageUrl,
            assetName: apkAsset.name,
            sizeBytes: apkAsset.size,
            publishedAt: data.published_at ?? null,
            source: "github-api",
            isDirectFile: true,
            loading: false,
          });
        } else {
          setInfo({
            version,
            downloadUrl: data.html_url ?? RELEASE_CONFIG.latestReleasePageUrl,
            releasePageUrl: data.html_url ?? RELEASE_CONFIG.latestReleasePageUrl,
            assetName: RELEASE_CONFIG.fallbackApkFilename,
            sizeBytes: null,
            publishedAt: data.published_at ?? null,
            source: "github-api",
            isDirectFile: false,
            loading: false,
          });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setInfo((prev) => ({
            ...prev,
            downloadUrl: RELEASE_CONFIG.latestReleasePageUrl,
            isDirectFile: false,
            loading: false,
          }));
        }
      });

    return () => controller.abort();
  }, []);

  return info;
}
