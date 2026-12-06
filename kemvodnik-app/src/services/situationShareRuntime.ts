import type { ComponentRef, RefObject } from "react";
import { NativeModules, Platform, Share, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Sharing from "expo-sharing";
import { captureRef } from "react-native-view-shot";
import type { SituationShareAdapters } from "../utils/situationShare";

interface NativeKemVodnikShareModule {
  shareReportWithImage?: (
    message: string,
    subject: string,
    imageUri: string,
    dialogTitle: string
  ) => Promise<"shared" | "dismissed">;
}

/**
 * Captures the rendered satellite map + SVG safety zones container as a local PNG file
 * (100% offline, stored in temporary cache). Returns `null` if capture is unsupported or fails.
 */
export async function captureZoneMapSnapshot(
  viewRef: RefObject<ComponentRef<typeof View> | null>
): Promise<string | null> {
  if (Platform.OS === "web" || !viewRef.current) {
    return null;
  }

  try {
    const uri = await captureRef(viewRef as Parameters<typeof captureRef>[0], {
      format: "png",
      quality: 0.92,
      result: "tmpfile",
    });
    return typeof uri === "string" && uri.trim().length > 0 ? uri : null;
  } catch {
    return null;
  }
}

/**
 * Creates the live platform adapters for sharing & clipboard fallback on Android, iOS, and Web.
 */
export function createRuntimeShareAdapters(): SituationShareAdapters {
  const nativeShare = NativeModules.KemVodnikShare as
    | NativeKemVodnikShareModule
    | undefined;

  return {
    platformOs: Platform.OS,
    shareNativeImageAndText:
      Platform.OS === "android" && nativeShare?.shareReportWithImage
        ? async ({ message, title, imageUri, dialogTitle }) =>
            nativeShare.shareReportWithImage!(message, title, imageUri, dialogTitle)
        : undefined,
    shareSystem:
      Platform.OS !== "web"
        ? async (content, options) => Share.share(content, options)
        : undefined,
    shareImageFile:
      Platform.OS !== "web"
        ? async (imageUri, options) =>
            Sharing.shareAsync(imageUri, {
              mimeType: options?.mimeType ?? "image/png",
              dialogTitle: options?.dialogTitle,
            })
        : undefined,
    isFileSharingAvailable:
      Platform.OS !== "web"
        ? () => Sharing.isAvailableAsync()
        : async () => false,
    copyToClipboard: async (text: string) => {
      await Clipboard.setStringAsync(text);
    },
  };
}
