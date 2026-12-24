import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "expo-router";
import { searchSubstances } from "../db/queries";
import { useAppPreferences } from "../preferences/AppPreferencesContext";
import { getCurrentAppVersion } from "../services/appUpdater";
import {
  determinePendingTourPrompt,
  FULL_WALKTHROUGH_STEPS,
  getLatestWhatsNewTour,
  type PendingTourPrompt,
  type SubstanceTourTab,
  type ToolsTourTab,
  type VersionFeatureTour,
  type WalkthroughActionId,
  type WalkthroughDemoCommandType,
  type WalkthroughStep,
} from "./walkthroughLogic";

export type ActiveTourKind = "none" | "full" | "whats-new";

export interface DemoCommandEvent {
  id: number;
  command: WalkthroughDemoCommandType;
}

interface WalkthroughContextValue {
  /** Whether a tour is currently running */
  isActive: boolean;
  activeTourKind: ActiveTourKind;
  activeTourTitleSl: string;
  activeTourTitleEn: string;
  steps: readonly WalkthroughStep[];
  stepIndex: number;
  currentStep: WalkthroughStep | null;
  /** Whether the interactive task for the current step was completed */
  currentStepCompleted: boolean;
  /** Pending first-run or major-update opt-in prompt (if any) */
  pendingPrompt: PendingTourPrompt;
  /** Latest What's New tour available for the installed app version */
  latestWhatsNewTour: VersionFeatureTour | null;
  /** Requested sub-tab on SubstanceDetailScreen while a tour step is active */
  requestedSubstanceTab: { id: number; tab: SubstanceTourTab } | null;
  /** Requested sub-tab on ToolsScreen while a tour step is active */
  requestedToolsTab: { id: number; tab: ToolsTourTab } | null;
  /** Latest one-tap auto-demo command triggered by the user from the coach card */
  demoCommand: DemoCommandEvent | null;
  /** True while ZoneMapCard's native <Modal> is open (hosts WalkthroughCoachCard inside the modal) */
  zoneMapModalOpen: boolean;
  setZoneMapModalOpen: (open: boolean) => void;
  /** Start the full interactive walkthrough from any screen (Settings, About, prompt) */
  startFullTour: () => void;
  /** Start the focused What's New tour for the latest (or specified) major version */
  startWhatsNewTour: (tour?: VersionFeatureTour | null) => void;
  /** Move to the next step (or complete tour on the final step) */
  nextStep: () => void;
  /** Move back one step */
  prevStep: () => void;
  /** Opt-out / cancel the walkthrough immediately at any step */
  skipTour: () => void;
  /** Dismiss the initial or What's New invite prompt without starting */
  dismissPendingPrompt: () => void;
  /** Called by screens when the user performs an interactive walkthrough action */
  notifyAction: (action: WalkthroughActionId) => void;
  /** Triggers the current step's optional one-tap auto-demo command */
  triggerStepDemo: () => void;
}

const WalkthroughContext = createContext<WalkthroughContextValue>({
  isActive: false,
  activeTourKind: "none",
  activeTourTitleSl: "",
  activeTourTitleEn: "",
  steps: [],
  stepIndex: 0,
  currentStep: null,
  currentStepCompleted: false,
  pendingPrompt: { kind: "none" },
  latestWhatsNewTour: null,
  requestedSubstanceTab: null,
  requestedToolsTab: null,
  demoCommand: null,
  zoneMapModalOpen: false,
  setZoneMapModalOpen: () => {},
  startFullTour: () => {},
  startWhatsNewTour: () => {},
  nextStep: () => {},
  prevStep: () => {},
  skipTour: () => {},
  dismissPendingPrompt: () => {},
  notifyAction: () => {},
  triggerStepDemo: () => {},
});

