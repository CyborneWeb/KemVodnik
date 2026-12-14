/**
 * Safe, race-free wake-lock helper for Expo KeepAwake tags.
 *
 * Ensures that:
 * - Multiple screens/modals (e.g. substance detail + full-screen zone sketch)
 *   use independent tags so closing the modal does not drop the substance lock,
 *   while leaving the substance screen releases all locks cleanly to save battery.
 * - Releasing before `activateKeepAwakeAsync` resolves still triggers
 *   `deactivateKeepAwake` immediately after activation settles (no leaked lock).
 * - Platform errors (e.g. inactive Android Activity or unsupported web browser)
 *   never crash the UI or cause unhandled promise rejections.
 */

export const KEEP_AWAKE_SUBSTANCE_TAG = "kemvodnik-substance-detail";
export const KEEP_AWAKE_ZONE_MAP_TAG = "kemvodnik-zone-map";

export interface KeepAwakeAdapter {
  activateKeepAwakeAsync(tag?: string): Promise<void>;
  deactivateKeepAwake(tag?: string): Promise<void>;
}

export interface KeepAwakeHandle {
  /** Promise that settles once the initial activation attempt completes. */
  activated: Promise<boolean>;
  /** Idempotently releases the wake lock for this tag (safe to call anytime). */
  release: () => Promise<void>;
}

/**
 * Acquires a wake lock for `tag` and returns a cleanup handle that is safe
 * to invoke even if the activation promise is still in flight.
 */
export function acquireKeepAwakeTag(
  adapter: KeepAwakeAdapter,
  tag: string
): KeepAwakeHandle {
  let released = false;
  let deactivated = false;
  let activationSucceeded = false;

  const deactivateOnce = async (): Promise<void> => {
    if (deactivated) return;
    deactivated = true;
    try {
      await adapter.deactivateKeepAwake(tag);
    } catch {
      // Ignore platform errors (e.g., Activity already destroyed or web unsupported)
    }
  };

  let activationPromise: Promise<void>;
  try {
    activationPromise = Promise.resolve(adapter.activateKeepAwakeAsync(tag));
  } catch {
    activationPromise = Promise.reject(new Error("KeepAwake activation threw"));
  }

  const activated = activationPromise
    .then(async () => {
      activationSucceeded = true;
      if (released) {
        await deactivateOnce();
        return false;
      }
      return true;
    })
    .catch(() => false);

  const release = async (): Promise<void> => {
    if (released) return;
    released = true;
    await activated;
    if (activationSucceeded) {
      await deactivateOnce();
    }
  };

  return { activated, release };
}
