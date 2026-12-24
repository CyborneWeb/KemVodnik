import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  LayoutChangeEvent,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as SvgText } from "react-native-svg";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Crosshair,
  Droplet,
  Eye,
  EyeOff,
  Flag,
  Flame,
  LocateFixed,
  Lock,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Minus,
  Navigation,
  Plus,
  Share2,
  Shield,
  SlidersHorizontal,
  Trash2,
  Unlock,
  Wifi,
  Wind,
  X,
} from "lucide-react-native";
import { useConditionalKeepAwake } from "../hooks/useConditionalKeepAwake";
import { useAppPreferences } from "../preferences/AppPreferencesContext";
import { requestOptionalLocationPermission } from "../preferences/preferencesStorage";
import {
  captureZoneMapSnapshot,
  createRuntimeShareAdapters,
} from "../services/situationShareRuntime";
import {
  fetchCurrentWind,
  type WeatherWindReading,
} from "../services/windWeatherService";
import { useTheme } from "../theme/ThemeContext";
import {
  ContentLanguage,
  ErgGreenDistance,
  ErgGuide,
  pickLocalized,
} from "../types/models";
import { KEEP_AWAKE_ZONE_MAP_TAG } from "../utils/keepAwakeController";
import { buildSituationReport } from "../utils/situationReport";
import {
  copySituationReport,
  shareSituationReport,
} from "../utils/situationShare";
import {
  TACTICAL_MARKER_META,
  TACTICAL_MARKER_ORDER,
  computeUpwindApproachGeometry,
  formatTacticalPinBadge,
  removeLastTacticalMarker,
  removeTacticalMarker,
  resolveMapTapAction,
  upsertTacticalMarker,
  type TacticalMarker,
  type TacticalMarkerKind,
} from "../utils/tacticalMap";
import {
  buildCustomWindOption,
  buildUserHeadingConePath,
  buildUserLocationArrowPoints,
  buildWindArrowheadPoints,
  commitMapGestureTransform,
  degToCardinal,
  degToWindOptionId,
  formatWindSpeed,
  resolveHeadingDegrees,
  screenDeltaToWorldDelta,
  smoothHeadingDeg,
  type ResolvedCompassHeading,
  type WindSource,
} from "../utils/windDirection";
import { WindDirectionBadge } from "./WindDirectionBadge";
import { WalkthroughCoachCard } from "./WalkthroughOverlay";
import { WalkthroughSpotlight } from "./WalkthroughSpotlight";
import { useWalkthrough } from "../walkthrough/WalkthroughContext";
import {
  ComputedZones,
  computeSafetyZones,
  DEFAULT_SLOVENIA_CENTER,
  distanceAndBearing,
  formatDistanceMetric,
  GeoPoint,
  IncidentScenario,
  latLonToWorldPx,
  metersPerPixel,
  offsetGeoPoint,
  pickInitialZoom,
  pickScaleBar,
  TihSelection,
  WIND_OPTIONS,
  worldPxToLatLon,
} from "../utils/zoneCalculator";

interface ZoneMapCardProps {
  substanceLabel: string;
  unNumber?: string | null;
  substanceName?: string | null;
  kemlerHin?: string | null;
  ergGuideId?: number | null;
  guide: ErgGuide | null;
  greenDistances: ErgGreenDistance[];
  tihSelection: TihSelection;
}

type ShareFeedbackState = {
  tone: "success" | "info" | "warning" | "error";
  text: string;
} | null;

type GpsStatus = "idle" | "locating" | "ready" | "denied" | "unavailable";

interface UserGpsFix extends GeoPoint {
  accuracyM: number | null;
}

const TILE_SIZE = 256;
const MIN_ZOOM = 10;
const MAX_ZOOM = 18.5;
const NUDGE_STEPS = [25, 50, 100, 250] as const;

/**
 * Esri World Imagery satellite tile URL ({z}/{y}/{x} order, no API key required).
 */
function buildSatelliteTileUrl(z: number, x: number, y: number): string {
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
}

/**
 * Generates an SVG wedge path for a downwind evacuation plume cone (±30° around downwindDeg).
 */
function buildWindConePath(
  cx: number,
  cy: number,
  radiusPx: number,
  downwindDeg: number,
  halfAngleDeg = 30
): string {
  const startRad = ((downwindDeg - halfAngleDeg - 90) * Math.PI) / 180;
  const endRad = ((downwindDeg + halfAngleDeg - 90) * Math.PI) / 180;
  const x1 = cx + radiusPx * Math.cos(startRad);
  const y1 = cy + radiusPx * Math.sin(startRad);
  const x2 = cx + radiusPx * Math.cos(endRad);
  const y2 = cy + radiusPx * Math.sin(endRad);
  return `M ${cx} ${cy} L ${x1} ${y1} A ${radiusPx} ${radiusPx} 0 0 1 ${x2} ${y2} Z`;
}

interface SatelliteZoneCanvasProps {
  zones: ComputedZones;
  spillCenter: GeoPoint;
  viewCenter: GeoPoint;
  userGps: UserGpsFix | null;
  zoom: number;
  isDark: boolean;
  language: ContentLanguage;
  downwindDeg: number | null;
  windSource: WindSource;
  windSpeedMs: number | null;
  compassActive: boolean;
  windCardinal: string;
  userHeadingDeg: number | null;
  mapRotationDeg: number;
  rotateMapWithCompass: boolean;
  onToggleRotateMap: () => void;
  sketchLocked: boolean;
  onToggleSketchLock: () => void;
  highlightSketchLock?: boolean;
  tacticalMarkers: TacticalMarker[];
  activePinPlacement: TacticalMarkerKind | null;
  onChangeView: (nextViewCenter: GeoPoint, nextZoom?: number) => void;
  onTapMap: (tappedPoint: GeoPoint) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onSnapToMyGps: () => void;
  onCenterOnSpill: () => void;
  gpsLoading: boolean;
  snapshotRef: React.RefObject<React.ComponentRef<typeof View> | null>;
  onCanvasSizeChange?: (size: { width: number; height: number }) => void;
  snapshotBanner: {
    title: string;
    coordsLine: string | null;
    zonesLine: string;
  } | null;
}