export function WalkthroughProvider({
  children,
  dbReady,
}: {
  children: React.ReactNode;
  dbReady: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const {
    onboardingCompleted,
    walkthroughCompleted,
    lastSeenTourVersion,
    hydrated,
    markWalkthroughSeen,
  } = useAppPreferences();

  const currentVersion = getCurrentAppVersion();
  const latestWhatsNewTour = useMemo(
    () => getLatestWhatsNewTour(currentVersion),
    [currentVersion]
  );

  const [activeTourKind, setActiveTourKind] = useState<ActiveTourKind>("none");
  const [activeTourTitleSl, setActiveTourTitleSl] = useState("");
  const [activeTourTitleEn, setActiveTourTitleEn] = useState("");
  const [steps, setSteps] = useState<readonly WalkthroughStep[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [completedStepIds, setCompletedStepIds] = useState<Record<string, boolean>>({});
  const [promptDismissedInSession, setPromptDismissedInSession] = useState(false);

  const [requestedSubstanceTab, setRequestedSubstanceTab] = useState<{
    id: number;
    tab: SubstanceTourTab;
  } | null>(null);
  const [requestedToolsTab, setRequestedToolsTab] = useState<{
    id: number;
    tab: ToolsTourTab;
  } | null>(null);
  const [demoCommand, setDemoCommand] = useState<DemoCommandEvent | null>(null);
  const [zoneMapModalOpen, setZoneMapModalOpen] = useState(false);

  const cmdSeqRef = useRef(0);
  const demoSubstanceIdRef = useRef<string | null>(null);
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const zoneMapModalOpenRef = useRef(zoneMapModalOpen);
  zoneMapModalOpenRef.current = zoneMapModalOpen;
  const deferredNavTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isActive = activeTourKind !== "none" && steps.length > 0;
  const currentStep = isActive ? steps[stepIndex] ?? null : null;

  const resolveDemoSubstanceId = useCallback(async (): Promise<string> => {
    if (demoSubstanceIdRef.current) return demoSubstanceIdRef.current;
    try {
      const dieselRows = await searchSubstances({ unQuery: "1202", limit: 1 });
      if (dieselRows.length > 0) {
        demoSubstanceIdRef.current = String(dieselRows[0].id);
        return demoSubstanceIdRef.current;
      }
      const fallbackRows = await searchSubstances({ unQuery: "1203", limit: 1 });
      if (fallbackRows.length > 0) {
        demoSubstanceIdRef.current = String(fallbackRows[0].id);
        return demoSubstanceIdRef.current;
      }
    } catch {
      // Fall back to ID 1 if query fails
    }
    return "1";
  }, []);

  const navigateForStep = useCallback(
    async (step: WalkthroughStep) => {
      const curPath = pathnameRef.current;

      if (step.route === "home") {
        if (curPath !== "/" && curPath !== "/index") {
          router.navigate("/(tabs)");
        }
        return;
      }

      if (step.route === "substance") {
        if (!curPath.startsWith("/substance/")) {
          const demoId = await resolveDemoSubstanceId();
          router.navigate({
            pathname: "/substance/[id]",
            params: { id: demoId },
          });
        }
        if (step.substanceTab) {
          const seq = ++cmdSeqRef.current;
          setRequestedSubstanceTab({ id: seq, tab: step.substanceTab });
        }
        return;
      }

      if (step.route === "tools") {
        if (curPath !== "/tools") {
          router.navigate("/(tabs)/tools");
        }
        if (step.toolsTab) {
          const seq = ++cmdSeqRef.current;
          setRequestedToolsTab({ id: seq, tab: step.toolsTab });
        }
        return;
      }

      if (step.route === "settings") {
        if (curPath !== "/settings") {
          router.navigate("/settings");
        }
        return;
      }

      if (step.route === "about") {
        if (curPath !== "/about") {
          router.navigate("/about");
        }
      }
    },
    [router, resolveDemoSubstanceId]
  );

  // Navigate automatically whenever the active step changes.
  // IMPORTANT (Android RN Fabric): If ZoneMapCard's native <Modal> is open and the
  // next step leaves the Zone Map, wait for the Modal to finish dismissing before
  // switching tabs (which unmounts ZoneMapCard) or pushing a new route, preventing
  // native ReactModalHostView unmount/dismiss crashes.
  useEffect(() => {
    if (deferredNavTimerRef.current) {
      clearTimeout(deferredNavTimerRef.current);
      deferredNavTimerRef.current = null;
    }
    if (!isActive || !currentStep) return;

    if (!currentStep.openZoneMap && zoneMapModalOpenRef.current) {
      deferredNavTimerRef.current = setTimeout(() => {
        deferredNavTimerRef.current = null;
        navigateForStep(currentStep).catch(() => {});
      }, 280);
      return () => {
        if (deferredNavTimerRef.current) {
          clearTimeout(deferredNavTimerRef.current);
          deferredNavTimerRef.current = null;
        }
      };
    }

    navigateForStep(currentStep).catch(() => {});
  }, [isActive, currentStep, navigateForStep]);

  useEffect(() => {
    return () => {
      if (deferredNavTimerRef.current) {
        clearTimeout(deferredNavTimerRef.current);
      }
    };
  }, []);

  const pendingPrompt = useMemo<PendingTourPrompt>(() => {
    if (!dbReady || !hydrated || isActive || promptDismissedInSession) {
      return { kind: "none" };
    }
    return determinePendingTourPrompt({
      currentVersion,
      onboardingCompleted,
      walkthroughCompleted,
      lastSeenTourVersion,
    });
  }, [
    dbReady,
    hydrated,
    isActive,
    promptDismissedInSession,
    currentVersion,
    onboardingCompleted,
    walkthroughCompleted,
    lastSeenTourVersion,
  ]);

  const startFullTour = useCallback(() => {
    setPromptDismissedInSession(true);
    setCompletedStepIds({});
    setSteps(FULL_WALKTHROUGH_STEPS);
    setStepIndex(0);
    setActiveTourTitleSl("Interaktivni vodnik KemVodnik");
    setActiveTourTitleEn("KemVodnik Interactive Walkthrough");
    setActiveTourKind("full");
  }, []);

  const startWhatsNewTour = useCallback(
    (tour?: VersionFeatureTour | null) => {
      const target = tour ?? latestWhatsNewTour;
      if (!target || target.steps.length === 0) return;
      setPromptDismissedInSession(true);
      setCompletedStepIds({});
      setSteps(target.steps);
      setStepIndex(0);
      setActiveTourTitleSl(target.titleSl);
      setActiveTourTitleEn(target.titleEn);
      setActiveTourKind("whats-new");
    },
    [latestWhatsNewTour]
  );

  const finishOrSkipTour = useCallback(() => {
    setActiveTourKind("none");
    setSteps([]);
    setStepIndex(0);
    setCompletedStepIds({});
    setPromptDismissedInSession(true);
    markWalkthroughSeen(currentVersion);
  }, [markWalkthroughSeen, currentVersion]);

  const nextStep = useCallback(() => {
    if (!isActive) return;
    if (stepIndex + 1 >= steps.length) {
      const wasInZoneMapModal = zoneMapModalOpenRef.current;
      finishOrSkipTour();
      if (wasInZoneMapModal) {
        deferredNavTimerRef.current = setTimeout(() => {
          deferredNavTimerRef.current = null;
          router.navigate("/(tabs)");
        }, 280);
      } else {
        router.navigate("/(tabs)");
      }
      return;
    }
    setStepIndex((idx) => idx + 1);
  }, [isActive, stepIndex, steps.length, finishOrSkipTour, router]);

  const prevStep = useCallback(() => {
    if (!isActive || stepIndex <= 0) return;
    setStepIndex((idx) => Math.max(0, idx - 1));
  }, [isActive, stepIndex]);

  const dismissPendingPrompt = useCallback(() => {
    setPromptDismissedInSession(true);
    markWalkthroughSeen(currentVersion);
  }, [markWalkthroughSeen, currentVersion]);

  const notifyAction = useCallback(
    (action: WalkthroughActionId) => {
      if (!isActive || !currentStep) return;
      if (currentStep.expectedAction === action) {
        setCompletedStepIds((prev) =>
          prev[currentStep.id] ? prev : { ...prev, [currentStep.id]: true }
        );
        // If user actually opened a substance during step `home-search-open`, advance straight to Crisis Summary
        if (
          action === "home-substance-opened" &&
          currentStep.id === "home-search-open"
        ) {
          setStepIndex((idx) => (idx + 1 < steps.length ? idx + 1 : idx));
        }
      }
    },
    [isActive, currentStep, steps.length]
  );

  const triggerStepDemo = useCallback(() => {
    if (!isActive || !currentStep?.demoCommand) return;
    const seq = ++cmdSeqRef.current;
    setDemoCommand({ id: seq, command: currentStep.demoCommand });
    if (currentStep.expectedAction) {
      setCompletedStepIds((prev) => ({ ...prev, [currentStep.id]: true }));
    }
  }, [isActive, currentStep]);

  const currentStepCompleted = currentStep
    ? Boolean(completedStepIds[currentStep.id])
    : false;

  const value = useMemo<WalkthroughContextValue>(
    () => ({
      isActive,
      activeTourKind,
      activeTourTitleSl,
      activeTourTitleEn,
      steps,
      stepIndex,
      currentStep,
      currentStepCompleted,
      pendingPrompt,
      latestWhatsNewTour,
      requestedSubstanceTab,
      requestedToolsTab,
      demoCommand,
      zoneMapModalOpen,
      setZoneMapModalOpen,
      startFullTour,
      startWhatsNewTour,
      nextStep,
      prevStep,
      skipTour: finishOrSkipTour,
      dismissPendingPrompt,
      notifyAction,
      triggerStepDemo,
    }),
    [
      isActive,
      activeTourKind,
      activeTourTitleSl,
      activeTourTitleEn,
      steps,
      stepIndex,
      currentStep,
      currentStepCompleted,
      pendingPrompt,
      latestWhatsNewTour,
      requestedSubstanceTab,
      requestedToolsTab,
      demoCommand,
      zoneMapModalOpen,
      startFullTour,
      startWhatsNewTour,
      nextStep,
      prevStep,
      finishOrSkipTour,
      dismissPendingPrompt,
      notifyAction,
      triggerStepDemo,
    ]
  );

  return (
    <WalkthroughContext.Provider value={value}>
      {children}
    </WalkthroughContext.Provider>
  );
}

export function useWalkthrough(): WalkthroughContextValue {
  return useContext(WalkthroughContext);
}
