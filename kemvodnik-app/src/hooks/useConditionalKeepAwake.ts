import { useCallback, useEffect } from "react";
import { useFocusEffect } from "expo-router";
import * as KeepAwake from "expo-keep-awake";
import { acquireKeepAwakeTag } from "../utils/keepAwakeController";

/**
 * Keeps the device screen awake while `active` is true (e.g. an open fullscreen
 * modal) and releases the lock immediately when `active` becomes false or the
 * component unmounts.
 */
export function useConditionalKeepAwake(active: boolean, tag: string): void {
  useEffect(() => {
    if (!active) return;
    const handle = acquireKeepAwakeTag(KeepAwake, tag);
    return () => {
      void handle.release();
    };
  }, [active, tag]);
}

/**
 * Keeps the device screen awake only while the enclosing Expo Router screen is
 * focused AND `enabled` is true. Navigating away (back to home or another screen)
 * releases the wake lock automatically to preserve battery.
 */
export function useFocusedKeepAwake(enabled: boolean, tag: string): void {
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return undefined;
      const handle = acquireKeepAwakeTag(KeepAwake, tag);
      return () => {
        void handle.release();
      };
    }, [enabled, tag])
  );
}
