import type { ContentLanguage } from "../types/models";
import type { FormattedSituationReport } from "./situationReport";

export type ShareActionOutcome =
  | { status: "shared"; includesImage: boolean }
  | { status: "shared-image-copied-text" }
  | { status: "dismissed" }
  | { status: "copied-fallback"; reason: string }
  | { status: "error"; message: string };

export type CopyActionOutcome =
  | { status: "copied" }
  | { status: "error"; message: string };

export interface SystemShareResult {
  action: "sharedAction" | "dismissedAction" | string;
}

export interface SituationShareAdapters {
  platformOs: string;
  /** Native Android combined image + text share (ACTION_SEND with EXTRA_STREAM + EXTRA_TEXT) */
  shareNativeImageAndText?: (params: {
    message: string;
    title: string;
    imageUri: string;
    dialogTitle: string;
  }) => Promise<"shared" | "dismissed">;
  /** React Native Share.share (supports text on Android/iOS and image + text on iOS) */
  shareSystem?: (
    content: { message: string; title?: string; url?: string },
    options?: { dialogTitle?: string; subject?: string }
  ) => Promise<SystemShareResult>;
  /** expo-sharing file share fallback for Android when custom native combiner is absent (e.g. Expo Go) */
  shareImageFile?: (
    imageUri: string,
    options?: { mimeType?: string; dialogTitle?: string }
  ) => Promise<void>;
  /** Checks whether file sharing is available */
  isFileSharingAvailable?: () => Promise<boolean>;
  /** Copies text report to system clipboard (offline SMS fallback) */
  copyToClipboard?: (text: string) => Promise<void>;
}

/**
 * Copies the formatted incident report to the device clipboard as an offline SMS template.
 */
export async function copySituationReport(
  report: FormattedSituationReport,
  adapters: Pick<SituationShareAdapters, "copyToClipboard">,
  language: ContentLanguage = "sl"
): Promise<CopyActionOutcome> {
  const isEn = language === "en";
  if (!adapters.copyToClipboard) {
    return {
      status: "error",
      message: isEn
        ? "Clipboard is not available on this device."
        : "Odložišče ni na voljo na tej napravi.",
    };
  }

  try {
    await adapters.copyToClipboard(report.message);
    return { status: "copied" };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      status: "error",
      message: isEn
        ? `Could not copy message: ${detail}`
        : `Sporočila ni bilo mogoče kopirati: ${detail}`,
    };
  }
}

/**
 * Shares the structured incident report (and captured zone sketch image when available)
 * via the OS share sheet, without network calls or automatic sending.
 *
 * Behavior:
 * - On Android with native combiner + imageUri: shares PNG zone sketch AND text report together.
 * - On iOS with imageUri: shares PNG zone sketch AND text report together via Share.share.
 * - On Android without native combiner (e.g. Expo Go) + imageUri: copies text report to clipboard
 *   and shares the PNG zone sketch via expo-sharing so the recipient gets the map image and the
 *   user can paste the full text caption immediately.
 * - When imageUri is null/unavailable: shares the structured text report via Share.share.
 * - On user dismissal (`dismissedAction`): returns `{ status: "dismissed" }` (no success banner).
 * - If sharing fails or is unavailable: automatically falls back to copying the message to clipboard.
 */
export async function shareSituationReport(
  params: {
    report: FormattedSituationReport;
    imageUri?: string | null;
    language?: ContentLanguage;
  },
  adapters: SituationShareAdapters
): Promise<ShareActionOutcome> {
  const lang: ContentLanguage = params.language === "en" ? "en" : "sl";
  const isEn = lang === "en";
  const dialogTitle = isEn
    ? "Share spill report & zone sketch"
    : "Deli poročilo in skico con";
  const imageUri = params.imageUri?.trim() || null;

  const fallbackToClipboard = async (reason: string): Promise<ShareActionOutcome> => {
    if (adapters.copyToClipboard) {
      try {
        await adapters.copyToClipboard(params.report.message);
        return { status: "copied-fallback", reason };
      } catch {
        // Fall through to error outcome
      }
    }
    return {
      status: "error",
      message: isEn
        ? `Sharing failed (${reason}).`
        : `Deljenje ni uspelo (${reason}).`,
    };
  };

  try {
    // 1. Android native combined image + text share (ACTION_SEND with EXTRA_STREAM + EXTRA_TEXT)
    if (
      adapters.platformOs === "android" &&
      imageUri &&
      adapters.shareNativeImageAndText
    ) {
      const res = await adapters.shareNativeImageAndText({
        message: params.report.message,
        title: params.report.title,
        imageUri,
        dialogTitle,
      });
      if (res === "dismissed") {
        return { status: "dismissed" };
      }
      return { status: "shared", includesImage: true };
    }

    // 2. iOS native Share.share supports BOTH message + local image file url in one sheet
    if (adapters.platformOs === "ios" && adapters.shareSystem) {
      const content = imageUri
        ? {
            message: params.report.message,
            title: params.report.title,
            url: imageUri,
          }
        : {
            message: params.report.message,
            title: params.report.title,
          };
      const res = await adapters.shareSystem(content, {
        subject: params.report.title,
      });
      if (res?.action === "dismissedAction") {
        return { status: "dismissed" };
      }
      return { status: "shared", includesImage: Boolean(imageUri) };
    }

    // 3. Android Expo Go fallback when image was captured: copy text to clipboard & share PNG file
    if (
      adapters.platformOs === "android" &&
      imageUri &&
      adapters.shareImageFile
    ) {
      const fileShareOk = adapters.isFileSharingAvailable
        ? await adapters.isFileSharingAvailable()
        : true;
      if (fileShareOk) {
        if (adapters.copyToClipboard) {
          await adapters.copyToClipboard(params.report.message).catch(() => {});
        }
        await adapters.shareImageFile(imageUri, {
          mimeType: "image/png",
          dialogTitle,
        });
        return { status: "shared-image-copied-text" };
      }
    }

    // 4. Standard system text share (Android without image, Web, or other platforms)
    if (adapters.shareSystem) {
      const res = await adapters.shareSystem(
        {
          message: params.report.message,
          title: params.report.title,
        },
        {
          dialogTitle,
          subject: params.report.title,
        }
      );
      if (res?.action === "dismissedAction") {
        return { status: "dismissed" };
      }
      return { status: "shared", includesImage: false };
    }

    return fallbackToClipboard(
      isEn ? "system sharing unavailable" : "sistemsko deljenje ni na voljo"
    );
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    return fallbackToClipboard(reason);
  }
}