const SatelliteZoneCanvas = React.memo(function SatelliteZoneCanvas({
  zones,
  spillCenter,
  viewCenter,
  userGps,
  zoom,
  isDark,
  language,
  downwindDeg,
  windSource,
  windSpeedMs,
  compassActive,
  windCardinal,
  userHeadingDeg,
  mapRotationDeg,
  rotateMapWithCompass,
  onToggleRotateMap,
  sketchLocked,
  onToggleSketchLock,
  highlightSketchLock = false,
  tacticalMarkers,
  activePinPlacement,
  onChangeView,
  onTapMap,
  onZoomIn,
  onZoomOut,
  onSnapToMyGps,
  onCenterOnSpill,
  gpsLoading,
  snapshotRef,
  onCanvasSizeChange,
  snapshotBanner,
}: SatelliteZoneCanvasProps) {
  const { palette } = useTheme();
  const isEn = language === "en";
  const [size, setSize] = useState({ width: 340, height: 380 });
  const [tileErrors, setTileErrors] = useState(0);
  const [tilesLoaded, setTilesLoaded] = useState(0);
  const [hasEverLoadedTile, setHasEverLoadedTile] = useState(false);
  const [mapButtonsCollapsed, setMapButtonsCollapsed] = useState(false);

  // Ensure right-side map controls stay visible when the walkthrough spotlights the Lock button
  useEffect(() => {
    if (highlightSketchLock) {
      setMapButtonsCollapsed(false);
    }
  }, [highlightSketchLock]);

  const canvasWrapRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const canvasCenterPageRef = useRef<{ x: number; y: number }>({ x: 170, y: 240 });

  // 60 FPS GPU-accelerated live gesture transform (zero React re-renders while panning/pinching!)
  const gestureTx = useRef(new Animated.Value(0)).current;
  const gestureTy = useRef(new Animated.Value(0)).current;
  const gestureScale = useRef(new Animated.Value(1)).current;

  const tileZoom = Math.min(18, Math.max(10, Math.round(zoom)));
  const scaleFactor = Math.pow(2, zoom - tileZoom);
  const effectiveTileSize = TILE_SIZE * scaleFactor;

  useEffect(() => {
    setTileErrors(0);
    setTilesLoaded(0);
  }, [tileZoom]);

  // Reset GPU gesture transform synchronously right as committed viewCenter/zoom paints (zero flicker!)
  useLayoutEffect(() => {
    gestureTx.setValue(0);
    gestureTy.setValue(0);
    gestureScale.setValue(1);
    interactionRef.current.curTx = 0;
    interactionRef.current.curTy = 0;
    interactionRef.current.curScale = 1;
  }, [viewCenter.lat, viewCenter.lon, zoom, gestureTx, gestureTy, gestureScale]);

  const measureCanvasCenter = useCallback(() => {
    canvasWrapRef.current?.measureInWindow((x, y, w, h) => {
      if (w > 0 && h > 0) {
        canvasCenterPageRef.current = { x: x + w / 2, y: y + h / 2 };
      }
    });
  }, []);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    const h = Math.round(e.nativeEvent.layout.height);
    if (w > 0 && h > 0 && (w !== size.width || h !== size.height)) {
      const next = { width: w, height: h };
      setSize(next);
      onCanvasSizeChange?.(next);
    }
    measureCanvasCenter();
  };

  // Latest state ref for smooth zero-stale-closure PanResponder gestures
  const gestureStateRef = useRef({
    viewCenter,
    zoom,
    width: size.width,
    height: size.height,
    mapRotationDeg,
    onChangeView,
    onTapMap,
  });
  gestureStateRef.current = {
    viewCenter,
    zoom,
    width: size.width,
    height: size.height,
    mapRotationDeg,
    onChangeView,
    onTapMap,
  };

  const interactionRef = useRef<{
    mode: "none" | "pan" | "pinch";
    moved: boolean;
    startViewWorldX: number;
    startViewWorldY: number;
    startZoom: number;
    baseTx: number;
    baseTy: number;
    baseScale: number;
    curTx: number;
    curTy: number;
    curScale: number;
    startTouchX: number;
    startTouchY: number;
    startPinchDist: number;
    startPinchMidX: number;
    startPinchMidY: number;
    tapLocationX: number;
    tapLocationY: number;
  }>({
    mode: "none",
    moved: false,
    startViewWorldX: 0,
    startViewWorldY: 0,
    startZoom: zoom,
    baseTx: 0,
    baseTy: 0,
    baseScale: 1,
    curTx: 0,
    curTy: 0,
    curScale: 1,
    startTouchX: 0,
    startTouchY: 0,
    startPinchDist: 1,
    startPinchMidX: 0,
    startPinchMidY: 0,
    tapLocationX: 0,
    tapLocationY: 0,
  });

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          const st = gestureStateRef.current;
          const touches = evt.nativeEvent.touches;
          const world = latLonToWorldPx(st.viewCenter.lat, st.viewCenter.lon, st.zoom);
          const prev = interactionRef.current;

          if (touches.length >= 2) {
            const dx = touches[1].pageX - touches[0].pageX;
            const dy = touches[1].pageY - touches[0].pageY;
            interactionRef.current = {
              mode: "pinch",
              moved: true,
              startViewWorldX: world.x,
              startViewWorldY: world.y,
              startZoom: st.zoom,
              baseTx: prev.curTx,
              baseTy: prev.curTy,
              baseScale: prev.curScale,
              curTx: prev.curTx,
              curTy: prev.curTy,
              curScale: prev.curScale,
              startTouchX: 0,
              startTouchY: 0,
              startPinchDist: Math.max(10, Math.hypot(dx, dy)),
              startPinchMidX: (touches[0].pageX + touches[1].pageX) / 2,
              startPinchMidY: (touches[0].pageY + touches[1].pageY) / 2,
              tapLocationX: evt.nativeEvent.locationX,
              tapLocationY: evt.nativeEvent.locationY,
            };
          } else {
            const t = touches[0];
            interactionRef.current = {
              mode: "pan",
              moved: false,
              startViewWorldX: world.x,
              startViewWorldY: world.y,
              startZoom: st.zoom,
              baseTx: prev.curTx,
              baseTy: prev.curTy,
              baseScale: prev.curScale,
              curTx: prev.curTx,
              curTy: prev.curTy,
              curScale: prev.curScale,
              startTouchX: t ? t.pageX : evt.nativeEvent.pageX,
              startTouchY: t ? t.pageY : evt.nativeEvent.pageY,
              startPinchDist: 1,
              startPinchMidX: 0,
              startPinchMidY: 0,
              tapLocationX: evt.nativeEvent.locationX,
              tapLocationY: evt.nativeEvent.locationY,
            };
          }
        },
        onPanResponderMove: (evt) => {
          const st = gestureStateRef.current;
          const touches = evt.nativeEvent.touches;
          const cur = interactionRef.current;

          if (touches.length >= 2) {
            const dx = touches[1].pageX - touches[0].pageX;
            const dy = touches[1].pageY - touches[0].pageY;
            const dist = Math.max(10, Math.hypot(dx, dy));
            const midX = (touches[0].pageX + touches[1].pageX) / 2;
            const midY = (touches[0].pageY + touches[1].pageY) / 2;

            // Transition smoothly from 1-finger pan into 2-finger pinch with zero jump
            if (cur.mode !== "pinch") {
              cur.mode = "pinch";
              cur.moved = true;
              cur.baseTx = cur.curTx;
              cur.baseTy = cur.curTy;
              cur.baseScale = cur.curScale;
              cur.startPinchDist = dist;
              cur.startPinchMidX = midX;
              cur.startPinchMidY = midY;
              return;
            }

            const rawRatio = dist / cur.startPinchDist;
            const minScale = Math.pow(2, MIN_ZOOM - cur.startZoom);
            const maxScale = Math.pow(2, MAX_ZOOM - cur.startZoom);
            const nextScale = Math.max(
              minScale,
              Math.min(maxScale, cur.baseScale * rawRatio)
            );
            const relRatio = nextScale / cur.baseScale;

            // Anchor pinch zoom directly between the user's two fingers
            const centerPage = canvasCenterPageRef.current;
            const startFx = cur.startPinchMidX - centerPage.x;
            const startFy = cur.startPinchMidY - centerPage.y;
            const curFx = midX - centerPage.x;
            const curFy = midY - centerPage.y;

            const nextTx = curFx - (startFx - cur.baseTx) * relRatio;
            const nextTy = curFy - (startFy - cur.baseTy) * relRatio;

            cur.curTx = nextTx;
            cur.curTy = nextTy;
            cur.curScale = nextScale;
            gestureTx.setValue(nextTx);
            gestureTy.setValue(nextTy);
            gestureScale.setValue(nextScale);
          } else if (touches.length === 1) {
            const t = touches[0];
            // Transition smoothly from 2-finger pinch back to 1-finger pan with zero jump
            if (cur.mode === "pinch") {
              cur.mode = "pan";
              cur.moved = true;
              cur.baseTx = cur.curTx;
              cur.baseTy = cur.curTy;
              cur.baseScale = cur.curScale;
              cur.startTouchX = t.pageX;
              cur.startTouchY = t.pageY;
              return;
            }

            const dx = t.pageX - cur.startTouchX;
            const dy = t.pageY - cur.startTouchY;
            if (!cur.moved && Math.hypot(dx, dy) < 7) {
              return;
            }
            cur.moved = true;

            const nextTx = cur.baseTx + dx;
            const nextTy = cur.baseTy + dy;
            cur.curTx = nextTx;
            cur.curTy = nextTy;
            gestureTx.setValue(nextTx);
            gestureTy.setValue(nextTy);
          }
        },
        onPanResponderRelease: () => {
          const st = gestureStateRef.current;
          const cur = interactionRef.current;
          if (cur.mode === "pan" && !cur.moved) {
            // Crisp single tap -> place spill center at tapped location (rotation-aware)
            const world = latLonToWorldPx(st.viewCenter.lat, st.viewCenter.lon, st.zoom);
            const localTap = screenDeltaToWorldDelta(
              cur.tapLocationX - st.width / 2,
              cur.tapLocationY - st.height / 2,
              st.mapRotationDeg
            );
            const tappedWorldX = world.x + localTap.dx;
            const tappedWorldY = world.y + localTap.dy;
            const tappedPoint = worldPxToLatLon(tappedWorldX, tappedWorldY, st.zoom);
            st.onTapMap(tappedPoint);
          } else if (cur.moved) {
            const hasChange =
              Math.abs(cur.curTx) > 0.5 ||
              Math.abs(cur.curTy) > 0.5 ||
              Math.abs(cur.curScale - 1) > 0.002;
            if (hasChange) {
              const committed = commitMapGestureTransform({
                startWorldX: cur.startViewWorldX,
                startWorldY: cur.startViewWorldY,
                startZoom: cur.startZoom,
                tx: cur.curTx,
                ty: cur.curTy,
                scale: cur.curScale,
                mapRotationDeg: st.mapRotationDeg,
                minZoom: MIN_ZOOM,
                maxZoom: MAX_ZOOM,
              });
              const nextCenter = worldPxToLatLon(
                committed.worldX,
                committed.worldY,
                cur.startZoom
              );
              st.onChangeView(
                nextCenter,
                Math.abs(committed.nextZoom - cur.startZoom) > 0.002
                  ? committed.nextZoom
                  : undefined
              );
            } else {
              gestureTx.setValue(0);
              gestureTy.setValue(0);
              gestureScale.setValue(1);
              cur.curTx = 0;
              cur.curTy = 0;
              cur.curScale = 1;
            }
          }
          cur.mode = "none";
        },
        onPanResponderTerminate: () => {
          const st = gestureStateRef.current;
          const cur = interactionRef.current;
          if (
            cur.moved &&
            (Math.abs(cur.curTx) > 0.5 ||
              Math.abs(cur.curTy) > 0.5 ||
              Math.abs(cur.curScale - 1) > 0.002)
          ) {
            const committed = commitMapGestureTransform({
              startWorldX: cur.startViewWorldX,
              startWorldY: cur.startViewWorldY,
              startZoom: cur.startZoom,
              tx: cur.curTx,
              ty: cur.curTy,
              scale: cur.curScale,
              mapRotationDeg: st.mapRotationDeg,
              minZoom: MIN_ZOOM,
              maxZoom: MAX_ZOOM,
            });
            const nextCenter = worldPxToLatLon(
              committed.worldX,
              committed.worldY,
              cur.startZoom
            );
            st.onChangeView(
              nextCenter,
              Math.abs(committed.nextZoom - cur.startZoom) > 0.002
                ? committed.nextZoom
                : undefined
            );
          } else {
            gestureTx.setValue(0);
            gestureTy.setValue(0);
            gestureScale.setValue(1);
            cur.curTx = 0;
            cur.curTy = 0;
            cur.curScale = 1;
          }
          cur.mode = "none";
        },
      }),
    [gestureTx, gestureTy, gestureScale]
  );

  const mpp = useMemo(
    () => metersPerPixel(viewCenter.lat, zoom),
    [viewCenter.lat, zoom]
  );

  const viewWorld = useMemo(
    () => latLonToWorldPx(viewCenter.lat, viewCenter.lon, zoom),
    [viewCenter.lat, viewCenter.lon, zoom]
  );

  const spillWorld = useMemo(
    () => latLonToWorldPx(spillCenter.lat, spillCenter.lon, zoom),
    [spillCenter.lat, spillCenter.lon, zoom]
  );

  const expandSurface =
    rotateMapWithCompass && userHeadingDeg !== null && !snapshotBanner;
  const diagSize = Math.ceil(Math.hypot(size.width, size.height)) + 16;
  const surfaceW = expandSurface ? diagSize : size.width;
  const surfaceH = expandSurface ? diagSize : size.height;
  const surfaceLeft = (size.width - surfaceW) / 2;
  const surfaceTop = (size.height - surfaceH) / 2;

  const spillX = surfaceW / 2 + (spillWorld.x - viewWorld.x);
  const spillY = surfaceH / 2 + (spillWorld.y - viewWorld.y);

  const userScreen = useMemo(() => {
    if (!userGps) return null;
    const uWorld = latLonToWorldPx(userGps.lat, userGps.lon, zoom);
    return {
      x: surfaceW / 2 + (uWorld.x - viewWorld.x),
      y: surfaceH / 2 + (uWorld.y - viewWorld.y),
      accPx: userGps.accuracyM ? userGps.accuracyM / mpp : 0,
    };
  }, [userGps, zoom, surfaceW, surfaceH, viewWorld.x, viewWorld.y, mpp]);

  // Compute visible Esri World Imagery satellite tiles + 1-tile overdraw buffer for seamless 60 FPS panning
  const tiles = useMemo(() => {
    const maxTileIdx = Math.pow(2, tileZoom);
    const tileMargin = expandSurface ? 128 : 220;
    const leftWorld = viewWorld.x - surfaceW / 2;
    const topWorld = viewWorld.y - surfaceH / 2;
    const startTileX = Math.floor((leftWorld - tileMargin) / effectiveTileSize);
    const endTileX = Math.floor((leftWorld + surfaceW + tileMargin) / effectiveTileSize);
    const startTileY = Math.floor((topWorld - tileMargin) / effectiveTileSize);
    const endTileY = Math.floor((topWorld + surfaceH + tileMargin) / effectiveTileSize);

    const list: Array<{
      key: string;
      url: string;
      left: number;
      top: number;
      tilePx: number;
    }> = [];

    const tilePx = Math.ceil(effectiveTileSize) + 1;
    for (let tx = startTileX; tx <= endTileX; tx++) {
      for (let ty = startTileY; ty <= endTileY; ty++) {
        if (ty < 0 || ty >= maxTileIdx) continue;
        const wrappedX = ((tx % maxTileIdx) + maxTileIdx) % maxTileIdx;
        list.push({
          key: `sat-${tileZoom}-${wrappedX}-${ty}`,
          url: buildSatelliteTileUrl(tileZoom, wrappedX, ty),
          left: Math.floor(tx * effectiveTileSize - leftWorld),
          top: Math.floor(ty * effectiveTileSize - topWorld),
          tilePx,
        });
      }
    }
    return list;
  }, [tileZoom, effectiveTileSize, viewWorld.x, viewWorld.y, surfaceW, surfaceH, expandSurface]);

  const redPx = zones.redRadiusM / mpp;
  const yellowPx = zones.yellowRadiusM / mpp;
  const greenPx = zones.greenOuterM / mpp;
  const evacPx = zones.evacuationRadiusM ? zones.evacuationRadiusM / mpp : null;

  const scaleBar = useMemo(() => pickScaleBar(mpp, 92, language), [mpp, language]);
  const gridStepPx = Math.max(36, scaleBar.widthPx);

  const windReachPx =
    evacPx !== null && evacPx > 2 ? evacPx : Math.max(greenPx * 1.45, 95);

  const windArrowTip = useMemo(() => {
    if (downwindDeg === null) return null;
    const rad = ((downwindDeg - 90) * Math.PI) / 180;
    const len = Math.min(windReachPx * 0.88, Math.min(size.width, size.height) * 0.44);
    return {
      x: spillX + len * Math.cos(rad),
      y: spillY + len * Math.sin(rad),
    };
  }, [downwindDeg, windReachPx, size.width, size.height, spillX, spillY]);

  const windArrowheadPoints = useMemo(() => {
    if (!windArrowTip || downwindDeg === null) return null;
    return buildWindArrowheadPoints(windArrowTip.x, windArrowTip.y, downwindDeg, 16);
  }, [windArrowTip, downwindDeg]);

  const upwindApproach = useMemo(() => {
    if (downwindDeg === null) return null;
    return computeUpwindApproachGeometry({
      spillX,
      spillY,
      downwindDeg,
      yellowPx,
      greenPx,
      windReachPx,
      canvasWidth: size.width,
      canvasHeight: size.height,
    });
  }, [
    downwindDeg,
    spillX,
    spillY,
    yellowPx,
    greenPx,
    windReachPx,
    size.width,
    size.height,
  ]);

  const markerScreenPoints = useMemo(() => {
    if (!tacticalMarkers.length) return [];
    const totalsByKind: Record<TacticalMarkerKind, number> = {
      command: 0,
      decon: 0,
      water: 0,
    };
    for (const m of tacticalMarkers) {
      totalsByKind[m.kind] += 1;
    }
    const seenByKind: Record<TacticalMarkerKind, number> = {
      command: 0,
      decon: 0,
      water: 0,
    };
    return tacticalMarkers.map((marker) => {
      const idxInKind = seenByKind[marker.kind];
      seenByKind[marker.kind] += 1;
      const totalInKind = totalsByKind[marker.kind];
      const mWorld = latLonToWorldPx(marker.point.lat, marker.point.lon, zoom);
      return {
        key: marker.id ?? `${marker.kind}-${idxInKind}`,
        marker,
        meta: TACTICAL_MARKER_META[marker.kind],
        badgeLabel: formatTacticalPinBadge(
          marker.kind,
          idxInKind,
          totalInKind,
          language
        ),
        x: surfaceW / 2 + (mWorld.x - viewWorld.x),
        y: surfaceH / 2 + (mWorld.y - viewWorld.y),
      };
    });
  }, [tacticalMarkers, zoom, surfaceW, surfaceH, viewWorld.x, viewWorld.y, language]);

  const isOfflineFallback =
    tiles.length > 0 && tileErrors >= tiles.length && tilesLoaded === 0;

  return (
    <View
      ref={canvasWrapRef}
      onLayout={handleLayout}
      style={[
        styles.canvasWrap,
        {
          backgroundColor: isDark ? "#0B111A" : "#1E293B",
          borderColor: palette.borderStrong,
        },
      ]}
    >
      {/* Capturable Snapshot Surface: GPU-Transformable Satellite Tiles + SVG Zones + HUD */}
      <View
        ref={snapshotRef}
        collapsable={false}
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: isDark ? "#0B111A" : "#1E293B" },
        ]}
      >
        {/* Geographic Map Surface: live GPU pan/pinch transform + Heading-Up rotation */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: surfaceLeft,
            top: surfaceTop,
            width: surfaceW,
            height: surfaceH,
            transform: [
              { translateX: gestureTx },
              { translateY: gestureTy },
              { scale: gestureScale },
              ...(mapRotationDeg !== 0
                ? [{ rotate: `${-mapRotationDeg}deg` }]
                : []),
            ],
          }}
        >
        {/* Layer 1: Satellite Tiles (Esri World Imagery) */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {tiles.map((tile) => (
          <Image
            key={tile.key}
            source={{ uri: tile.url }}
            onLoad={() => {
              setTilesLoaded((c) => c + 1);
              if (!hasEverLoadedTile) setHasEverLoadedTile(true);
            }}
            onError={() => setTileErrors((c) => c + 1)}
            style={{
              position: "absolute",
              left: tile.left,
              top: tile.top,
              width: tile.tilePx,
              height: tile.tilePx,
            }}
            fadeDuration={0}
          />
        ))}
      </View>

      {/* Layer 2: SVG Safety Zones, User Compass Arrow & Wind Plume Overlay */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width={surfaceW} height={surfaceH} pointerEvents="none">
          {/* Automatic offline metric grid only when satellite tiles cannot load */}
          {(!hasEverLoadedTile && tilesLoaded === 0) || isOfflineFallback ? (
            <>
              {Array.from({ length: Math.ceil(surfaceW / gridStepPx) + 2 }).map((_, i) => {
                const offset = (((spillX % gridStepPx) + gridStepPx) % gridStepPx) + (i - 1) * gridStepPx;
                return (
                  <Line
                    key={`gv-${i}`}
                    x1={offset}
                    y1={0}
                    x2={offset}
                    y2={surfaceH}
                    stroke="rgba(148,163,184,0.16)"
                    strokeWidth={1}
                  />
                );
              })}
              {Array.from({ length: Math.ceil(surfaceH / gridStepPx) + 2 }).map((_, i) => {
                const offset = (((spillY % gridStepPx) + gridStepPx) % gridStepPx) + (i - 1) * gridStepPx;
                return (
                  <Line
                    key={`gh-${i}`}
                    x1={0}
                    y1={offset}
                    x2={surfaceW}
                    y2={offset}
                    stroke="rgba(148,163,184,0.16)"
                    strokeWidth={1}
                  />
                );
              })}
              <Line
                x1={spillX}
                y1={0}
                x2={spillX}
                y2={surfaceH}
                stroke="rgba(148,163,184,0.3)"
                strokeWidth={1}
                strokeDasharray="4,4"
              />
              <Line
                x1={0}
                y1={spillY}
                x2={surfaceW}
                y2={spillY}
                stroke="rgba(148,163,184,0.3)"
                strokeWidth={1}
                strokeDasharray="4,4"
              />
            </>
          ) : null}

          {/* 4. RECOMMENDED EVACUATION ZONE */}
          {evacPx !== null && evacPx > 2 ? (
            <>
              {downwindDeg !== null ? (
                <>
                  <Circle
                    cx={spillX}
                    cy={spillY}
                    r={evacPx}
                    fill="none"
                    stroke="#FF8200"
                    strokeOpacity={0.6}
                    strokeWidth={1.6}
                    strokeDasharray="6,6"
                  />
                  <Path
                    d={buildWindConePath(spillX, spillY, evacPx, downwindDeg, 30)}
                    fill="#FF8200"
                    fillOpacity={0.26}
                    stroke="#FF8200"
                    strokeWidth={2.5}
                  />
                </>
              ) : (
                <Circle
                  cx={spillX}
                  cy={spillY}
                  r={evacPx}
                  fill="#FF8200"
                  fillOpacity={0.11}
                  stroke="#FF8200"
                  strokeWidth={2.5}
                  strokeDasharray="9,5"
                />
              )}
            </>
          ) : downwindDeg !== null ? (
            <Path
              d={buildWindConePath(spillX, spillY, windReachPx, downwindDeg, 30)}
              fill="#FF8200"
              fillOpacity={0.18}
              stroke="#FF8200"
              strokeWidth={2}
              strokeDasharray="6,4"
            />
          ) : null}

          {/* 3. GREEN ZONE (Cold / Safe outer zone) */}
          {greenPx > 2 && (
            <Circle
              cx={spillX}
              cy={spillY}
              r={greenPx}
              fill="#22C55E"
              fillOpacity={0.15}
              stroke="#22C55E"
              strokeWidth={2.2}
            />
          )}

          {/* 2. YELLOW ZONE (Warm / Decontamination) */}
          {yellowPx > 2 && (
            <Circle
              cx={spillX}
              cy={spillY}
              r={yellowPx}
              fill="#F59E0B"
              fillOpacity={0.25}
              stroke="#F59E0B"
              strokeWidth={2.4}
            />
          )}

          {/* 1. RED ZONE (Hot / Initial Isolation) */}
          {redPx > 2 && (
            <Circle
              cx={spillX}
              cy={spillY}
              r={redPx}
              fill="#EF4444"
              fillOpacity={0.35}
              stroke="#EF4444"
              strokeWidth={2.8}
            />
          )}

          {/* Zone Radius Labels (counter-rotated so text always stays upright) */}
          {redPx >= 26 && (
            <G
              rotation={mapRotationDeg}
              origin={`${spillX}, ${spillY - redPx + 14}`}
            >
              <SvgText
                x={spillX}
                y={spillY - redPx + 14}
                fill="none"
                stroke="#7F1D1D"
                strokeWidth={3.2}
                fontSize={10}
                fontWeight="900"
                textAnchor="middle"
              >
                {formatDistanceMetric(zones.redRadiusM, language)}
              </SvgText>
              <SvgText
                x={spillX}
                y={spillY - redPx + 14}
                fill="#FFFFFF"
                fontSize={10}
                fontWeight="900"
                textAnchor="middle"
              >
                {formatDistanceMetric(zones.redRadiusM, language)}
              </SvgText>
            </G>
          )}
          {yellowPx - redPx >= 18 && (
            <G
              rotation={mapRotationDeg}
              origin={`${spillX}, ${spillY - yellowPx + 13}`}
            >
              <SvgText
                x={spillX}
                y={spillY - yellowPx + 13}
                fill="none"
                stroke="#78350F"
                strokeWidth={3.2}
                fontSize={10}
                fontWeight="900"
                textAnchor="middle"
              >
                {formatDistanceMetric(zones.yellowRadiusM, language)}
              </SvgText>
              <SvgText
                x={spillX}
                y={spillY - yellowPx + 13}
                fill="#FFFFFF"
                fontSize={10}
                fontWeight="900"
                textAnchor="middle"
              >
                {formatDistanceMetric(zones.yellowRadiusM, language)}
              </SvgText>
            </G>
          )}
          {evacPx !== null &&
            evacPx > greenPx + 16 &&
            evacPx < Math.min(size.width, size.height) * 0.48 && (
              <G
                rotation={mapRotationDeg}
                origin={`${spillX}, ${spillY - evacPx + 13}`}
              >
                <SvgText
                  x={spillX}
                  y={spillY - evacPx + 13}
                  fill="none"
                  stroke="#7C2D12"
                  strokeWidth={3.2}
                  fontSize={10}
                  fontWeight="900"
                  textAnchor="middle"
                >
                  {`${isEn ? "EVAC" : "EVAK"} ${formatDistanceMetric(zones.evacuationRadiusM, language)}`}
                </SvgText>
                <SvgText
                  x={spillX}
                  y={spillY - evacPx + 13}
                  fill="#FFFFFF"
                  fontSize={10}
                  fontWeight="900"
                  textAnchor="middle"
                >
                  {`${isEn ? "EVAC" : "EVAK"} ${formatDistanceMetric(zones.evacuationRadiusM, language)}`}
                </SvgText>
              </G>
            )}

          {/* Firefighter GPS Directional Arrow (with compass FOV beam) + dashed connector to spill center */}
          {userScreen && (
            <>
              {Math.hypot(userScreen.x - spillX, userScreen.y - spillY) > 10 && (
                <Line
                  x1={userScreen.x}
                  y1={userScreen.y}
                  x2={spillX}
                  y2={spillY}
                  stroke="#38BDF8"
                  strokeWidth={2}
                  strokeDasharray="4,4"
                />
              )}
              {userScreen.accPx > 6 && userScreen.accPx < 120 && (
                <Circle
                  cx={userScreen.x}
                  cy={userScreen.y}
                  r={userScreen.accPx}
                  fill="#38BDF8"
                  fillOpacity={0.14}
                  stroke="#38BDF8"
                  strokeOpacity={0.5}
                  strokeWidth={1.2}
                />
              )}
              {userHeadingDeg !== null ? (
                <>
                  <Path
                    d={buildUserHeadingConePath(
                      userScreen.x,
                      userScreen.y,
                      38,
                      userHeadingDeg,
                      28
                    )}
                    fill="#38BDF8"
                    fillOpacity={0.28}
                  />
                  <Polygon
                    points={buildUserLocationArrowPoints(
                      userScreen.x,
                      userScreen.y,
                      userHeadingDeg,
                      20
                    )}
                    fill="#0284C7"
                    stroke="#FFFFFF"
                    strokeWidth={2.4}
                    strokeLinejoin="round"
                  />
                </>
              ) : (
                <Circle
                  cx={userScreen.x}
                  cy={userScreen.y}
                  r={7.5}
                  fill="#0284C7"
                  stroke="#FFFFFF"
                  strokeWidth={2.5}
                />
              )}
            </>
          )}

          {/* Wind Centerline & Bold Downwind Arrowhead (always crisp in live view & PNG snapshot) */}
          {windArrowTip && windArrowheadPoints && (
            <>
              <Line
                x1={spillX}
                y1={spillY}
                x2={windArrowTip.x}
                y2={windArrowTip.y}
                stroke="#431407"
                strokeOpacity={0.65}
                strokeWidth={4.5}
                strokeDasharray="6,5"
              />
              <Line
                x1={spillX}
                y1={spillY}
                x2={windArrowTip.x}
                y2={windArrowTip.y}
                stroke="#FF9F1C"
                strokeWidth={2.5}
                strokeDasharray="6,5"
              />
              <Polygon
                points={windArrowheadPoints}
                fill="#FFFBEB"
                stroke="#C2410C"
                strokeWidth={2}
                strokeLinejoin="round"
              />
            </>
          )}

          {/* Green Upwind Approach Arrow & Label ("PRISTOP (PROTI VETRU)") when wind direction is set */}
          {upwindApproach && (
            <>
              <Line
                x1={upwindApproach.startX}
                y1={upwindApproach.startY}
                x2={upwindApproach.tipX}
                y2={upwindApproach.tipY}
                stroke="#052E16"
                strokeOpacity={0.85}
                strokeWidth={6.5}
                strokeLinecap="round"
              />
              <Line
                x1={upwindApproach.startX}
                y1={upwindApproach.startY}
                x2={upwindApproach.tipX}
                y2={upwindApproach.tipY}
                stroke="#4ADE80"
                strokeWidth={3.4}
                strokeLinecap="round"
              />
              <Polygon
                points={upwindApproach.arrowheadPoints}
                fill="#4ADE80"
                stroke="#052E16"
                strokeWidth={2}
                strokeLinejoin="round"
              />
              <G
                rotation={mapRotationDeg}
                origin={`${upwindApproach.labelX}, ${upwindApproach.labelY}`}
              >
                <Rect
                  x={upwindApproach.labelX - (isEn ? 58 : 70)}
                  y={upwindApproach.labelY - 10}
                  width={isEn ? 116 : 140}
                  height={20}
                  rx={6}
                  fill="rgba(5, 46, 22, 0.92)"
                  stroke="#4ADE80"
                  strokeWidth={1.4}
                />
                <SvgText
                  x={upwindApproach.labelX}
                  y={upwindApproach.labelY + 3.5}
                  fill="#DCFCE7"
                  fontSize={9.5}
                  fontWeight="900"
                  textAnchor="middle"
                >
                  {isEn ? "APPROACH (UPWIND)" : "PRISTOP (PROTI VETRU)"}
                </SvgText>
              </G>
            </>
          )}

          {/* Placed Tactical Pins (Command Post, Decontamination, multiple Water Sources) */}
          {markerScreenPoints.map(({ key, meta, badgeLabel, x, y }) => {
            const pillW = Math.max(34, Math.round(badgeLabel.length * 7.2 + 12));
            return (
              <G
                key={key}
                rotation={mapRotationDeg}
                origin={`${x}, ${y}`}
              >
                {/* Pin stem & ground anchor */}
                <Line
                  x1={x}
                  y1={y}
                  x2={x}
                  y2={y - 16}
                  stroke="#090D12"
                  strokeWidth={4.2}
                  strokeLinecap="round"
                />
                <Line
                  x1={x}
                  y1={y}
                  x2={x}
                  y2={y - 16}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  strokeLinecap="round"
                />
                <Circle
                  cx={x}
                  cy={y}
                  r={4.5}
                  fill={meta.fill}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
                {/* Crisp high-contrast pin badge */}
                <Rect
                  x={x - pillW / 2}
                  y={y - 36}
                  width={pillW}
                  height={21}
                  rx={6}
                  fill={meta.fill}
                  stroke={meta.stroke}
                  strokeWidth={1.8}
                />
                <SvgText
                  x={x}
                  y={y - 22}
                  fill={meta.textColor}
                  fontSize={10}
                  fontWeight="900"
                  textAnchor="middle"
                >
                  {badgeLabel}
                </SvgText>
              </G>
            );
          })}

          {/* Spill Origin Target Crosshair */}
          <Circle
            cx={spillX}
            cy={spillY}
            r={11}
            fill="rgba(220, 38, 38, 0.28)"
            stroke="#FFFFFF"
            strokeWidth={2}
          />
          <Line
            x1={spillX - 15}
            y1={spillY}
            x2={spillX + 15}
            y2={spillY}
            stroke="#FFFFFF"
            strokeWidth={1.8}
          />
          <Line
            x1={spillX}
            y1={spillY - 15}
            x2={spillX}
            y2={spillY + 15}
            stroke="#FFFFFF"
            strokeWidth={1.8}
          />
          <Circle
            cx={spillX}
            cy={spillY}
            r={4.5}
            fill="#DC2626"
            stroke="#FFFFFF"
            strokeWidth={1.5}
          />
        </Svg>
      </View>
      </Animated.View>

      {/* Top-Right: Rotating North Compass Badge + Active Wind Direction HUD Pill */}
      <View style={styles.overlayTopRight} pointerEvents="none">
        <View
          style={[
            styles.compassBadge,
            {
              backgroundColor: "rgba(9, 13, 18, 0.84)",
              borderColor:
                rotateMapWithCompass && mapRotationDeg !== 0
                  ? "#38BDF8"
                  : palette.borderStrong,
            },
          ]}
        >
          <View
            style={{
              transform: [{ rotate: `${-mapRotationDeg}deg` }],
            }}
          >
            <ArrowUp size={13} color="#FF8200" strokeWidth={3} />
          </View>
          <Text style={styles.compassText}>{isEn ? "N" : "S"}</Text>
        </View>
        {downwindDeg !== null && (
          <WindDirectionBadge
            downwindDeg={downwindDeg}
            cardinal={windCardinal}
            windSpeedMs={windSpeedMs}
            windSource={windSource}
            compassActive={compassActive}
            language={language}
            borderColor={palette.borderStrong}
            mapRotationDeg={mapRotationDeg}
          />
        )}
      </View>

      {/* Bottom-Left: Metric Scale Bar + Attribution / Offline Notice */}
      <View style={styles.overlayBottomLeft} pointerEvents="none">
        <View style={styles.scaleBox}>
          <View style={[styles.scaleBarLine, { width: scaleBar.widthPx }]} />
          <Text style={styles.scaleLabel}>{scaleBar.label}</Text>
        </View>
        {isOfflineFallback ? (
          <View style={styles.offlineBadge}>
            <Text style={styles.offlineBadgeText}>
              {isEn ? "Offline (metric grid)" : "Brez interneta (offline mreža)"}
            </Text>
          </View>
        ) : tilesLoaded > 0 ? (
          <View style={styles.attributionBadge}>
            <Text style={styles.attributionText}>© Esri, Maxar</Text>
          </View>
        ) : null}
      </View>

      {/* Compact tactical summary banner rendered ONLY during PNG snapshot export */}
      {snapshotBanner && (
        <View style={styles.snapshotBanner} pointerEvents="none">
          <Text style={styles.snapshotBannerTitle} numberOfLines={1}>
            {snapshotBanner.title}
          </Text>
          {snapshotBanner.coordsLine && (
            <Text style={styles.snapshotBannerMeta} numberOfLines={1}>
              {snapshotBanner.coordsLine}
            </Text>
          )}
          <Text style={styles.snapshotBannerZones} numberOfLines={2}>
            {snapshotBanner.zonesLine}
          </Text>
        </View>
      )}
      </View>

      {/* Unrotated Touch Gesture Layer (1-finger pan, 2-finger pinch, tap to place spill) */}
      <View style={StyleSheet.absoluteFill} {...panResponder.panHandlers} />

      {/* Top-Left: Gesture usage / Lock / Pin-placement HUD pill (excluded from PNG snapshot) */}
      {(!mapButtonsCollapsed || sketchLocked || activePinPlacement !== null) && (
        <View style={styles.overlayTopLeft} pointerEvents="none">
          <View
            style={[
              styles.hintPill,
              sketchLocked && {
                backgroundColor: "rgba(120, 53, 15, 0.92)",
                borderWidth: 1.2,
                borderColor: "#F59E0B",
              },
              !sketchLocked &&
                activePinPlacement && {
                  backgroundColor: "rgba(30, 58, 138, 0.94)",
                  borderWidth: 1.2,
                  borderColor: "#60A5FA",
                },
            ]}
          >
            <Text style={styles.hintPillText}>
              {sketchLocked
                ? isEn
                  ? "Sketch locked · spill center protected"
                  : "Skica zaklenjena · center izliva zaščiten"
                : activePinPlacement === "water"
                  ? isEn
                    ? "Tap map to add water sources"
                    : "Tapnite karto za dodajanje vodnih virov"
                  : activePinPlacement
                    ? isEn
                      ? `Tap map to place: ${TACTICAL_MARKER_META[activePinPlacement].nameEn}`
                      : `Tapnite karto za postavitev: ${TACTICAL_MARKER_META[activePinPlacement].nameSl}`
                    : isEn
                      ? "Drag: pan · Pinch: zoom · Tap: spill center"
                      : "Povleci: premik · Ščip: zoom · Tap: center izliva"}
            </Text>
          </View>
        </View>
      )}

      {/* Bottom-Right: Collapsible Glove-Friendly Quick Map Controls */}
      <View style={styles.overlayBottomRight}>
        {!mapButtonsCollapsed && (
          <>
            <Pressable
              onPress={onToggleSketchLock}
              style={[
                styles.zoomBtn,
                {
                  backgroundColor: sketchLocked
                    ? "rgba(217, 119, 6, 0.92)"
                    : "rgba(9, 13, 18, 0.86)",
                  borderColor: highlightSketchLock
                    ? "#FF8200"
                    : sketchLocked
                      ? "#FDE68A"
                      : palette.borderStrong,
                  borderWidth: highlightSketchLock ? 2.8 : 1.3,
                  transform: highlightSketchLock ? [{ scale: 1.1 }] : undefined,
                },
              ]}
              accessibilityRole="switch"
              accessibilityState={{ checked: sketchLocked }}
              accessibilityLabel={
                isEn
                  ? "Lock sketch to prevent accidental spill center taps"
                  : "Zakleni skico pred nenamernimi dotiki centra izliva"
              }
            >
              {sketchLocked ? (
                <Lock size={18} color="#FFFFFF" strokeWidth={2.6} />
              ) : (
                <Unlock size={18} color="#F8FAFC" strokeWidth={2.4} />
              )}
            </Pressable>
            <Pressable
              onPress={onCenterOnSpill}
              style={[
                styles.zoomBtn,
                {
                  backgroundColor: "rgba(9, 13, 18, 0.86)",
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityLabel={isEn ? "Center on spill" : "Centriraj na izliv"}
            >
              <Crosshair size={18} color="#EF4444" strokeWidth={2.5} />
            </Pressable>
            <Pressable
              onPress={onSnapToMyGps}
              style={[
                styles.zoomBtn,
                {
                  backgroundColor: "rgba(9, 13, 18, 0.86)",
                  borderColor: palette.infoBorder,
                },
              ]}
              accessibilityLabel={isEn ? "Center on my GPS" : "Center na moj GPS"}
            >
              {gpsLoading ? (
                <ActivityIndicator size="small" color="#38BDF8" />
              ) : (
                <LocateFixed size={18} color="#38BDF8" strokeWidth={2.5} />
              )}
            </Pressable>
            <Pressable
              onPress={onToggleRotateMap}
              style={[
                styles.zoomBtn,
                {
                  backgroundColor: rotateMapWithCompass
                    ? "rgba(2, 132, 199, 0.36)"
                    : "rgba(9, 13, 18, 0.86)",
                  borderColor: rotateMapWithCompass
                    ? "#38BDF8"
                    : palette.borderStrong,
                },
              ]}
              accessibilityRole="switch"
              accessibilityState={{ checked: rotateMapWithCompass }}
              accessibilityLabel={
                isEn
                  ? "Rotate map with compass (heading up)"
                  : "Vrti zemljevid s kompasom (smer pogleda gor)"
              }
            >
              <View
                style={{
                  transform: [{ rotate: `${-mapRotationDeg}deg` }],
                }}
              >
                <Compass
                  size={18}
                  color={rotateMapWithCompass ? "#38BDF8" : "#F8FAFC"}
                  strokeWidth={2.5}
                />
              </View>
            </Pressable>
            <Pressable
              onPress={onZoomIn}
              style={[
                styles.zoomBtn,
                {
                  backgroundColor: "rgba(9, 13, 18, 0.86)",
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityLabel={isEn ? "Zoom in" : "Približaj"}
            >
              <Plus size={19} color="#F8FAFC" strokeWidth={2.6} />
            </Pressable>
            <Pressable
              onPress={onZoomOut}
              style={[
                styles.zoomBtn,
                {
                  backgroundColor: "rgba(9, 13, 18, 0.86)",
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityLabel={isEn ? "Zoom out" : "Oddalji"}
            >
              <Minus size={19} color="#F8FAFC" strokeWidth={2.6} />
            </Pressable>
          </>
        )}
        <Pressable
          onPress={() => setMapButtonsCollapsed((v) => !v)}
          style={[
            styles.zoomBtn,
            {
              backgroundColor: mapButtonsCollapsed
                ? sketchLocked
                  ? "rgba(217, 119, 6, 0.88)"
                  : "rgba(9, 13, 18, 0.72)"
                : "rgba(9, 13, 18, 0.86)",
              borderColor: mapButtonsCollapsed
                ? sketchLocked
                  ? "#FDE68A"
                  : "rgba(148, 163, 184, 0.45)"
                : palette.borderStrong,
            },
          ]}
          accessibilityRole="switch"
          accessibilityState={{ checked: !mapButtonsCollapsed }}
          accessibilityLabel={
            mapButtonsCollapsed
              ? isEn
                ? "Show map buttons"
                : "Prikaži gumbe na karti"
              : isEn
                ? "Hide map buttons"
                : "Skrij gumbe na karti"
          }
        >
          {mapButtonsCollapsed ? (
            <Eye size={17} color="#F8FAFC" strokeWidth={2.4} />
          ) : (
            <EyeOff size={16} color="#94A3B8" strokeWidth={2.3} />
          )}
        </Pressable>
      </View>
    </View>
  );
});

/**
 * Compact Safety Zone Launcher Card inside Tab 2 ("Zaščita & Razdalje")
 * that opens the Full-Screen Satellite Zone Map Modal on tap.
 */
export function ZoneMapCard({
  substanceLabel,
  unNumber,
  substanceName,
  kemlerHin,
  ergGuideId,
  guide,
  greenDistances,
  tihSelection,
}: ZoneMapCardProps) {
  const { palette, mode } = useTheme();
  const { language, keepScreenAwake } = useAppPreferences();
  const {
    isActive: tourActive,
    currentStep: tourStep,
    demoCommand: tourDemoCommand,
    notifyAction,
    setZoneMapModalOpen,
  } = useWalkthrough();
  const isEn = language === "en";
  const isDark = mode === "dark";

  const mapSnapshotRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const bottomPanelScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const canvasSizeRef = useRef<{ width: number; height: number }>({
    width: 340,
    height: 380,
  });
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoOpenedByTourRef = useRef(false);
  const lastDemoCmdIdRef = useRef(0);

  const scrollBottomPanelToY = useCallback((y: number) => {
    bottomPanelScrollRef.current?.scrollTo({
      y: Math.max(0, y),
      animated: true,
    });
  }, []);

  const [modalOpen, setModalOpen] = useState(false);

  // Keep screen awake while the fullscreen satellite zone sketch is open
  useConditionalKeepAwake(modalOpen && keepScreenAwake, KEEP_AWAKE_ZONE_MAP_TAG);
  const [scenario, setScenario] = useState<IncidentScenario>("spill");
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>("idle");
  const gpsStatusRef = useRef<GpsStatus>(gpsStatus);
  gpsStatusRef.current = gpsStatus;
  const [userGps, setUserGps] = useState<UserGpsFix | null>(null);
  const [spillCenter, setSpillCenter] = useState<GeoPoint>(DEFAULT_SLOVENIA_CENTER);
  const [viewCenter, setViewCenter] = useState<GeoPoint>(DEFAULT_SLOVENIA_CENTER);
  const [isManualCenter, setIsManualCenter] = useState(false);
  const [windId, setWindId] = useState<string>("none");
  const [customDownwindDeg, setCustomDownwindDeg] = useState<number | null>(null);
  const [windSource, setWindSource] = useState<WindSource>("manual");
  const [weatherWind, setWeatherWind] = useState<WeatherWindReading | null>(null);
  const [windLoading, setWindLoading] = useState(false);
  const [windNotice, setWindNotice] = useState<{
    tone: "info" | "warning" | "error";
    text: string;
  } | null>(null);
  const [compassActive, setCompassActive] = useState(false);
  const [liveHeading, setLiveHeading] = useState<ResolvedCompassHeading | null>(null);
  const [smoothedHeadingDeg, setSmoothedHeadingDeg] = useState<number | null>(null);
  const [compassUnavailable, setCompassUnavailable] = useState(false);
  const [locationPermGranted, setLocationPermGranted] = useState(false);
  const [rotateMapWithCompass, setRotateMapWithCompass] = useState(false);
  const [sketchLocked, setSketchLocked] = useState(false);
  const [mapFullscreen, setMapFullscreen] = useState(false);
  const [fullscreenPinsOpen, setFullscreenPinsOpen] = useState(false);
  const [tacticalMarkers, setTacticalMarkers] = useState<TacticalMarker[]>([]);
  const [activePinPlacement, setActivePinPlacement] =
    useState<TacticalMarkerKind | null>(null);
  const compassActiveRef = useRef(false);
  compassActiveRef.current = compassActive;
  const latestHeadingRef = useRef<ResolvedCompassHeading | null>(null);
  const smoothedHeadingRef = useRef<number | null>(null);
  const lastCompassUiUpdateRef = useRef(0);
  const [nudgeStepM, setNudgeStepM] = useState<number>(50);
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const [latInput, setLatInput] = useState(DEFAULT_SLOVENIA_CENTER.lat.toFixed(5));
  const [lonInput, setLonInput] = useState(DEFAULT_SLOVENIA_CENTER.lon.toFixed(5));
  const [coordError, setCoordError] = useState<string | null>(null);
  const [sharingBusy, setSharingBusy] = useState(false);
  const [capturingSnapshot, setCapturingSnapshot] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<ShareFeedbackState>(null);

  const compassHeading = compassActive ? liveHeading : null;

  const stopCompassWatch = useCallback(() => {
    setCompassActive(false);
  }, []);

  // Passively watch device compass heading while the full-screen map modal is open
  // to orient the firefighter location arrow, enable heading-up map rotation,
  // and provide instant compass wind-direction aiming (zero battery use when modal is closed).
  useEffect(() => {
    if (!modalOpen) {
      setCompassActive(false);
      setRotateMapWithCompass(false);
      setLiveHeading(null);
      setSmoothedHeadingDeg(null);
      latestHeadingRef.current = null;
      smoothedHeadingRef.current = null;
      lastCompassUiUpdateRef.current = 0;
      return;
    }

    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;
    setCompassUnavailable(false);

    (async () => {
      try {
        // On Android, expo-location's startHeadingUpdate() silently skips sensor registration
        // if foreground location permission is not granted yet. Check permission first so the
        // watcher automatically starts right after GPS permission is granted.
        if (!locationPermGranted) {
          const existing = await Location.getForegroundPermissionsAsync().catch(
            () => null
          );
          if (cancelled) return;
          if (existing?.status === "granted") {
            setLocationPermGranted(true);
            return;
          }
          return;
        }

        // IMPORTANT: Never call getHeadingAsync alongside watchHeadingAsync.
        // On Android, expo-location tracks only a single scalar mHeadingId; calling a second
        // one-shot heading fetch overwrites mHeadingId and then destroys the live watcher.
        const sub = await Location.watchHeadingAsync(
          (headingObj) => {
            if (cancelled) return;
            const resolved = resolveHeadingDegrees(headingObj);
            if (!resolved) return;

            latestHeadingRef.current = resolved;
            const prevSmooth = smoothedHeadingRef.current;
            const nextSmooth = smoothHeadingDeg(prevSmooth, resolved.degrees, 0.45, 2.5);

            // Throttle React state updates (~7 Hz + 2.5° deadband) so compass events never
            // stall the JS thread or re-render the map at 20 Hz while panning/animating.
            const now = Date.now();
            const isInitial = prevSmooth === null;
            const changed = isInitial || nextSmooth !== prevSmooth;
            if (changed && (isInitial || now - lastCompassUiUpdateRef.current >= 140)) {
              lastCompassUiUpdateRef.current = now;
              smoothedHeadingRef.current = nextSmooth;
              setSmoothedHeadingDeg(nextSmooth);
              if (compassActiveRef.current) {
                setLiveHeading(resolved);
              }
            }
          },
          () => {
            if (cancelled) return;
            setCompassUnavailable(true);
            setCompassActive(false);
            setRotateMapWithCompass(false);
          }
        );

        if (cancelled) {
          sub.remove();
          return;
        }
        subscription = sub;
      } catch {
        if (!cancelled) {
          setCompassUnavailable(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (subscription) {
        try {
          subscription.remove();
        } catch {
          // Ignore cleanup errors if subscription was already removed
        }
      }
    };
  }, [modalOpen, locationPermGranted]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showShareFeedback = useCallback(
    (next: ShareFeedbackState, autoHideMs = 5000) => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
      setShareFeedback(next);
      if (next && autoHideMs > 0) {
        feedbackTimerRef.current = setTimeout(() => {
          setShareFeedback(null);
          feedbackTimerRef.current = null;
        }, autoHideMs);
      }
    },
    []
  );

  const zones = useMemo(
    () => computeSafetyZones(guide, greenDistances, scenario, tihSelection, language),
    [guide, greenDistances, scenario, tihSelection, language]
  );

  const maxZoneM = useMemo(
    () =>
      Math.max(
        zones.redRadiusM,
        zones.yellowRadiusM,
        zones.greenOuterM,
        zones.evacuationRadiusM ?? 0
      ),
    [zones]
  );

  const [zoom, setZoom] = useState<number>(() =>
    pickInitialZoom(maxZoneM, DEFAULT_SLOVENIA_CENTER.lat, 360)
  );

  useEffect(() => {
    setZoom(pickInitialZoom(maxZoneM, spillCenter.lat, 360));
  }, [maxZoneM]);

  const selectedWind = useMemo(() => {
    if (compassActive && compassHeading) {
      return buildCustomWindOption(compassHeading.degrees);
    }
    if (customDownwindDeg !== null) {
      return buildCustomWindOption(customDownwindDeg);
    }
    return WIND_OPTIONS.find((w) => w.id === windId) ?? WIND_OPTIONS[0];
  }, [compassActive, compassHeading, customDownwindDeg, windId]);

  const activeWindSpeedMs =
    windSource === "weather" && weatherWind ? weatherWind.speedMs : null;

  const handleSelectManualWind = useCallback(
    (optionId: string) => {
      stopCompassWatch();
      setWindId(optionId);
      setCustomDownwindDeg(null);
      setWindSource("manual");
      setWeatherWind(null);
      setWindNotice(null);
      if (optionId !== "none") {
        notifyAction("zone-wind-set");
      }
    },
    [stopCompassWatch, notifyAction]
  );

  const handleFetchWeatherWind = useCallback(async () => {
    if (windLoading) return;
    stopCompassWatch();
    setWindLoading(true);
    setWindNotice(null);
    try {
      const result = await fetchCurrentWind(spillCenter, { language });
      if (result.status === "ok") {
        setWeatherWind(result.reading);
        setCustomDownwindDeg(result.reading.downwindDeg);
        setWindId(degToWindOptionId(result.reading.downwindDeg));
        setWindSource("weather");
        notifyAction("zone-wind-set");
      } else if (result.status === "offline") {
        setWindNotice({ tone: "warning", text: result.message });
      } else {
        setWindNotice({ tone: "error", text: result.message });
      }
    } finally {
      setWindLoading(false);
    }
  }, [windLoading, stopCompassWatch, spillCenter, language, notifyAction]);

  const ensureCompassPermission = useCallback(async (): Promise<boolean> => {
    if (locationPermGranted) return true;
    const perm = await requestOptionalLocationPermission(Location);
    if (perm.status === "granted") {
      setLocationPermGranted(true);
      return true;
    }
    setWindNotice({
      tone: "warning",
      text: isEn
        ? "Location permission is required by Android to read the compass sensor. You can still select wind direction manually."
        : "Android zahteva dovoljenje za lokacijo za branje senzorja kompasa. Smer vetra lahko še vedno izberete ročno.",
    });
    return false;
  }, [locationPermGranted, isEn]);

  const handleToggleCompass = useCallback(async () => {
    if (compassActive) {
      stopCompassWatch();
      return;
    }

    if (compassUnavailable) {
      setWindNotice({
        tone: "warning",
        text: isEn
          ? "Compass sensor is unavailable on this device. Use manual direction selection."
          : "Senzor kompasa ni na voljo na tej napravi. Uporabite ročno izbiro smeri.",
      });
      return;
    }

    const granted = await ensureCompassPermission();
    if (!granted) return;

    setWindNotice(null);
    if (latestHeadingRef.current) {
      setLiveHeading(latestHeadingRef.current);
    }
    setCompassActive(true);
  }, [compassActive, compassUnavailable, ensureCompassPermission, stopCompassWatch, isEn]);

  const handleToggleRotateMap = useCallback(async () => {
    if (rotateMapWithCompass) {
      setRotateMapWithCompass(false);
      return;
    }
    if (compassUnavailable) {
      setRotateMapWithCompass(false);
      setWindNotice({
        tone: "warning",
        text: isEn
          ? "Compass sensor is unavailable on this device — map stays North-up."
          : "Senzor kompasa ni na voljo na tej napravi — zemljevid ostaja usmerjen proti severu.",
      });
      return;
    }
    const granted = await ensureCompassPermission();
    if (!granted) return;

    setWindNotice(null);
    setRotateMapWithCompass(true);
  }, [rotateMapWithCompass, compassUnavailable, ensureCompassPermission, isEn]);

  const handleLockCompassDirection = useCallback(() => {
    const headingToLock = compassHeading;
    if (!headingToLock) {
      setWindNotice({
        tone: "warning",
        text: isEn
          ? "Waiting for a compass reading — move phone gently in a figure-8 or use manual selection."
          : "Čakam na odčitek kompasa — rahlo zavrtite telefon v osmico ali uporabite ročno izbiro.",
      });
      return;
    }

    stopCompassWatch();
    setCustomDownwindDeg(headingToLock.degrees);
    setWindId(degToWindOptionId(headingToLock.degrees));
    setWindSource("compass");
    setWeatherWind(null);
    setWindNotice(null);
    notifyAction("zone-wind-set");
  }, [compassHeading, stopCompassWatch, isEn, notifyAction]);

  const syncCoordInputs = (pt: GeoPoint) => {
    setLatInput(pt.lat.toFixed(5));
    setLonInput(pt.lon.toFixed(5));
    setCoordError(null);
  };

  const requestGpsFix = useCallback(
    async (forceSnapSpillCenter: boolean) => {
      setGpsStatus("locating");
      try {
        const perm = await requestOptionalLocationPermission(Location);
        if (perm.status !== "granted") {
          setLocationPermGranted(false);
          setGpsStatus("denied");
          return;
        }
        setLocationPermGranted(true);

        const lastKnown = await Location.getLastKnownPositionAsync({
          maxAge: 180_000,
        }).catch(() => null);

        if (lastKnown) {
          const quickFix: UserGpsFix = {
            lat: lastKnown.coords.latitude,
            lon: lastKnown.coords.longitude,
            accuracyM: lastKnown.coords.accuracy ?? null,
          };
          setUserGps(quickFix);
          if (forceSnapSpillCenter || !isManualCenter) {
            setSpillCenter({ lat: quickFix.lat, lon: quickFix.lon });
            setViewCenter({ lat: quickFix.lat, lon: quickFix.lon });
            setIsManualCenter(false);
            syncCoordInputs(quickFix);
          }
          setGpsStatus("ready");
        }

        const freshFix = await Promise.race([
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          }),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
        ]);

        if (freshFix) {
          const fix: UserGpsFix = {
            lat: freshFix.coords.latitude,
            lon: freshFix.coords.longitude,
            accuracyM: freshFix.coords.accuracy ?? null,
          };
          setUserGps(fix);
          if (forceSnapSpillCenter || !isManualCenter) {
            setSpillCenter({ lat: fix.lat, lon: fix.lon });
            setViewCenter({ lat: fix.lat, lon: fix.lon });
            setIsManualCenter(false);
            syncCoordInputs(fix);
          }
          setGpsStatus("ready");
        } else if (!lastKnown) {
          setGpsStatus("unavailable");
        }
      } catch {
        setGpsStatus("unavailable");
      }
    },
    [isManualCenter]
  );

  // Acquire GPS only when user opens the full-screen zone sketch
  const handleOpenModal = () => {
    notifyAction("zone-map-opened");
    if (tourActive) {
      autoOpenedByTourRef.current = true;
    }
    setModalOpen(true);
    if (gpsStatus === "idle") {
      requestGpsFix(false);
    }
  };

  // Let WalkthroughOverlay know when ZoneMapCard's native <Modal> is hosting the coach card
  useEffect(() => {
    setZoneMapModalOpen(modalOpen);
    return () => setZoneMapModalOpen(false);
  }, [modalOpen, setZoneMapModalOpen]);

  const requestGpsFixRef = useRef(requestGpsFix);
  requestGpsFixRef.current = requestGpsFix;

  // Auto-open the satellite zone sketch modal on walkthrough steps that explain map features,
  // and cleanly close it again once the tour advances past those steps or ends.
  useEffect(() => {
    const shouldOpen = tourActive && Boolean(tourStep?.openZoneMap);
    if (shouldOpen) {
      autoOpenedByTourRef.current = true;
      setMapFullscreen(false);
      setModalOpen(true);
      if (gpsStatusRef.current === "idle") {
        Location.getForegroundPermissionsAsync()
          .then((perm) => {
            if (perm.status === "granted") {
              requestGpsFixRef.current(false);
            }
          })
          .catch(() => {});
      }
    } else if (autoOpenedByTourRef.current) {
      autoOpenedByTourRef.current = false;
      stopCompassWatch();
      showShareFeedback(null, 0);
      setActivePinPlacement(null);
      setFullscreenPinsOpen(false);
      setMapFullscreen(false);
      setModalOpen(false);
    }
  }, [
    tourActive,
    tourStep?.id,
    tourStep?.openZoneMap,
    stopCompassWatch,
    showShareFeedback,
  ]);

  // Execute one-tap demo commands targeted at the open Zone Map
  useEffect(() => {
    if (!tourDemoCommand || tourDemoCommand.id === lastDemoCmdIdRef.current) {
      return;
    }
    if (tourDemoCommand.command === "set-demo-wind-se") {
      lastDemoCmdIdRef.current = tourDemoCommand.id;
      handleSelectManualWind("SE");
    }
  }, [tourDemoCommand, handleSelectManualWind]);

  const handleChangeView = useCallback(
    (nextViewCenter: GeoPoint, nextZoom?: number) => {
      setViewCenter(nextViewCenter);
      if (nextZoom !== undefined) {
        setZoom(nextZoom);
      }
    },
    []
  );

  const handleZoomIn = useCallback(() => {
    setZoom((z) => Math.min(MAX_ZOOM, Math.round(z) + 1));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((z) => Math.max(MIN_ZOOM, Math.round(z) - 1));
  }, []);

  const handleCenterOnSpill = useCallback(() => {
    setViewCenter(spillCenter);
  }, [spillCenter]);

  const handleToggleSketchLock = useCallback(() => {
    setSketchLocked((prev) => {
      const next = !prev;
      if (next) {
        setActivePinPlacement(null);
      }
      return next;
    });
    notifyAction("zone-tactical-used");
  }, [notifyAction]);

  const handleSelectPinPlacement = useCallback(
    (kind: TacticalMarkerKind) => {
      if (sketchLocked) {
        showShareFeedback(
          {
            tone: "warning",
            text: isEn
              ? "Sketch is locked — tap the lock button on the map to place or move tactical pins."
              : "Skica je zaklenjena — najprej odklenite ključavnico na karti za postavitev taktičnih točk.",
          },
          3500
        );
        return;
      }
      setActivePinPlacement((prev) => (prev === kind ? null : kind));
    },
    [sketchLocked, showShareFeedback, isEn]
  );

  const handleRemoveTacticalPin = useCallback((kind: TacticalMarkerKind) => {
    setTacticalMarkers((prev) => removeTacticalMarker(prev, kind));
    setActivePinPlacement((prev) => (prev === kind ? null : prev));
  }, []);

  const handleUndoLastWaterPin = useCallback(() => {
    setTacticalMarkers((prev) => removeLastTacticalMarker(prev, "water"));
  }, []);

  const handleClearTacticalPins = useCallback(() => {
    setTacticalMarkers([]);
    setActivePinPlacement(null);
  }, []);

  const handleTapMap = useCallback(
    (tappedPoint: GeoPoint) => {
      const action = resolveMapTapAction({
        sketchLocked,
        activePinPlacement,
      });
      if (action.type === "ignored-locked") {
        return;
      }
      if (action.type === "place-pin") {
        setTacticalMarkers((prev) =>
          upsertTacticalMarker(prev, action.kind, tappedPoint)
        );
        notifyAction("zone-tactical-used");
        // Keep placement active for multi-pin water sources so user can drop several in a row
        if (!TACTICAL_MARKER_META[action.kind].allowMultiple) {
          setActivePinPlacement(null);
        }
        return;
      }
      setSpillCenter(tappedPoint);
      setIsManualCenter(true);
      syncCoordInputs(tappedPoint);
    },
    [sketchLocked, activePinPlacement, notifyAction]
  );

  const handleNudge = (eastM: number, northM: number) => {
    if (sketchLocked) return;
    setSpillCenter((prev) => {
      const next = offsetGeoPoint(prev, eastM, northM);
      setViewCenter(next);
      syncCoordInputs(next);
      return next;
    });
    setIsManualCenter(true);
  };

  const handleSnapToMyGps = () => {
    if (userGps) {
      if (!sketchLocked) {
        setSpillCenter({ lat: userGps.lat, lon: userGps.lon });
        setIsManualCenter(false);
        syncCoordInputs(userGps);
      }
      setViewCenter({ lat: userGps.lat, lon: userGps.lon });
      requestGpsFix(!sketchLocked);
    } else {
      requestGpsFix(!sketchLocked);
    }
  };

  const handleApplyManualCoords = () => {
    if (sketchLocked) return;
    const combined = latInput.trim();
    let parsedLat: number;
    let parsedLon: number;

    if (combined.includes(",")) {
      const [a, b] = combined.split(",").map((s) => parseFloat(s.trim()));
      parsedLat = a;
      parsedLon = b;
    } else {
      parsedLat = parseFloat(latInput.replace(",", ".").trim());
      parsedLon = parseFloat(lonInput.replace(",", ".").trim());
    }

    if (
      !Number.isFinite(parsedLat) ||
      !Number.isFinite(parsedLon) ||
      parsedLat < -85 ||
      parsedLat > 85 ||
      parsedLon < -180 ||
      parsedLon > 180
    ) {
      setCoordError(
        isEn
          ? "Enter valid coordinates (e.g. 46.0569 and 14.5058)."
          : "Vnesite veljavne koordinate (npr. 46.0569 in 14.5058)."
      );
      return;
    }

    const pt: GeoPoint = { lat: parsedLat, lon: parsedLon };
    setSpillCenter(pt);
    setViewCenter(pt);
    setIsManualCenter(true);
    syncCoordInputs(pt);
    setToolsExpanded(false);
  };

  const responderStatus = useMemo(() => {
    if (!userGps) return null;
    const { distanceM, cardinalSl, cardinalEn } = distanceAndBearing(spillCenter, userGps);
    let zoneName = isEn ? "GREEN ZONE (safe)" : "ZELENA CONA (varna)";
    let zoneColor = palette.tihGreenText;
    let zoneBg = palette.tihGreenBg;
    let zoneBorder = palette.tihGreenBorder;

    if (distanceM <= zones.redRadiusM) {
      zoneName = isEn ? "RED ZONE (danger!)" : "RDEČA CONA (nevarnost!)";
      zoneColor = palette.dangerText;
      zoneBg = palette.dangerBg;
      zoneBorder = palette.dangerBorder;
    } else if (distanceM <= zones.yellowRadiusM) {
      zoneName = isEn ? "YELLOW ZONE (decontamination)" : "RUMENA CONA (dekontaminacija)";
      zoneColor = palette.warningText;
      zoneBg = palette.warningBg;
      zoneBorder = palette.warningBorder;
    } else if (
      zones.evacuationRadiusM &&
      distanceM <= zones.evacuationRadiusM
    ) {
      zoneName = isEn ? "EVACUATION AREA" : "OBMOČJE EVAKUACIJE";
      zoneColor = palette.warningText;
      zoneBg = palette.warningBg;
      zoneBorder = palette.accent;
    }

    return {
      distanceM,
      cardinal: isEn ? cardinalEn : cardinalSl,
      zoneName,
      zoneColor,
      zoneBg,
      zoneBorder,
    };
  }, [userGps, spillCenter, zones, palette, isEn]);

  const hasConfirmedLocation =
    isManualCenter || (gpsStatus === "ready" && userGps !== null);

  const situationReport = useMemo(
    () =>
      buildSituationReport({
        unNumber: unNumber ?? null,
        substanceName: substanceName ?? substanceLabel,
        kemlerHin: kemlerHin ?? null,
        ergGuideNumber: guide?.guide_number ?? ergGuideId ?? null,
        ergGuideTitle: guide
          ? pickLocalized(guide.title_sl, guide.title_en, language)
          : null,
        coordinates: hasConfirmedLocation ? spillCenter : null,
        zones,
        wind: selectedWind,
        windSpeedMs: activeWindSpeedMs,
        tacticalMarkers,
        scenario,
        language,
      }),
    [
      unNumber,
      substanceName,
      substanceLabel,
      kemlerHin,
      ergGuideId,
      guide,
      hasConfirmedLocation,
      spillCenter,
      zones,
      selectedWind,
      activeWindSpeedMs,
      tacticalMarkers,
      scenario,
      language,
    ]
  );

  const snapshotBanner = useMemo(() => {
    if (!capturingSnapshot) return null;
    const parts: string[] = [
      `${isEn ? "Red" : "Rdeča"} ${formatDistanceMetric(zones.redRadiusM, language)}`,
      `${isEn ? "Yellow" : "Rumena"} ${formatDistanceMetric(zones.yellowRadiusM, language)}`,
      `${isEn ? "Green" : "Zelena"} >${formatDistanceMetric(zones.yellowRadiusM, language)}`,
    ];
    if (zones.evacuationRadiusM !== null) {
      parts.push(
        `${isEn ? "Evac" : "Evak"} ${formatDistanceMetric(zones.evacuationRadiusM, language)}`
      );
    }
    if (selectedWind.downwindDeg !== null) {
      const wLabel = isEn ? selectedWind.labelEn : selectedWind.label;
      const speedPart =
        activeWindSpeedMs !== null
          ? ` · ${formatWindSpeed(activeWindSpeedMs, language)}`
          : "";
      parts.push(
        `${isEn ? "Wind" : "Veter"} ${wLabel} (${selectedWind.downwindDeg}°)${speedPart}`
      );
    }
    return {
      title: `${substanceLabel}${guide ? ` · ERG ${guide.guide_number}` : ""}`,
      coordsLine: situationReport.formattedCoordinates
        ? `GPS: ${situationReport.formattedCoordinates}`
        : null,
      zonesLine: parts.join(" · "),
    };
  }, [
    capturingSnapshot,
    isEn,
    zones,
    language,
    selectedWind,
    activeWindSpeedMs,
    substanceLabel,
    guide,
    situationReport.formattedCoordinates,
  ]);

  const handleCanvasSizeChange = useCallback(
    (nextSize: { width: number; height: number }) => {
      canvasSizeRef.current = nextSize;
    },
    []
  );

  const handleShareSituation = async () => {
    if (sharingBusy) return;
    setSharingBusy(true);
    showShareFeedback(null, 0);
    let imageUri: string | null = null;
    try {
      // Auto-center the map on the spill center and fit all safety zones cleanly inside the frame
      const { width, height } = canvasSizeRef.current;
      const effectiveViewportPx = Math.max(200, Math.min(width - 16, height - 108));
      const fitZoom = pickInitialZoom(maxZoneM, spillCenter.lat, effectiveViewportPx);
      const needsRecenter =
        Math.abs(viewCenter.lat - spillCenter.lat) > 1e-6 ||
        Math.abs(viewCenter.lon - spillCenter.lon) > 1e-6 ||
        Math.abs(zoom - fitZoom) > 0.05;

      setViewCenter({ lat: spillCenter.lat, lon: spillCenter.lon });
      setZoom(fitZoom);
      setCapturingSnapshot(true);

      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
      if (needsRecenter) {
        // Give satellite tiles & centered SVG rings a brief window to paint before capture
        await new Promise<void>((resolve) => setTimeout(resolve, 450));
      }
      imageUri = await captureZoneMapSnapshot(mapSnapshotRef);
    } finally {
      setCapturingSnapshot(false);
    }

    try {
      const adapters = createRuntimeShareAdapters();
      const outcome = await shareSituationReport(
        {
          report: situationReport,
          imageUri,
          language,
        },
        adapters
      );

      if (outcome.status === "dismissed") {
        // Never show a success message when the user cancels the share dialog
        showShareFeedback(null, 0);
      } else if (outcome.status === "shared-image-copied-text") {
        showShareFeedback(
          {
            tone: "info",
            text: isEn
              ? "Zone sketch shared; report text copied to clipboard to paste."
              : "Skica con je pripravljena za deljenje; besedilo poročila je kopirano v odložišče za prilepitev.",
          },
          6000
        );
      } else if (outcome.status === "copied-fallback") {
        showShareFeedback(
          {
            tone: "warning",
            text: isEn
              ? "System sharing unavailable — report copied to clipboard for SMS."
              : "Sistemsko deljenje ni na voljo — sporočilo je kopirano v odložišče za SMS.",
          },
          6000
        );
      } else if (outcome.status === "error") {
        showShareFeedback({ tone: "error", text: outcome.message }, 6000);
      }
    } finally {
      setSharingBusy(false);
    }
  };

  const handleCopySituation = async () => {
    const adapters = createRuntimeShareAdapters();
    const outcome = await copySituationReport(situationReport, adapters, language);
    if (outcome.status === "copied") {
      showShareFeedback(
        {
          tone: "success",
          text: isEn
            ? "Message copied to clipboard (ready for SMS)."
            : "Sporočilo kopirano v odložišče (pripravljeno za SMS).",
        },
        4500
      );
    } else {
      showShareFeedback({ tone: "error", text: outcome.message }, 6000);
    }
  };

  const handleCloseModal = () => {
    autoOpenedByTourRef.current = false;
    stopCompassWatch();
    showShareFeedback(null, 0);
    setActivePinPlacement(null);
    setFullscreenPinsOpen(false);
    setMapFullscreen(false);
    setModalOpen(false);
  };

  const waterMarkerCount = useMemo(
    () => tacticalMarkers.filter((m) => m.kind === "water").length,
    [tacticalMarkers]
  );

  const gpsChipLabel =
    gpsStatus === "locating"
      ? isEn
        ? "Locating GPS …"
        : "Iščem GPS …"
      : isManualCenter
        ? isEn
          ? "Manual center"
          : "Ročni center"
        : gpsStatus === "ready" && userGps
          ? `GPS${userGps.accuracyM ? ` ±${Math.round(userGps.accuracyM)} m` : ""}`
          : isEn
            ? "No GPS"
            : "Brez GPS";

  return (
    <>
      {/* Compact Launcher Card inside Tab 2 ("Zaščita & Razdalje") */}
      <View
        style={[
          styles.launcherCard,
          { backgroundColor: palette.surface, borderColor: palette.borderStrong },
        ]}
      >
        <View style={styles.launcherHeader}>
          <View style={styles.headerTitleWrap}>
            <MapIcon size={18} color={palette.accent} strokeWidth={2.5} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.accent }]}>
                {isEn ? "SATELLITE SAFETY ZONE SKETCH" : "SATELITSKA SKICA VARNOSTNIH CON"}
              </Text>
              <Text style={[styles.subtitle, { color: palette.textMuted }]}>
                {zones.sourceLabel}
              </Text>
            </View>
          </View>
        </View>

        {/* Compact 4-Zone Metric Preview Chips */}
        <View style={styles.previewChipsRow}>
          <View
            style={[
              styles.previewChip,
              { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
            ]}
          >
            <View style={[styles.dotSm, { backgroundColor: "#EF4444" }]} />
            <Text style={[styles.previewChipText, { color: palette.dangerText }]}>
              {formatDistanceMetric(zones.redRadiusM, language)}
            </Text>
          </View>
          <View
            style={[
              styles.previewChip,
              { backgroundColor: palette.warningBg, borderColor: palette.warningBorder },
            ]}
          >
            <View style={[styles.dotSm, { backgroundColor: "#F59E0B" }]} />
            <Text style={[styles.previewChipText, { color: palette.warningText }]}>
              {formatDistanceMetric(zones.yellowRadiusM, language)}
            </Text>
          </View>
          <View
            style={[
              styles.previewChip,
              { backgroundColor: palette.tihGreenBg, borderColor: palette.tihGreenBorder },
            ]}
          >
            <View style={[styles.dotSm, { backgroundColor: "#22C55E" }]} />
            <Text style={[styles.previewChipText, { color: palette.tihGreenText }]}>
              &gt;{formatDistanceMetric(zones.yellowRadiusM, language)}
            </Text>
          </View>
          {zones.evacuationRadiusM !== null && (
            <View
              style={[
                styles.previewChip,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.accent },
              ]}
            >
              <Text style={[styles.previewChipText, { color: palette.accent }]}>
                {isEn ? "Evac" : "Evak"} {formatDistanceMetric(zones.evacuationRadiusM, language)}
              </Text>
            </View>
          )}
        </View>

        <Pressable
          onPress={handleOpenModal}
          style={({ pressed }) => [
            styles.openMapBtn,
            {
              backgroundColor: palette.accent,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            isEn
              ? "Open satellite safety zone sketch"
              : "Odpri satelitsko skico varnostnih con"
          }
        >
          <MapIcon size={18} color={palette.accentText} strokeWidth={2.5} />
          <Text style={[styles.openMapBtnText, { color: palette.accentText }]}>
            {isEn ? "Open Satellite Zone Sketch" : "Odpri satelitsko skico con"}
          </Text>
        </Pressable>
      </View>

      {/* Full-Screen Interactive Satellite Zone Map Modal */}
      <Modal
        visible={modalOpen}
        animationType="fade"
        onRequestClose={handleCloseModal}
      >
        <SafeAreaView
          style={[styles.modalRoot, { backgroundColor: palette.background }]}
          edges={["top", "bottom"]}
        >
          {/* Top Modal Header */}
          <View
            style={[
              styles.modalHeader,
              {
                backgroundColor: palette.surface,
                borderBottomColor: palette.borderStrong,
              },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.modalTitle, { color: palette.textPrimary }]}
                numberOfLines={1}
              >
                {substanceLabel}
              </Text>
              <Text
                style={[styles.modalSubtitle, { color: palette.accent }]}
                numberOfLines={1}
              >
                {zones.sourceLabel} · {gpsChipLabel}
              </Text>
            </View>
            <View style={styles.modalHeaderBtns}>
              <Pressable
                onPress={() =>
                  setMapFullscreen((v) => {
                    if (v) setFullscreenPinsOpen(false);
                    return !v;
                  })
                }
                style={[
                  styles.modalHeaderIconBtn,
                  {
                    backgroundColor: mapFullscreen
                      ? palette.accent
                      : palette.surfaceElevated,
                    borderColor: mapFullscreen
                      ? palette.accent
                      : palette.borderStrong,
                  },
                ]}
                accessibilityRole="switch"
                accessibilityState={{ checked: mapFullscreen }}
                accessibilityLabel={
                  mapFullscreen
                    ? isEn
                      ? "Exit fullscreen map and show controls"
                      : "Izhod iz celozaslonskega zemljevida in prikaz kontrol"
                    : isEn
                      ? "Expand map to fullscreen"
                      : "Razširi zemljevid čez celoten zaslon"
                }
              >
                {mapFullscreen ? (
                  <Minimize2
                    size={18}
                    color={palette.accentText}
                    strokeWidth={2.5}
                  />
                ) : (
                  <Maximize2
                    size={18}
                    color={palette.textPrimary}
                    strokeWidth={2.5}
                  />
                )}
              </Pressable>
              <Pressable
                onPress={handleCloseModal}
                style={[
                  styles.modalCloseBtn,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.borderStrong,
                  },
                ]}
                accessibilityLabel={isEn ? "Close zone sketch" : "Zapri skico con"}
              >
                <X size={20} color={palette.textPrimary} strokeWidth={2.5} />
              </Pressable>
            </View>
          </View>

          {/* Main Full-Height Interactive Satellite Canvas (expands full-height in fullscreen mode) */}
          <View style={styles.mapFlexContainer}>
            <SatelliteZoneCanvas
              zones={zones}
              spillCenter={spillCenter}
              viewCenter={viewCenter}
              userGps={userGps}
              zoom={zoom}
              isDark={isDark}
              language={language}
              downwindDeg={selectedWind.downwindDeg}
              windSource={windSource}
              windSpeedMs={activeWindSpeedMs}
              compassActive={compassActive}
              windCardinal={isEn ? selectedWind.labelEn : selectedWind.label}
              userHeadingDeg={smoothedHeadingDeg}
              mapRotationDeg={
                capturingSnapshot
                  ? 0
                  : rotateMapWithCompass && smoothedHeadingDeg !== null
                    ? smoothedHeadingDeg
                    : 0
              }
              rotateMapWithCompass={rotateMapWithCompass}
              onToggleRotateMap={handleToggleRotateMap}
              sketchLocked={sketchLocked}
              onToggleSketchLock={handleToggleSketchLock}
              highlightSketchLock={
                tourActive &&
                tourStep?.targetId === "zone-tactical" &&
                !capturingSnapshot
              }
              tacticalMarkers={tacticalMarkers}
              activePinPlacement={activePinPlacement}
              onChangeView={handleChangeView}
              onTapMap={handleTapMap}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onSnapToMyGps={handleSnapToMyGps}
              onCenterOnSpill={handleCenterOnSpill}
              gpsLoading={gpsStatus === "locating"}
              snapshotRef={mapSnapshotRef}
              onCanvasSizeChange={handleCanvasSizeChange}
              snapshotBanner={snapshotBanner}
            />

            {/* Compact Floating Fullscreen Footer Controls & Tactical Pin Menu (excluded from PNG snapshot) */}
            {mapFullscreen && !capturingSnapshot && (
              <View style={styles.fullscreenFooterOverlay} pointerEvents="box-none">
                {fullscreenPinsOpen && (
                  <View
                    style={[
                      styles.fullscreenPinsMenu,
                      {
                        backgroundColor: "rgba(9, 13, 18, 0.94)",
                        borderColor: palette.borderStrong,
                      },
                    ]}
                  >
                    <View style={styles.fullscreenPinsMenuHeader}>
                      <Text style={styles.fullscreenPinsMenuTitle}>
                        {isEn ? "Tactical Markers" : "Taktične točke"}
                      </Text>
                      {tacticalMarkers.length > 0 && (
                        <Pressable
                          onPress={handleClearTacticalPins}
                          style={styles.clearPinsBtn}
                        >
                          <Trash2 size={12} color="#FCA5A5" strokeWidth={2.4} />
                          <Text style={styles.fullscreenClearText}>
                            {isEn ? "Clear all" : "Počisti"}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                    <View style={styles.tacticalPinsRow}>
                      {TACTICAL_MARKER_ORDER.map((kind) => {
                        const meta = TACTICAL_MARKER_META[kind];
                        const placed = tacticalMarkers.some((m) => m.kind === kind);
                        const isPlacing = activePinPlacement === kind;
                        const IconComp =
                          kind === "command"
                            ? Flag
                            : kind === "decon"
                              ? Shield
                              : Droplet;
                        return (
                          <Pressable
                            key={`fs-${kind}`}
                            onPress={() => {
                              handleSelectPinPlacement(kind);
                              setFullscreenPinsOpen(false);
                            }}
                            style={[
                              styles.tacticalPinBtn,
                              {
                                backgroundColor: isPlacing
                                  ? meta.fill
                                  : "rgba(18, 25, 35, 0.95)",
                                borderColor:
                                  isPlacing || placed
                                    ? meta.fill
                                    : "rgba(148, 163, 184, 0.4)",
                              },
                            ]}
                          >
                            <IconComp
                              size={14}
                              color={isPlacing ? "#FFFFFF" : meta.fill}
                              strokeWidth={2.5}
                            />
                            <Text
                              style={styles.fullscreenPinBtnText}
                              numberOfLines={1}
                              adjustsFontSizeToFit
                              minimumFontScale={0.78}
                            >
                              {kind === "water"
                                ? isEn
                                  ? waterMarkerCount > 0
                                    ? `Water (${waterMarkerCount})`
                                    : "Water"
                                  : waterMarkerCount > 0
                                    ? `Voda (${waterMarkerCount})`
                                    : "Vodni vir"
                                : `${placed ? "✓ " : ""}${
                                    isEn ? meta.shortEn : meta.shortSl
                                  }`}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}

                {activePinPlacement && (
                  <View
                    style={[
                      styles.fullscreenPinBar,
                      {
                        backgroundColor: "rgba(9, 13, 18, 0.92)",
                        borderColor: TACTICAL_MARKER_META[activePinPlacement].fill,
                      },
                    ]}
                  >
                    <Text style={styles.fullscreenPinBarText} numberOfLines={1}>
                      {activePinPlacement === "water"
                        ? isEn
                          ? `Water Sources (${waterMarkerCount})`
                          : `Vodni viri (${waterMarkerCount})`
                        : isEn
                          ? TACTICAL_MARKER_META[activePinPlacement].nameEn
                          : TACTICAL_MARKER_META[activePinPlacement].nameSl}
                    </Text>
                    <View style={styles.fullscreenPinBarActions}>
                      {activePinPlacement === "water" && waterMarkerCount > 0 && (
                        <Pressable
                          onPress={handleUndoLastWaterPin}
                          style={styles.fullscreenSmallBtn}
                        >
                          <Text style={styles.fullscreenSmallBtnText}>
                            {isEn ? "Undo" : "Razveljavi"}
                          </Text>
                        </Pressable>
                      )}
                      {activePinPlacement !== "water" &&
                        tacticalMarkers.some(
                          (m) => m.kind === activePinPlacement
                        ) && (
                          <Pressable
                            onPress={() =>
                              handleRemoveTacticalPin(activePinPlacement)
                            }
                            style={styles.fullscreenSmallBtn}
                          >
                            <Text style={styles.fullscreenSmallBtnText}>
                              {isEn ? "Remove" : "Odstrani"}
                            </Text>
                          </Pressable>
                        )}
                      <Pressable
                        onPress={() => setActivePinPlacement(null)}
                        style={[
                          styles.fullscreenSmallBtn,
                          { backgroundColor: palette.accent, borderColor: palette.accent },
                        ]}
                      >
                        <Text
                          style={[
                            styles.fullscreenSmallBtnText,
                            { color: palette.accentText },
                          ]}
                        >
                          {isEn ? "Done" : "Končaj"}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                )}

                <View style={styles.fullscreenBottomRow}>
                  <Pressable
                    onPress={() => setFullscreenPinsOpen((v) => !v)}
                    style={[
                      styles.showControlsPill,
                      {
                        backgroundColor:
                          fullscreenPinsOpen || activePinPlacement !== null
                            ? "rgba(37, 99, 235, 0.92)"
                            : "rgba(9, 13, 18, 0.9)",
                        borderColor:
                          fullscreenPinsOpen || activePinPlacement !== null
                            ? "#93C5FD"
                            : palette.borderStrong,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isEn
                        ? "Open tactical markers menu"
                        : "Odpri meni taktičnih točk"
                    }
                  >
                    <Flag
                      size={14}
                      color={
                        fullscreenPinsOpen || activePinPlacement !== null
                          ? "#FFFFFF"
                          : "#38BDF8"
                      }
                      strokeWidth={2.6}
                    />
                    <Text style={styles.showControlsPillText}>
                      {tacticalMarkers.length > 0
                        ? isEn
                          ? `Markers (${tacticalMarkers.length})`
                          : `Točke (${tacticalMarkers.length})`
                        : isEn
                          ? "Markers"
                          : "Taktične točke"}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setFullscreenPinsOpen(false);
                      setMapFullscreen(false);
                    }}
                    style={[
                      styles.showControlsPill,
                      {
                        backgroundColor: "rgba(9, 13, 18, 0.9)",
                        borderColor: palette.borderStrong,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isEn ? "Show map controls panel" : "Prikaži nadzorno ploščo"
                    }
                  >
                    <ChevronUp size={15} color="#FF8200" strokeWidth={2.8} />
                    <Text style={styles.showControlsPillText}>
                      {isEn ? "Controls" : "Kontrole"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>

          {/* Compact Bottom Tactical Panel (hidden when map is in fullscreen mode) */}
          {!mapFullscreen && (
          <View
            style={[
              styles.bottomPanel,
              {
                backgroundColor: palette.surface,
                borderTopColor: palette.borderStrong,
              },
            ]}
          >
            <ScrollView
              ref={bottomPanelScrollRef}
              style={styles.bottomPanelScroll}
              contentContainerStyle={styles.bottomPanelContent}
              keyboardShouldPersistTaps="handled"
            >
              {/* Firefighter Live GPS Status vs Spill Center */}
              {responderStatus ? (
                <View
                  style={[
                    styles.statusBanner,
                    {
                      backgroundColor: responderStatus.zoneBg,
                      borderColor: responderStatus.zoneBorder,
                    },
                  ]}
                >
                  <Navigation
                    size={15}
                    color={responderStatus.zoneColor}
                    strokeWidth={2.5}
                  />
                  <Text
                    style={[
                      styles.statusBannerText,
                      { color: responderStatus.zoneColor },
                    ]}
                  >
                    {isEn ? "Your GPS:" : "Vaš GPS:"}{" "}
                    {formatDistanceMetric(responderStatus.distanceM, language)} (
                    {responderStatus.cardinal}) · {responderStatus.zoneName}
                  </Text>
                </View>
              ) : gpsStatus === "denied" || gpsStatus === "unavailable" ? (
                <View
                  style={[
                    styles.infoHintBox,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.infoHintText, { color: palette.textSecondary }]}
                  >
                    {isEn
                      ? "GPS unavailable — drag the map and tap to place the spill center, or enter coordinates below."
                      : "GPS ni na voljo — povlecite karto in tapnite za postavitev centra izliva ali vnesite koordinate spodaj."}
                  </Text>
                </View>
              ) : null}

              {/* Compact 4-Zone Legend */}
              <View style={styles.compactLegendGrid}>
                <View style={styles.compactLegendItem}>
                  <View style={[styles.dotSm, { backgroundColor: "#EF4444" }]} />
                  <Text
                    style={[styles.compactLegendLabel, { color: palette.textMuted }]}
                  >
                    {isEn ? "Red:" : "Rdeča:"}
                  </Text>
                  <Text
                    style={[styles.compactLegendVal, { color: palette.dangerText }]}
                  >
                    {formatDistanceMetric(zones.redRadiusM, language)}
                  </Text>
                </View>
                <View style={styles.compactLegendItem}>
                  <View style={[styles.dotSm, { backgroundColor: "#F59E0B" }]} />
                  <Text
                    style={[styles.compactLegendLabel, { color: palette.textMuted }]}
                  >
                    {isEn ? "Yellow:" : "Rumena:"}
                  </Text>
                  <Text
                    style={[styles.compactLegendVal, { color: palette.warningText }]}
                  >
                    {formatDistanceMetric(zones.yellowRadiusM, language)}
                  </Text>
                </View>
                <View style={styles.compactLegendItem}>
                  <View style={[styles.dotSm, { backgroundColor: "#22C55E" }]} />
                  <Text
                    style={[styles.compactLegendLabel, { color: palette.textMuted }]}
                  >
                    {isEn ? "Green:" : "Zelena:"}
                  </Text>
                  <Text
                    style={[styles.compactLegendVal, { color: palette.tihGreenText }]}
                  >
                    &gt;{formatDistanceMetric(zones.yellowRadiusM, language)}
                  </Text>
                </View>
                {zones.evacuationRadiusM !== null && (
                  <View style={styles.compactLegendItem}>
                    <View
                      style={[
                        styles.dotSm,
                        {
                          backgroundColor: "transparent",
                          borderWidth: 2,
                          borderColor: "#FF8200",
                        },
                      ]}
                    />
                    <Text
                      style={[styles.compactLegendLabel, { color: palette.textMuted }]}
                    >
                      {isEn ? "Evac:" : "Evak:"}
                    </Text>
                    <Text
                      style={[styles.compactLegendVal, { color: palette.accent }]}
                    >
                      {formatDistanceMetric(zones.evacuationRadiusM, language)}
                    </Text>
                  </View>
                )}
              </View>

              {/* Glove-Friendly Share Situation & Copy Offline SMS Template Actions */}
              <View style={styles.shareActionsRow}>
                <Pressable
                  onPress={handleShareSituation}
                  disabled={sharingBusy}
                  style={({ pressed }) => [
                    styles.sharePrimaryBtn,
                    {
                      backgroundColor: palette.accent,
                      opacity: sharingBusy ? 0.7 : pressed ? 0.85 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isEn
                      ? "Share spill situation, coordinates, and zone sketch"
                      : "Deli situacijo, koordinate izliva in skico con"
                  }
                >
                  {sharingBusy ? (
                    <ActivityIndicator size="small" color={palette.accentText} />
                  ) : (
                    <Share2 size={17} color={palette.accentText} strokeWidth={2.5} />
                  )}
                  <Text
                    style={[
                      styles.sharePrimaryBtnText,
                      { color: palette.accentText },
                    ]}
                  >
                    {isEn ? "Share" : "Deli"}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleCopySituation}
                  style={({ pressed }) => [
                    styles.copySecondaryBtn,
                    {
                      backgroundColor: pressed
                        ? palette.surfacePressed
                        : palette.surfaceElevated,
                      borderColor: palette.borderStrong,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isEn
                      ? "Copy message to clipboard as SMS template"
                      : "Kopiraj sporočilo v odložišče kot predlogo za SMS"
                  }
                >
                  {shareFeedback?.tone === "success" ? (
                    <Check size={16} color={palette.tihGreenText} strokeWidth={2.6} />
                  ) : (
                    <Copy size={16} color={palette.textPrimary} strokeWidth={2.4} />
                  )}
                  <Text
                    style={[
                      styles.copySecondaryBtnText,
                      { color: palette.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {isEn ? "Copy message" : "Kopiraj sporočilo"}
                  </Text>
                </Pressable>
              </View>

              {shareFeedback && (
                <View
                  style={[
                    styles.shareFeedbackBox,
                    {
                      backgroundColor:
                        shareFeedback.tone === "success"
                          ? palette.tihGreenBg
                          : shareFeedback.tone === "warning"
                            ? palette.warningBg
                            : shareFeedback.tone === "error"
                              ? palette.dangerBg
                              : palette.infoBg,
                      borderColor:
                        shareFeedback.tone === "success"
                          ? palette.tihGreenBorder
                          : shareFeedback.tone === "warning"
                            ? palette.warningBorder
                            : shareFeedback.tone === "error"
                              ? palette.dangerBorder
                              : palette.infoBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.shareFeedbackText,
                      {
                        color:
                          shareFeedback.tone === "success"
                            ? palette.tihGreenText
                            : shareFeedback.tone === "warning"
                              ? palette.warningText
                              : shareFeedback.tone === "error"
                                ? palette.dangerText
                                : palette.infoText,
                      },
                    ]}
                  >
                    {shareFeedback.text}
                  </Text>
                </View>
              )}

              {/* Spill vs Tank Fire Toggle */}
              {zones.hasFireScenario && (
                <View style={styles.scenarioRow}>
                  <Pressable
                    onPress={() => setScenario("spill")}
                    style={[
                      styles.scenarioBtn,
                      {
                        backgroundColor:
                          scenario === "spill"
                            ? palette.accent
                            : palette.surfaceElevated,
                        borderColor:
                          scenario === "spill" ? palette.accent : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.scenarioText,
                        {
                          color:
                            scenario === "spill"
                              ? palette.accentText
                              : palette.textPrimary,
                        },
                      ]}
                    >
                      {greenDistances.length > 0
                        ? isEn
                          ? "Spill (TIH)"
                          : "Razlitje (TIH)"
                        : isEn
                          ? "Spill / Leak"
                          : "Razlitje / Uhajanje"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setScenario("fire")}
                    style={[
                      styles.scenarioBtn,
                      {
                        backgroundColor:
                          scenario === "fire"
                            ? palette.dangerSolid
                            : palette.surfaceElevated,
                        borderColor:
                          scenario === "fire"
                            ? palette.dangerBorder
                            : palette.border,
                      },
                    ]}
                  >
                    <Flame
                      size={14}
                      color={scenario === "fire" ? "#FFFFFF" : palette.dangerText}
                      strokeWidth={2.5}
                    />
                    <Text
                      style={[
                        styles.scenarioText,
                        {
                          color:
                            scenario === "fire" ? "#FFFFFF" : palette.textPrimary,
                        },
                      ]}
                    >
                      {isEn ? "Tank Fire" : "Požar cisterne"}
                    </Text>
                  </Pressable>
                </View>
              )}

              {/* Wind Direction Controls (Weather Auto-Fetch + Offline Compass + Manual Chips) */}
              {zones.evacuationRadiusM !== null && (
                <WalkthroughSpotlight
                  targetId="zone-wind"
                  scrollToY={scrollBottomPanelToY}
                  scrollOffsetTop={16}
                  borderRadius={12}
                  badgeLabelSl="VETER"
                  badgeLabelEn="WIND"
                >
                <View
                  style={[
                    styles.windSection,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  {/* Quick Auto Wind (Online) & Compass (100% Offline) Action Buttons */}
                  <View style={styles.windActionsRow}>
                    <Pressable
                      onPress={handleFetchWeatherWind}
                      disabled={windLoading}
                      style={({ pressed }) => [
                        styles.windActionBtn,
                        {
                          backgroundColor:
                            windSource === "weather" && weatherWind
                              ? palette.infoBg
                              : palette.surface,
                          borderColor:
                            windSource === "weather" && weatherWind
                              ? palette.infoBorder
                              : palette.borderStrong,
                          opacity: windLoading ? 0.7 : pressed ? 0.85 : 1,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isEn
                          ? "Fetch current wind speed and direction from weather service (requires internet)"
                          : "Pridobi trenutno hitrost in smer vetra iz vremenske storitve (zahteva internet)"
                      }
                    >
                      {windLoading ? (
                        <ActivityIndicator size="small" color={palette.accent} />
                      ) : (
                        <Wind
                          size={15}
                          color={
                            windSource === "weather" && weatherWind
                              ? palette.infoText
                              : palette.accent
                          }
                          strokeWidth={2.5}
                        />
                      )}
                      <Text
                        style={[
                          styles.windActionText,
                          {
                            color:
                              windSource === "weather" && weatherWind
                                ? palette.infoText
                                : palette.textPrimary,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {isEn ? "Fetch Wind" : "Pridobi veter"}
                      </Text>
                      <Wifi
                        size={12}
                        color={palette.textMuted}
                        strokeWidth={2.3}
                      />
                    </Pressable>

                    <Pressable
                      onPress={handleToggleCompass}
                      style={({ pressed }) => [
                        styles.windActionBtn,
                        {
                          backgroundColor:
                            compassActive || windSource === "compass"
                              ? palette.accent
                              : palette.surface,
                          borderColor:
                            compassActive || windSource === "compass"
                              ? palette.accent
                              : palette.borderStrong,
                          opacity: pressed ? 0.85 : 1,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isEn
                          ? "Set downwind direction using phone compass (works offline)"
                          : "Nastavi smer zavetrja s kompasom telefona (deluje offline)"
                      }
                    >
                      <Compass
                        size={15}
                        color={
                          compassActive || windSource === "compass"
                            ? palette.accentText
                            : palette.accent
                        }
                        strokeWidth={2.5}
                      />
                      <Text
                        style={[
                          styles.windActionText,
                          {
                            color:
                              compassActive || windSource === "compass"
                                ? palette.accentText
                                : palette.textPrimary,
                          },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.82}
                      >
                        {compassActive
                          ? isEn
                            ? "Stop Aiming"
                            : "Ustavi usmerjanje"
                          : isEn
                            ? "Wind via Compass"
                            : "Veter s kompasom"}
                      </Text>
                    </Pressable>
                  </View>

                  {/* Explicit Connectivity Note */}
                  <Text
                    style={[styles.windConnectivityNote, { color: palette.textMuted }]}
                  >
                    {isEn
                      ? "Live weather wind requires an internet connection · Setting wind direction via phone compass & manual selection work 100% offline."
                      : "Samodejna pridobitev vetra (vreme) zahteva internet · Določitev smeri vetra s kompasom telefona in ročna izbira delujeta 100 % offline."}
                  </Text>

                  {/* Live Compass Aiming & One-Tap Lock Banner */}
                  {compassActive && (
                    <View
                      style={[
                        styles.compassPanel,
                        {
                          backgroundColor: palette.warningBg,
                          borderColor: palette.accent,
                        },
                      ]}
                    >
                      <View style={styles.compassPanelTop}>
                        <Compass
                          size={16}
                          color={palette.accent}
                          strokeWidth={2.5}
                        />
                        <Text
                          style={[
                            styles.compassPromptText,
                            { color: palette.warningText },
                          ]}
                        >
                          {compassHeading
                            ? isEn
                              ? `Point phone downwind (cloud/smoke drift): ${compassHeading.cardinalEn} (${compassHeading.degrees}°)`
                              : `Usmerite telefon v smer širjenja oblaka/dima: ${compassHeading.cardinalSl} (${compassHeading.degrees}°)`
                            : isEn
                              ? "Reading phone compass sensor (offline)..."
                              : "Branje senzorja kompasa (offline)..."}
                        </Text>
                      </View>
                      <View style={styles.compassBtnRow}>
                        <Pressable
                          onPress={handleLockCompassDirection}
                          style={({ pressed }) => [
                            styles.compassLockBtn,
                            {
                              backgroundColor: palette.accent,
                              opacity: pressed ? 0.85 : 1,
                            },
                          ]}
                          accessibilityRole="button"
                        >
                          <Lock
                            size={14}
                            color={palette.accentText}
                            strokeWidth={2.6}
                          />
                          <Text
                            style={[
                              styles.compassLockBtnText,
                              { color: palette.accentText },
                            ]}
                          >
                            {isEn ? "Lock Direction" : "Zakleni smer"}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={stopCompassWatch}
                          style={[
                            styles.compassCancelBtn,
                            {
                              backgroundColor: palette.surface,
                              borderColor: palette.borderStrong,
                            },
                          ]}
                          accessibilityRole="button"
                        >
                          <Text
                            style={[
                              styles.compassCancelBtnText,
                              { color: palette.textPrimary },
                            ]}
                          >
                            {isEn ? "Cancel" : "Prekliči"}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  )}

                  {/* Active Weather / Compass Reading Summary */}
                  {!compassActive &&
                    windSource === "weather" &&
                    weatherWind && (
                      <View
                        style={[
                          styles.windReadingBox,
                          {
                            backgroundColor: palette.infoBg,
                            borderColor: palette.infoBorder,
                          },
                        ]}
                      >
                        <Wind
                          size={14}
                          color={palette.infoText}
                          strokeWidth={2.4}
                        />
                        <Text
                          style={[
                            styles.windReadingText,
                            { color: palette.infoText },
                          ]}
                        >
                          {isEn
                            ? `Weather (${weatherWind.source}): ${formatWindSpeed(weatherWind.speedMs, "en")} · Downwind ${degToCardinal(weatherWind.downwindDeg, "en")} (${weatherWind.downwindDeg}°) · From ${degToCardinal(weatherWind.windFromDeg, "en")} (${weatherWind.windFromDeg}°)`
                            : `Vreme (${weatherWind.source}): ${formatWindSpeed(weatherWind.speedMs, "sl")} · Zavetrje ${degToCardinal(weatherWind.downwindDeg, "sl")} (${weatherWind.downwindDeg}°) · Veter iz ${degToCardinal(weatherWind.windFromDeg, "sl")} (${weatherWind.windFromDeg}°)`}
                        </Text>
                      </View>
                    )}

                  {!compassActive &&
                    windSource === "compass" &&
                    customDownwindDeg !== null && (
                      <View
                        style={[
                          styles.windReadingBox,
                          {
                            backgroundColor: palette.tihGreenBg,
                            borderColor: palette.tihGreenBorder,
                          },
                        ]}
                      >
                        <Compass
                          size={14}
                          color={palette.tihGreenText}
                          strokeWidth={2.4}
                        />
                        <Text
                          style={[
                            styles.windReadingText,
                            { color: palette.tihGreenText },
                          ]}
                        >
                          {isEn
                            ? `Compass locked (offline): Downwind ${degToCardinal(customDownwindDeg, "en")} (${customDownwindDeg}°)`
                            : `Kompas zaklenjen (offline): Zavetrje ${degToCardinal(customDownwindDeg, "sl")} (${customDownwindDeg}°)`}
                        </Text>
                      </View>
                    )}

                  {/* Offline / Sensor Warning Notice */}
                  {windNotice && (
                    <View
                      style={[
                        styles.windReadingBox,
                        {
                          backgroundColor:
                            windNotice.tone === "error"
                              ? palette.dangerBg
                              : palette.warningBg,
                          borderColor:
                            windNotice.tone === "error"
                              ? palette.dangerBorder
                              : palette.warningBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.windReadingText,
                          {
                            color:
                              windNotice.tone === "error"
                                ? palette.dangerText
                                : palette.warningText,
                          },
                        ]}
                      >
                        {windNotice.text}
                      </Text>
                    </View>
                  )}

                  {/* Manual Wind Direction Chips (Always Available: 360°, S–SZ) */}
                  <View style={styles.windRow}>
                    <Wind size={14} color={palette.accent} strokeWidth={2.4} />
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.windChipsRow}
                    >
                      {WIND_OPTIONS.map((opt) => {
                        const active =
                          selectedWind.downwindDeg === null
                            ? opt.id === "none"
                            : opt.id === selectedWind.id;
                        return (
                          <Pressable
                            key={opt.id}
                            onPress={() => handleSelectManualWind(opt.id)}
                            style={[
                              styles.windChip,
                              {
                                backgroundColor: active
                                  ? palette.accent
                                  : palette.surface,
                                borderColor: active
                                  ? palette.accent
                                  : palette.borderStrong,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.windChipText,
                                {
                                  color: active
                                    ? palette.accentText
                                    : palette.textPrimary,
                                },
                              ]}
                            >
                              {isEn ? opt.labelEn : opt.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>
                </View>
                </WalkthroughSpotlight>
              )}

              {/* Tactical Pins Section (Command Post, Decontamination, Hydrant / Water) */}
              <WalkthroughSpotlight
                targetId="zone-tactical"
                scrollToY={scrollBottomPanelToY}
                scrollOffsetTop={16}
                borderRadius={12}
                badgeLabelSl="TAKTIČNE TOČKE"
                badgeLabelEn="TACTICAL PINS"
              >
              <View
                style={[
                  styles.tacticalPinsSection,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.border,
                  },
                ]}
              >
                <View style={styles.tacticalPinsHeader}>
                  <View style={styles.toolsToggleLeft}>
                    <Flag size={13} color={palette.accent} strokeWidth={2.5} />
                    <Text
                      style={[
                        styles.tacticalPinsHeading,
                        { color: palette.textSecondary },
                      ]}
                    >
                      {isEn ? "Tactical Markers" : "Taktične točke"}
                    </Text>
                  </View>
                  {tacticalMarkers.length > 0 && (
                    <Pressable
                      onPress={handleClearTacticalPins}
                      style={styles.clearPinsBtn}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isEn ? "Clear all tactical markers" : "Počisti vse taktične točke"
                      }
                    >
                      <Trash2 size={12} color={palette.dangerText} strokeWidth={2.4} />
                      <Text
                        style={[
                          styles.clearPinsText,
                          { color: palette.dangerText },
                        ]}
                      >
                        {isEn ? "Clear" : "Počisti"}
                      </Text>
                    </Pressable>
                  )}
                </View>

                <View style={styles.tacticalPinsRow}>
                  {TACTICAL_MARKER_ORDER.map((kind) => {
                    const meta = TACTICAL_MARKER_META[kind];
                    const placed = tacticalMarkers.some((m) => m.kind === kind);
                    const isPlacing = activePinPlacement === kind;
                    const IconComp =
                      kind === "command"
                        ? Flag
                        : kind === "decon"
                          ? Shield
                          : Droplet;
                    return (
                      <Pressable
                        key={kind}
                        onPress={() => handleSelectPinPlacement(kind)}
                        style={({ pressed }) => [
                          styles.tacticalPinBtn,
                          {
                            backgroundColor: isPlacing
                              ? meta.fill
                              : placed
                                ? palette.surface
                                : palette.surface,
                            borderColor:
                              isPlacing || placed
                                ? meta.fill
                                : palette.borderStrong,
                            opacity: pressed ? 0.85 : 1,
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={isEn ? meta.nameEn : meta.nameSl}
                      >
                        <IconComp
                          size={14}
                          color={isPlacing ? "#FFFFFF" : meta.fill}
                          strokeWidth={2.5}
                        />
                        <Text
                          style={[
                            styles.tacticalPinBtnText,
                            {
                              color: isPlacing
                                ? "#FFFFFF"
                                : palette.textPrimary,
                            },
                          ]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.8}
                        >
                          {kind === "water"
                            ? isEn
                              ? waterMarkerCount > 0
                                ? `Water (${waterMarkerCount})`
                                : "Water Source"
                              : waterMarkerCount > 0
                                ? `Vodni vir (${waterMarkerCount})`
                                : "Vodni vir"
                            : `${placed ? "✓ " : ""}${
                                isEn ? meta.shortEn : meta.shortSl
                              }`}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {activePinPlacement && (
                  <View
                    style={[
                      styles.pinPlacementBanner,
                      {
                        backgroundColor: palette.infoBg,
                        borderColor: palette.infoBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pinPlacementText,
                        { color: palette.infoText },
                      ]}
                    >
                      {activePinPlacement === "water"
                        ? isEn
                          ? `Tap the map to add water sources (${waterMarkerCount} placed — tap multiple times).`
                          : `Tapnite karto za dodajanje vodnih virov (${waterMarkerCount} označenih — lahko dodate več zapored).`
                        : isEn
                          ? `Tap the map to place ${TACTICAL_MARKER_META[activePinPlacement].nameEn}.`
                          : `Tapnite karto za postavitev: ${TACTICAL_MARKER_META[activePinPlacement].nameSl}.`}
                    </Text>
                    <View style={styles.pinPlacementActions}>
                      {activePinPlacement === "water" && waterMarkerCount > 0 && (
                        <Pressable
                          onPress={handleUndoLastWaterPin}
                          style={[
                            styles.pinBannerActionBtn,
                            {
                              backgroundColor: palette.surface,
                              borderColor: palette.borderStrong,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.pinBannerActionText,
                              { color: palette.textPrimary },
                            ]}
                          >
                            {isEn ? "Undo last" : "Odstrani zadnjega"}
                          </Text>
                        </Pressable>
                      )}
                      {tacticalMarkers.some(
                        (m) => m.kind === activePinPlacement
                      ) && (
                        <Pressable
                          onPress={() =>
                            handleRemoveTacticalPin(activePinPlacement)
                          }
                          style={[
                            styles.pinBannerActionBtn,
                            {
                              backgroundColor: palette.dangerBg,
                              borderColor: palette.dangerBorder,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.pinBannerActionText,
                              { color: palette.dangerText },
                            ]}
                          >
                            {activePinPlacement === "water"
                              ? isEn
                                ? "Clear water"
                                : "Počisti vire"
                              : isEn
                                ? "Remove"
                                : "Odstrani"}
                          </Text>
                        </Pressable>
                      )}
                      <Pressable
                        onPress={() => setActivePinPlacement(null)}
                        style={[
                          styles.pinBannerActionBtn,
                          {
                            backgroundColor:
                              activePinPlacement === "water"
                                ? palette.accent
                                : palette.surface,
                            borderColor:
                              activePinPlacement === "water"
                                ? palette.accent
                                : palette.borderStrong,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.pinBannerActionText,
                            {
                              color:
                                activePinPlacement === "water"
                                  ? palette.accentText
                                  : palette.textPrimary,
                            },
                          ]}
                        >
                          {activePinPlacement === "water"
                            ? isEn
                              ? "Done"
                              : "Končaj"
                            : isEn
                              ? "Cancel"
                              : "Prekliči"}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
              </WalkthroughSpotlight>

              {/* Collapsible Precision Center Controls (Directional Nudges + Manual Lat/Lon) */}
              <Pressable
                onPress={() => setToolsExpanded((v) => !v)}
                style={[
                  styles.toolsToggleBtn,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.border,
                  },
                ]}
              >
                <View style={styles.toolsToggleLeft}>
                  <SlidersHorizontal
                    size={14}
                    color={palette.accent}
                    strokeWidth={2.4}
                  />
                  <Text
                    style={[
                      styles.toolsToggleText,
                      { color: palette.textPrimary },
                    ]}
                  >
                    {isEn
                      ? "Fine Center Nudge / Coordinates"
                      : "Natančen premik centra / Koordinate"}
                  </Text>
                </View>
                {toolsExpanded ? (
                  <ChevronDown size={16} color={palette.textSecondary} />
                ) : (
                  <ChevronUp size={16} color={palette.textSecondary} />
                )}
              </Pressable>

              {toolsExpanded && (
                <View style={styles.expandedToolsWrap}>
                  {/* Directional Nudge Pad */}
                  <View style={styles.nudgeRow}>
                    <View style={styles.nudgeButtons}>
                      <Pressable
                        onPress={() => handleNudge(0, nudgeStepM)}
                        style={[
                          styles.nudgeBtn,
                          {
                            backgroundColor: palette.surfaceElevated,
                            borderColor: palette.borderStrong,
                          },
                        ]}
                      >
                        <ArrowUp
                          size={15}
                          color={palette.textPrimary}
                          strokeWidth={2.5}
                        />
                        <Text
                          style={[
                            styles.nudgeBtnText,
                            { color: palette.textPrimary },
                          ]}
                        >
                          {isEn ? "N" : "S"}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleNudge(0, -nudgeStepM)}
                        style={[
                          styles.nudgeBtn,
                          {
                            backgroundColor: palette.surfaceElevated,
                            borderColor: palette.borderStrong,
                          },
                        ]}
                      >
                        <ArrowDown
                          size={15}
                          color={palette.textPrimary}
                          strokeWidth={2.5}
                        />
                        <Text
                          style={[
                            styles.nudgeBtnText,
                            { color: palette.textPrimary },
                          ]}
                        >
                          {isEn ? "S" : "J"}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleNudge(-nudgeStepM, 0)}
                        style={[
                          styles.nudgeBtn,
                          {
                            backgroundColor: palette.surfaceElevated,
                            borderColor: palette.borderStrong,
                          },
                        ]}
                      >
                        <ArrowLeft
                          size={15}
                          color={palette.textPrimary}
                          strokeWidth={2.5}
                        />
                        <Text
                          style={[
                            styles.nudgeBtnText,
                            { color: palette.textPrimary },
                          ]}
                        >
                          {isEn ? "W" : "Z"}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleNudge(nudgeStepM, 0)}
                        style={[
                          styles.nudgeBtn,
                          {
                            backgroundColor: palette.surfaceElevated,
                            borderColor: palette.borderStrong,
                          },
                        ]}
                      >
                        <ArrowRight
                          size={15}
                          color={palette.textPrimary}
                          strokeWidth={2.5}
                        />
                        <Text
                          style={[
                            styles.nudgeBtnText,
                            { color: palette.textPrimary },
                          ]}
                        >
                          {isEn ? "E" : "V"}
                        </Text>
                      </Pressable>
                    </View>

                    <View style={styles.stepRow}>
                      {NUDGE_STEPS.map((step) => {
                        const active = nudgeStepM === step;
                        return (
                          <Pressable
                            key={step}
                            onPress={() => setNudgeStepM(step)}
                            style={[
                              styles.stepChip,
                              {
                                backgroundColor: active
                                  ? palette.accent
                                  : palette.surfaceElevated,
                                borderColor: active
                                  ? palette.accent
                                  : palette.border,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.stepChipText,
                                {
                                  color: active
                                    ? palette.accentText
                                    : palette.textSecondary,
                                },
                              ]}
                            >
                              {step}m
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  {/* Manual Coordinate Inputs (e.g. from dispatch) */}
                  <View style={styles.coordInputsRow}>
                    <TextInput
                      value={latInput}
                      onChangeText={setLatInput}
                      placeholder={isEn ? "Latitude (46.0569)" : "Širina (46.0569)"}
                      placeholderTextColor={palette.textMuted}
                      keyboardType="numbers-and-punctuation"
                      style={[
                        styles.coordInput,
                        {
                          backgroundColor: palette.background,
                          borderColor: palette.borderStrong,
                          color: palette.textPrimary,
                        },
                      ]}
                    />
                    <TextInput
                      value={lonInput}
                      onChangeText={setLonInput}
                      placeholder={isEn ? "Longitude (14.5058)" : "Dolžina (14.5058)"}
                      placeholderTextColor={palette.textMuted}
                      keyboardType="numbers-and-punctuation"
                      style={[
                        styles.coordInput,
                        {
                          backgroundColor: palette.background,
                          borderColor: palette.borderStrong,
                          color: palette.textPrimary,
                        },
                      ]}
                    />
                  </View>
                  {coordError && (
                    <Text
                      style={[styles.coordErrText, { color: palette.dangerText }]}
                    >
                      {coordError}
                    </Text>
                  )}
                  <Pressable
                    onPress={handleApplyManualCoords}
                    style={[
                      styles.applyCoordBtn,
                      { backgroundColor: palette.accent },
                    ]}
                  >
                    <Text
                      style={[
                        styles.applyCoordText,
                        { color: palette.accentText },
                      ]}
                    >
                      {isEn
                        ? "Set Center to Coordinates"
                        : "Nastavi center na koordinate"}
                    </Text>
                  </Pressable>
                </View>
              )}
            </ScrollView>
          </View>
          )}
          {modalOpen && !capturingSnapshot && (
            <WalkthroughCoachCard insideModal />
          )}
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  launcherCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 13,
    gap: 10,
  },
  launcherHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  title: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: "700",
  },
  previewChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  previewChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  previewChipText: {
    fontSize: 12,
    fontWeight: "900",
  },
  dotSm: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  openMapBtn: {
    minHeight: 48,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 14,
  },
  openMapBtnText: {
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.2,
  },
  modalRoot: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1.5,
    gap: 10,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: "900",
  },
  modalSubtitle: {
    fontSize: 11,
    fontWeight: "800",
  },
  modalHeaderBtns: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  modalHeaderIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  modalCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  mapFlexContainer: {
    flex: 1,
    minHeight: 280,
    position: "relative",
  },
  fullscreenFooterOverlay: {
    position: "absolute",
    left: 12,
    right: 64,
    bottom: 12,
    alignItems: "center",
    gap: 8,
  },
  fullscreenPinsMenu: {
    alignSelf: "stretch",
    borderRadius: 12,
    borderWidth: 1.4,
    padding: 10,
    gap: 8,
  },
  fullscreenPinsMenuHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  fullscreenPinsMenuTitle: {
    color: "#CBD5E1",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  fullscreenClearText: {
    color: "#FCA5A5",
    fontSize: 11,
    fontWeight: "800",
  },
  fullscreenPinBtnText: {
    color: "#F8FAFC",
    fontSize: 12,
    fontWeight: "900",
  },
  fullscreenBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  fullscreenPinBar: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  fullscreenPinBarText: {
    flex: 1,
    color: "#F8FAFC",
    fontSize: 12,
    fontWeight: "900",
  },
  fullscreenPinBarActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  fullscreenSmallBtn: {
    minHeight: 30,
    borderRadius: 7,
    borderWidth: 1.2,
    borderColor: "rgba(148, 163, 184, 0.5)",
    backgroundColor: "rgba(30, 41, 59, 0.9)",
    paddingHorizontal: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  fullscreenSmallBtnText: {
    color: "#F8FAFC",
    fontSize: 11,
    fontWeight: "900",
  },
  showControlsPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1.4,
    paddingHorizontal: 14,
  },
  showControlsPillText: {
    color: "#F8FAFC",
    fontSize: 12,
    fontWeight: "900",
  },
  canvasWrap: {
    flex: 1,
    width: "100%",
    overflow: "hidden",
    position: "relative",
  },
  overlayTopLeft: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 60,
  },
  hintPill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(9, 13, 18, 0.78)",
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  hintPillText: {
    color: "#F8FAFC",
    fontSize: 11,
    fontWeight: "700",
  },
  overlayTopRight: {
    position: "absolute",
    top: 10,
    right: 10,
    alignItems: "flex-end",
    gap: 6,
  },
  compassBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  compassText: {
    color: "#F8FAFC",
    fontSize: 11,
    fontWeight: "900",
  },
  overlayBottomLeft: {
    position: "absolute",
    bottom: 10,
    left: 10,
    gap: 4,
  },
  overlayBottomRight: {
    position: "absolute",
    bottom: 10,
    right: 10,
    gap: 7,
  },
  zoomBtn: {
    width: 44,
    height: 44,
    borderRadius: 11,
    borderWidth: 1.2,
    alignItems: "center",
    justifyContent: "center",
  },
  scaleBox: {
    backgroundColor: "rgba(9, 13, 18, 0.8)",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 4,
    alignItems: "flex-start",
    gap: 2,
  },
  scaleBarLine: {
    height: 3,
    backgroundColor: "#F8FAFC",
    borderRadius: 2,
  },
  scaleLabel: {
    color: "#F8FAFC",
    fontSize: 10,
    fontWeight: "800",
  },
  offlineBadge: {
    backgroundColor: "rgba(9, 13, 18, 0.82)",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  offlineBadgeText: {
    color: "#FDE68A",
    fontSize: 10,
    fontWeight: "800",
  },
  attributionBadge: {
    backgroundColor: "rgba(9, 13, 18, 0.72)",
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  attributionText: {
    color: "#CBD5E1",
    fontSize: 9,
    fontWeight: "700",
  },
  bottomPanel: {
    borderTopWidth: 1.5,
    maxHeight: "42%",
  },
  bottomPanelScroll: {
    width: "100%",
  },
  bottomPanelContent: {
    padding: 12,
    gap: 9,
  },
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 9,
    borderWidth: 1.5,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  statusBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "800",
  },
  infoHintBox: {
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  infoHintText: {
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 16,
  },
  compactLegendGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    rowGap: 6,
  },
  compactLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  compactLegendLabel: {
    fontSize: 11,
    fontWeight: "700",
  },
  compactLegendVal: {
    fontSize: 12,
    fontWeight: "900",
  },
  scenarioRow: {
    flexDirection: "row",
    gap: 8,
  },
  scenarioBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 9,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 8,
  },
  scenarioText: {
    fontSize: 12,
    fontWeight: "800",
  },
  windSection: {
    borderRadius: 10,
    borderWidth: 1.2,
    padding: 9,
    gap: 7,
  },
  windActionsRow: {
    flexDirection: "row",
    gap: 8,
  },
  windActionBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 9,
    borderWidth: 1.4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
  },
  windActionText: {
    fontSize: 12,
    fontWeight: "900",
  },
  windConnectivityNote: {
    fontSize: 10.5,
    fontWeight: "600",
    lineHeight: 14,
  },
  compassPanel: {
    borderRadius: 9,
    borderWidth: 1.5,
    padding: 9,
    gap: 8,
  },
  compassPanelTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  compassPromptText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16,
  },
  compassBtnRow: {
    flexDirection: "row",
    gap: 8,
  },
  compassLockBtn: {
    flex: 1.4,
    minHeight: 38,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
  },
  compassLockBtnText: {
    fontSize: 12,
    fontWeight: "900",
  },
  compassCancelBtn: {
    flex: 0.9,
    minHeight: 38,
    borderRadius: 8,
    borderWidth: 1.2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  compassCancelBtnText: {
    fontSize: 12,
    fontWeight: "800",
  },
  windReadingBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 8,
    borderWidth: 1.2,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  windReadingText: {
    flex: 1,
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 15,
  },
  windRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  windChipsRow: {
    gap: 6,
  },
  windChip: {
    minWidth: 38,
    minHeight: 34,
    borderRadius: 8,
    borderWidth: 1.2,
    paddingHorizontal: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  windChipText: {
    fontSize: 11,
    fontWeight: "900",
  },
  toolsToggleBtn: {
    minHeight: 40,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  toolsToggleLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  toolsToggleText: {
    fontSize: 12,
    fontWeight: "800",
  },
  tacticalPinsSection: {
    borderRadius: 10,
    borderWidth: 1.2,
    padding: 9,
    gap: 7,
  },
  tacticalPinsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  tacticalPinsHeading: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  clearPinsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  clearPinsText: {
    fontSize: 11,
    fontWeight: "800",
  },
  tacticalPinsRow: {
    flexDirection: "row",
    gap: 7,
  },
  tacticalPinBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 9,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 8,
  },
  tacticalPinBtnText: {
    fontSize: 12,
    fontWeight: "900",
  },
  pinPlacementBanner: {
    borderRadius: 8,
    borderWidth: 1.2,
    padding: 8,
    gap: 7,
  },
  pinPlacementText: {
    fontSize: 11.5,
    fontWeight: "800",
    lineHeight: 16,
  },
  pinPlacementActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },
  pinBannerActionBtn: {
    minHeight: 32,
    borderRadius: 7,
    borderWidth: 1.2,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  pinBannerActionText: {
    fontSize: 11.5,
    fontWeight: "800",
  },
  expandedToolsWrap: {
    gap: 8,
    paddingTop: 2,
  },
  nudgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  nudgeButtons: {
    flexDirection: "row",
    gap: 6,
  },
  nudgeBtn: {
    minWidth: 44,
    minHeight: 40,
    borderRadius: 9,
    borderWidth: 1.2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 7,
  },
  nudgeBtnText: {
    fontSize: 12,
    fontWeight: "900",
  },
  stepRow: {
    flexDirection: "row",
    gap: 4,
  },
  stepChip: {
    minHeight: 34,
    borderRadius: 7,
    borderWidth: 1,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  stepChipText: {
    fontSize: 11,
    fontWeight: "800",
  },
  coordInputsRow: {
    flexDirection: "row",
    gap: 8,
  },
  coordInput: {
    flex: 1,
    minHeight: 42,
    borderRadius: 8,
    borderWidth: 1.2,
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: "700",
  },
  coordErrText: {
    fontSize: 11,
    fontWeight: "700",
  },
  applyCoordBtn: {
    minHeight: 42,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  applyCoordText: {
    fontSize: 13,
    fontWeight: "900",
  },
  shareActionsRow: {
    flexDirection: "row",
    gap: 8,
  },
  sharePrimaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 12,
  },
  sharePrimaryBtnText: {
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.2,
  },
  copySecondaryBtn: {
    flex: 1.25,
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 10,
  },
  copySecondaryBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
  shareFeedbackBox: {
    borderRadius: 9,
    borderWidth: 1.2,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  shareFeedbackText: {
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16,
  },
  snapshotBanner: {
    position: "absolute",
    top: 8,
    left: 8,
    right: 60,
    backgroundColor: "rgba(9, 13, 18, 0.88)",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 130, 0, 0.65)",
    paddingHorizontal: 9,
    paddingVertical: 6,
    gap: 2,
  },
  snapshotBannerTitle: {
    color: "#F8FAFC",
    fontSize: 11,
    fontWeight: "900",
  },
  snapshotBannerMeta: {
    color: "#FF8200",
    fontSize: 10,
    fontWeight: "800",
  },
  snapshotBannerZones: {
    color: "#E2E8F0",
    fontSize: 10,
    fontWeight: "700",
    lineHeight: 14,
  },
});
