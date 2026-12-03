import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  GestureResponderEvent,
  Image,
  LayoutChangeEvent,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Location from "expo-location";
import Svg, {
  Circle,
  Line,
  Path,
  Text as SvgText,
} from "react-native-svg";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  Crosshair,
  Flame,
  LocateFixed,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Minus,
  Navigation,
  Plus,
  Radar,
  SlidersHorizontal,
  Wind,
  X,
} from "lucide-react-native";
import { useTheme } from "../theme/ThemeContext";
import { ErgGreenDistance, ErgGuide } from "../types/models";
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
  guide: ErgGuide | null;
  greenDistances: ErgGreenDistance[];
  tihSelection: TihSelection;
}

type GpsStatus = "idle" | "locating" | "ready" | "denied" | "unavailable";
type MapVisualMode = "map" | "sketch";

interface UserGpsFix extends GeoPoint {
  accuracyM: number | null;
}

const TILE_SIZE = 256;
const OSM_USER_AGENT = "KemVodnik/1.1.0 (https://github.com/CyborneWeb/KemVodnik)";
const NUDGE_STEPS = [25, 50, 100, 250] as const;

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

interface InteractiveZoneCanvasProps {
  height: number;
  zones: ComputedZones;
  spillCenter: GeoPoint;
  viewCenter: GeoPoint;
  userGps: UserGpsFix | null;
  zoom: number;
  visualMode: MapVisualMode;
  downwindDeg: number | null;
  isDark: boolean;
  onTapMoveSpill: (newCenter: GeoPoint) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleVisualMode: () => void;
  onToggleFullscreen?: () => void;
  isFullscreen?: boolean;
}

function InteractiveZoneCanvas({
  height,
  zones,
  spillCenter,
  viewCenter,
  userGps,
  zoom,
  visualMode,
  downwindDeg,
  isDark,
  onTapMoveSpill,
  onZoomIn,
  onZoomOut,
  onToggleVisualMode,
  onToggleFullscreen,
  isFullscreen = false,
}: InteractiveZoneCanvasProps) {
  const { palette } = useTheme();
  const [width, setWidth] = useState(320);
  const [tileErrors, setTileErrors] = useState(0);
  const [tilesLoaded, setTilesLoaded] = useState(0);

  useEffect(() => {
    setTileErrors(0);
    setTilesLoaded(0);
  }, [zoom, visualMode]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && w !== width) {
      setWidth(w);
    }
  };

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

  const spillX = width / 2 + (spillWorld.x - viewWorld.x);
  const spillY = height / 2 + (spillWorld.y - viewWorld.y);

  const userScreen = useMemo(() => {
    if (!userGps) return null;
    const uWorld = latLonToWorldPx(userGps.lat, userGps.lon, zoom);
    return {
      x: width / 2 + (uWorld.x - viewWorld.x),
      y: height / 2 + (uWorld.y - viewWorld.y),
      accPx: userGps.accuracyM ? userGps.accuracyM / mpp : 0,
    };
  }, [userGps, zoom, width, height, viewWorld.x, viewWorld.y, mpp]);

  // Compute visible OSM tiles around viewCenter
  const tiles = useMemo(() => {
    if (visualMode !== "map") return [];
    const maxTileIdx = Math.pow(2, zoom);
    const leftWorld = viewWorld.x - width / 2;
    const topWorld = viewWorld.y - height / 2;
    const startTileX = Math.floor(leftWorld / TILE_SIZE);
    const endTileX = Math.floor((leftWorld + width) / TILE_SIZE);
    const startTileY = Math.floor(topWorld / TILE_SIZE);
    const endTileY = Math.floor((topWorld + height) / TILE_SIZE);

    const list: Array<{
      key: string;
      url: string;
      left: number;
      top: number;
    }> = [];

    for (let tx = startTileX; tx <= endTileX; tx++) {
      for (let ty = startTileY; ty <= endTileY; ty++) {
        if (ty < 0 || ty >= maxTileIdx) continue;
        const wrappedX = ((tx % maxTileIdx) + maxTileIdx) % maxTileIdx;
        list.push({
          key: `${zoom}-${wrappedX}-${ty}`,
          url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
          left: Math.round(tx * TILE_SIZE - leftWorld),
          top: Math.round(ty * TILE_SIZE - topWorld),
        });
      }
    }
    return list;
  }, [visualMode, zoom, viewWorld.x, viewWorld.y, width, height]);

  // Zone radii in pixels
  const redPx = zones.redRadiusM / mpp;
  const yellowPx = zones.yellowRadiusM / mpp;
  const greenPx = zones.greenOuterM / mpp;
  const evacPx = zones.evacuationRadiusM ? zones.evacuationRadiusM / mpp : null;

  const scaleBar = useMemo(() => pickScaleBar(mpp, 88), [mpp]);

  // Tactical grid spacing in pixels (for offline sketch or fallback backdrop)
  const gridStepPx = Math.max(32, scaleBar.widthPx);

  const handlePressCanvas = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent;
    const tappedWorldX = viewWorld.x + (locationX - width / 2);
    const tappedWorldY = viewWorld.y + (locationY - height / 2);
    const newPoint = worldPxToLatLon(tappedWorldX, tappedWorldY, zoom);
    onTapMoveSpill(newPoint);
  };

  const windArrowTip = useMemo(() => {
    if (downwindDeg === null || !evacPx) return null;
    const rad = ((downwindDeg - 90) * Math.PI) / 180;
    const len = Math.min(evacPx * 0.85, Math.min(width, height) * 0.42);
    return {
      x: spillX + len * Math.cos(rad),
      y: spillY + len * Math.sin(rad),
    };
  }, [downwindDeg, evacPx, width, height, spillX, spillY]);

  const showOfflineTileNotice =
    visualMode === "map" && tiles.length > 0 && tileErrors >= tiles.length && tilesLoaded === 0;

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.canvasWrap,
        {
          height,
          backgroundColor: isDark ? "#0B111A" : "#E8EEF5",
          borderColor: palette.borderStrong,
        },
      ]}
    >
      {/* Layer 1: Online OSM Map Tiles (silently falls back to tactical grid underneath if offline) */}
      {visualMode === "map" && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {tiles.map((tile) => (
            <Image
              key={tile.key}
              source={{
                uri: tile.url,
                headers: { "User-Agent": OSM_USER_AGENT },
              }}
              onLoad={() => setTilesLoaded((c) => c + 1)}
              onError={() => setTileErrors((c) => c + 1)}
              style={{
                position: "absolute",
                left: tile.left,
                top: tile.top,
                width: TILE_SIZE + 1,
                height: TILE_SIZE + 1,
              }}
              fadeDuration={120}
            />
          ))}
          {isDark && tilesLoaded > 0 && (
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: "rgba(9, 13, 18, 0.34)" },
              ]}
            />
          )}
        </View>
      )}

      {/* Layer 2: Tappable SVG Tactical Zones Overlay */}
      <Pressable
        onPress={handlePressCanvas}
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel="Tapnite na karto za premik centra izliva"
      >
        <Svg width={width} height={height}>
          {/* Tactical metric grid when in Sketch mode OR when OSM tiles are offline */}
          {(visualMode === "sketch" || tilesLoaded === 0) && (
            <>
              {Array.from({ length: Math.ceil(width / gridStepPx) + 2 }).map((_, i) => {
                const offset = (spillX % gridStepPx) + (i - 1) * gridStepPx;
                return (
                  <Line
                    key={`gv-${i}`}
                    x1={offset}
                    y1={0}
                    x2={offset}
                    y2={height}
                    stroke={isDark ? "rgba(148,163,184,0.14)" : "rgba(51,65,85,0.13)"}
                    strokeWidth={1}
                  />
                );
              })}
              {Array.from({ length: Math.ceil(height / gridStepPx) + 2 }).map((_, i) => {
                const offset = (spillY % gridStepPx) + (i - 1) * gridStepPx;
                return (
                  <Line
                    key={`gh-${i}`}
                    x1={0}
                    y1={offset}
                    x2={width}
                    y2={offset}
                    stroke={isDark ? "rgba(148,163,184,0.14)" : "rgba(51,65,85,0.13)"}
                    strokeWidth={1}
                  />
                );
              })}
              {/* Cardinal axes through spill center */}
              <Line
                x1={spillX}
                y1={0}
                x2={spillX}
                y2={height}
                stroke={isDark ? "rgba(148,163,184,0.28)" : "rgba(51,65,85,0.22)"}
                strokeWidth={1}
                strokeDasharray="4,4"
              />
              <Line
                x1={0}
                y1={spillY}
                x2={width}
                y2={spillY}
                stroke={isDark ? "rgba(148,163,184,0.28)" : "rgba(51,65,85,0.22)"}
                strokeWidth={1}
                strokeDasharray="4,4"
              />
            </>
          )}

          {/* 4. RECOMMENDED EVACUATION ZONE (outermost dashed amber/orange + optional wind plume) */}
          {evacPx !== null && evacPx > 2 && (
            <>
              {downwindDeg !== null ? (
                <>
                  {/* Subtle full-circle reference */}
                  <Circle
                    cx={spillX}
                    cy={spillY}
                    r={evacPx}
                    fill="none"
                    stroke="#FF8200"
                    strokeOpacity={0.5}
                    strokeWidth={1.5}
                    strokeDasharray="6,6"
                  />
                  {/* Directional downwind evacuation sector */}
                  <Path
                    d={buildWindConePath(spillX, spillY, evacPx, downwindDeg, 30)}
                    fill="#FF8200"
                    fillOpacity={0.22}
                    stroke="#FF8200"
                    strokeWidth={2.2}
                  />
                  {windArrowTip && (
                    <Line
                      x1={spillX}
                      y1={spillY}
                      x2={windArrowTip.x}
                      y2={windArrowTip.y}
                      stroke="#FF8200"
                      strokeWidth={2}
                      strokeDasharray="5,4"
                    />
                  )}
                </>
              ) : (
                <Circle
                  cx={spillX}
                  cy={spillY}
                  r={evacPx}
                  fill="#FF8200"
                  fillOpacity={0.1}
                  stroke="#FF8200"
                  strokeWidth={2.4}
                  strokeDasharray="9,5"
                />
              )}
            </>
          )}

          {/* 3. GREEN ZONE (Cold / Safe outer zone outside yellow) */}
          {greenPx > 2 && (
            <Circle
              cx={spillX}
              cy={spillY}
              r={greenPx}
              fill="#22C55E"
              fillOpacity={0.14}
              stroke="#22C55E"
              strokeWidth={2}
            />
          )}

          {/* 2. YELLOW ZONE (Warm / Decontamination corridor) */}
          {yellowPx > 2 && (
            <Circle
              cx={spillX}
              cy={spillY}
              r={yellowPx}
              fill="#F59E0B"
              fillOpacity={0.24}
              stroke="#F59E0B"
              strokeWidth={2.2}
            />
          )}

          {/* 1. RED ZONE (Hot / Danger / Initial Isolation) */}
          {redPx > 2 && (
            <Circle
              cx={spillX}
              cy={spillY}
              r={redPx}
              fill="#EF4444"
              fillOpacity={0.34}
              stroke="#EF4444"
              strokeWidth={2.6}
            />
          )}

          {/* Zone radius inline labels (when rings are wide enough to read cleanly) */}
          {redPx >= 26 && (
            <>
              <SvgText
                x={spillX}
                y={spillY - redPx + 14}
                fill="none"
                stroke="#7F1D1D"
                strokeWidth={3}
                fontSize={10}
                fontWeight="900"
                textAnchor="middle"
              >
                {formatDistanceMetric(zones.redRadiusM)}
              </SvgText>
              <SvgText
                x={spillX}
                y={spillY - redPx + 14}
                fill="#FFFFFF"
                fontSize={10}
                fontWeight="900"
                textAnchor="middle"
              >
                {formatDistanceMetric(zones.redRadiusM)}
              </SvgText>
            </>
          )}
          {yellowPx - redPx >= 18 && (
            <>
              <SvgText
                x={spillX}
                y={spillY - yellowPx + 13}
                fill="none"
                stroke="#78350F"
                strokeWidth={3}
                fontSize={10}
                fontWeight="900"
                textAnchor="middle"
              >
                {formatDistanceMetric(zones.yellowRadiusM)}
              </SvgText>
              <SvgText
                x={spillX}
                y={spillY - yellowPx + 13}
                fill="#FFFFFF"
                fontSize={10}
                fontWeight="900"
                textAnchor="middle"
              >
                {formatDistanceMetric(zones.yellowRadiusM)}
              </SvgText>
            </>
          )}
          {evacPx !== null && evacPx > greenPx + 16 && evacPx < Math.min(width, height) * 0.48 && (
            <>
              <SvgText
                x={spillX}
                y={spillY - evacPx + 13}
                fill="none"
                stroke="#7C2D12"
                strokeWidth={3}
                fontSize={10}
                fontWeight="900"
                textAnchor="middle"
              >
                {`EVAK ${formatDistanceMetric(zones.evacuationRadiusM)}`}
              </SvgText>
              <SvgText
                x={spillX}
                y={spillY - evacPx + 13}
                fill="#FFFFFF"
                fontSize={10}
                fontWeight="900"
                textAnchor="middle"
              >
                {`EVAK ${formatDistanceMetric(zones.evacuationRadiusM)}`}
              </SvgText>
            </>
          )}

          {/* Firefighter GPS Dot + connector line to spill center */}
          {userScreen && (
            <>
              {Math.hypot(userScreen.x - spillX, userScreen.y - spillY) > 10 && (
                <Line
                  x1={userScreen.x}
                  y1={userScreen.y}
                  x2={spillX}
                  y2={spillY}
                  stroke="#38BDF8"
                  strokeWidth={1.8}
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
                  strokeOpacity={0.45}
                  strokeWidth={1}
                />
              )}
              <Circle
                cx={userScreen.x}
                cy={userScreen.y}
                r={7}
                fill="#0284C7"
                stroke="#FFFFFF"
                strokeWidth={2.5}
              />
            </>
          )}

          {/* Spill Origin Target Crosshair */}
          <Circle
            cx={spillX}
            cy={spillY}
            r={11}
            fill="rgba(220, 38, 38, 0.25)"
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
      </Pressable>

      {/* Top-Left: Map / Offline Sketch Mode Toggle */}
      <View style={styles.overlayTopLeft}>
        <Pressable
          onPress={onToggleVisualMode}
          style={[
            styles.overlayPill,
            {
              backgroundColor: "rgba(9, 13, 18, 0.84)",
              borderColor: palette.borderStrong,
            },
          ]}
        >
          {visualMode === "map" ? (
            <>
              <Radar size={14} color="#FF8200" strokeWidth={2.4} />
              <Text style={styles.overlayPillText}>Skica</Text>
            </>
          ) : (
            <>
              <MapIcon size={14} color="#38BDF8" strokeWidth={2.4} />
              <Text style={styles.overlayPillText}>Zemljevid</Text>
            </>
          )}
        </Pressable>
      </View>

      {/* Top-Right: Compass N badge + Fullscreen toggle */}
      <View style={styles.overlayTopRight}>
        <View
          style={[
            styles.compassBadge,
            {
              backgroundColor: "rgba(9, 13, 18, 0.84)",
              borderColor: palette.borderStrong,
            },
          ]}
        >
          <Compass size={13} color="#FF8200" strokeWidth={2.4} />
          <Text style={styles.compassText}>S</Text>
        </View>
        {onToggleFullscreen && (
          <Pressable
            onPress={onToggleFullscreen}
            style={[
              styles.overlayIconBtn,
              {
                backgroundColor: "rgba(9, 13, 18, 0.84)",
                borderColor: palette.borderStrong,
              },
            ]}
            accessibilityLabel={isFullscreen ? "Zapri celozaslonski prikaz" : "Celozaslonski prikaz"}
          >
            {isFullscreen ? (
              <Minimize2 size={16} color="#F8FAFC" strokeWidth={2.4} />
            ) : (
              <Maximize2 size={16} color="#F8FAFC" strokeWidth={2.4} />
            )}
          </Pressable>
        )}
      </View>

      {/* Bottom-Left: Metric Scale Bar + Tap hint */}
      <View style={styles.overlayBottomLeft} pointerEvents="none">
        <View style={styles.scaleBox}>
          <View
            style={[
              styles.scaleBarLine,
              { width: scaleBar.widthPx },
            ]}
          />
          <Text style={styles.scaleLabel}>{scaleBar.label}</Text>
        </View>
        {showOfflineTileNotice && (
          <View style={styles.offlineBadge}>
            <Text style={styles.offlineBadgeText}>Offline skica (brez karte)</Text>
          </View>
        )}
      </View>

      {/* Bottom-Right: Glove-Friendly Zoom Controls */}
      <View style={styles.overlayBottomRight}>
        <Pressable
          onPress={onZoomIn}
          style={[
            styles.zoomBtn,
            {
              backgroundColor: "rgba(9, 13, 18, 0.86)",
              borderColor: palette.borderStrong,
            },
          ]}
          accessibilityLabel="Približaj"
        >
          <Plus size={18} color="#F8FAFC" strokeWidth={2.6} />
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
          accessibilityLabel="Oddalji"
        >
          <Minus size={18} color="#F8FAFC" strokeWidth={2.6} />
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Interactive Tactical Safety & Evacuation Zone Sketch Card
 * Placed inside Tab 2 ("Zaščita & Razdalje") of SubstanceDetailScreen.
 */
export function ZoneMapCard({
  substanceLabel,
  guide,
  greenDistances,
  tihSelection,
}: ZoneMapCardProps) {
  const { palette, mode } = useTheme();
  const isDark = mode === "dark";

  const [scenario, setScenario] = useState<IncidentScenario>("spill");
  const [visualMode, setVisualMode] = useState<MapVisualMode>("map");
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>("idle");
  const [userGps, setUserGps] = useState<UserGpsFix | null>(null);
  const [spillCenter, setSpillCenter] = useState<GeoPoint>(DEFAULT_SLOVENIA_CENTER);
  const [isManualCenter, setIsManualCenter] = useState(false);
  const [windId, setWindId] = useState<string>("none");
  const [nudgeStepM, setNudgeStepM] = useState<number>(50);
  const [showCoordEditor, setShowCoordEditor] = useState(false);
  const [latInput, setLatInput] = useState(DEFAULT_SLOVENIA_CENTER.lat.toFixed(5));
  const [lonInput, setLonInput] = useState(DEFAULT_SLOVENIA_CENTER.lon.toFixed(5));
  const [coordError, setCoordError] = useState<string | null>(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  const zones = useMemo(
    () => computeSafetyZones(guide, greenDistances, scenario, tihSelection),
    [guide, greenDistances, scenario, tihSelection]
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
    pickInitialZoom(maxZoneM, DEFAULT_SLOVENIA_CENTER.lat, 300)
  );

  // Re-fit zoom cleanly whenever scenario or TIH distances change dramatically
  useEffect(() => {
    setZoom(pickInitialZoom(maxZoneM, spillCenter.lat, fullscreenOpen ? 440 : 300));
  }, [maxZoneM]);

  const selectedWind = useMemo(
    () => WIND_OPTIONS.find((w) => w.id === windId) ?? WIND_OPTIONS[0],
    [windId]
  );

  const syncCoordInputs = (pt: GeoPoint) => {
    setLatInput(pt.lat.toFixed(5));
    setLonInput(pt.lon.toFixed(5));
    setCoordError(null);
  };

  const requestGpsFix = useCallback(
    async (forceSnapSpillCenter: boolean) => {
      setGpsStatus("locating");
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== "granted") {
          setGpsStatus("denied");
          if (!isManualCenter) {
            setVisualMode("sketch");
          }
          return;
        }

        // Fast initial fix from last known position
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
            setIsManualCenter(false);
            syncCoordInputs(quickFix);
          }
          setGpsStatus("ready");
        }

        // Fresh GPS fix with 8s safety timeout so poor indoor GPS doesn't spin forever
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
            setIsManualCenter(false);
            syncCoordInputs(fix);
          }
          setGpsStatus("ready");
        } else if (!lastKnown) {
          setGpsStatus("unavailable");
          setVisualMode("sketch");
        }
      } catch {
        setGpsStatus("unavailable");
        setVisualMode("sketch");
      }
    },
    [isManualCenter]
  );

  // Automatically attempt GPS fix when opening the Protection & Distances tab
  useEffect(() => {
    requestGpsFix(false);
  }, []);

  const handleTapMoveSpill = useCallback((newPoint: GeoPoint) => {
    setSpillCenter(newPoint);
    setIsManualCenter(true);
    syncCoordInputs(newPoint);
  }, []);

  const handleNudge = (eastM: number, northM: number) => {
    setSpillCenter((prev) => {
      const next = offsetGeoPoint(prev, eastM, northM);
      syncCoordInputs(next);
      return next;
    });
    setIsManualCenter(true);
  };

  const handleSnapToMyGps = () => {
    if (userGps) {
      setSpillCenter({ lat: userGps.lat, lon: userGps.lon });
      setIsManualCenter(false);
      syncCoordInputs(userGps);
      requestGpsFix(true);
    } else {
      requestGpsFix(true);
    }
  };

  const handleApplyManualCoords = () => {
    // Allow pasting "46.0569, 14.5058" into latInput for speed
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
      setCoordError("Vnesite veljavne koordinate (npr. 46.0569 in 14.5058).");
      return;
    }

    const pt: GeoPoint = { lat: parsedLat, lon: parsedLon };
    setSpillCenter(pt);
    setIsManualCenter(true);
    syncCoordInputs(pt);
    setShowCoordEditor(false);
  };

  // Firefighter distance & active safety zone relative to spill center
  const responderStatus = useMemo(() => {
    if (!userGps) return null;
    const { distanceM, cardinalSl } = distanceAndBearing(spillCenter, userGps);
    let zoneName = "ZELENA CONA (varna)";
    let zoneColor = palette.tihGreenText;
    let zoneBg = palette.tihGreenBg;
    let zoneBorder = palette.tihGreenBorder;

    if (distanceM <= zones.redRadiusM) {
      zoneName = "RDEČA CONA (nevarnost!)";
      zoneColor = palette.dangerText;
      zoneBg = palette.dangerBg;
      zoneBorder = palette.dangerBorder;
    } else if (distanceM <= zones.yellowRadiusM) {
      zoneName = "RUMENA CONA (dekontaminacija)";
      zoneColor = palette.warningText;
      zoneBg = palette.warningBg;
      zoneBorder = palette.warningBorder;
    } else if (
      zones.evacuationRadiusM &&
      distanceM <= zones.evacuationRadiusM
    ) {
      zoneName = "OBMOČJE PRIPOROČENE EVAKUACIJE";
      zoneColor = palette.warningText;
      zoneBg = palette.warningBg;
      zoneBorder = palette.accent;
    }

    return {
      distanceM,
      cardinalSl,
      zoneName,
      zoneColor,
      zoneBg,
      zoneBorder,
    };
  }, [userGps, spillCenter, zones, palette]);

  const gpsChipLabel =
    gpsStatus === "locating"
      ? "Iščem GPS …"
      : isManualCenter
        ? "Ročni center"
        : gpsStatus === "ready" && userGps
          ? `GPS${userGps.accuracyM ? ` ±${Math.round(userGps.accuracyM)} m` : ""}`
          : "Brez GPS (Skica)";

  const renderControlsAndLegend = (compact: boolean) => (
    <View style={styles.controlsWrap}>
      {/* Firefighter live position vs spill center banner */}
      {responderStatus && (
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
          <Text style={[styles.statusBannerText, { color: responderStatus.zoneColor }]}>
            Vaš GPS: {formatDistanceMetric(responderStatus.distanceM)} (
            {responderStatus.cardinalSl}) od centra · {responderStatus.zoneName}
          </Text>
        </View>
      )}

      {/* GPS unavailable notice (still 100% usable!) */}
      {(gpsStatus === "denied" || gpsStatus === "unavailable") && (
        <View
          style={[
            styles.infoHintBox,
            {
              backgroundColor: palette.surfaceElevated,
              borderColor: palette.border,
            },
          ]}
        >
          <Text style={[styles.infoHintText, { color: palette.textSecondary }]}>
            {gpsStatus === "denied"
              ? "Dostop do GPS ni dovoljen — skica deluje ročno. Tapnite na skico ali uporabite puščice za premik centra izliva."
              : "GPS signal trenutno ni na voljo — skica deluje brez GPS in brez interneta. Center izliva lahko prosto premikate."}
          </Text>
        </View>
      )}

      {/* Center Adjustment Row */}
      <View style={styles.centerToolsSection}>
        <View style={styles.sectionSubHeader}>
          <Crosshair size={14} color={palette.accent} strokeWidth={2.4} />
          <Text style={[styles.subLabel, { color: palette.textSecondary }]}>
            POPRAVEK CENTRA IZLIVA (TAP NA KARTO ALI PUŠČICE)
          </Text>
        </View>

        <View style={styles.centerActionRow}>
          <Pressable
            onPress={handleSnapToMyGps}
            style={({ pressed }) => [
              styles.toolBtn,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.infoBorder,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            {gpsStatus === "locating" ? (
              <ActivityIndicator size="small" color={palette.infoBorder} />
            ) : (
              <LocateFixed size={15} color={palette.infoBorder} strokeWidth={2.4} />
            )}
            <Text style={[styles.toolBtnText, { color: palette.textPrimary }]}>
              Center na moj GPS
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setShowCoordEditor((v) => !v)}
            style={({ pressed }) => [
              styles.toolBtn,
              {
                backgroundColor: showCoordEditor
                  ? palette.accent
                  : palette.surfaceElevated,
                borderColor: showCoordEditor ? palette.accent : palette.borderStrong,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <SlidersHorizontal
              size={15}
              color={showCoordEditor ? palette.accentText : palette.textPrimary}
              strokeWidth={2.4}
            />
            <Text
              style={[
                styles.toolBtnText,
                {
                  color: showCoordEditor
                    ? palette.accentText
                    : palette.textPrimary,
                },
              ]}
            >
              Koordinate
            </Text>
          </Pressable>
        </View>

        {/* Directional Nudge Pad (Glove-friendly) */}
        <View style={styles.nudgeRow}>
          <View style={styles.nudgeButtons}>
            <Pressable
              onPress={() => handleNudge(0, nudgeStepM)}
              style={({ pressed }) => [
                styles.nudgeBtn,
                {
                  backgroundColor: pressed
                    ? palette.surfacePressed
                    : palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityLabel="Premakni center severno"
            >
              <ArrowUp size={16} color={palette.textPrimary} strokeWidth={2.5} />
              <Text style={[styles.nudgeBtnText, { color: palette.textPrimary }]}>S</Text>
            </Pressable>
            <Pressable
              onPress={() => handleNudge(0, -nudgeStepM)}
              style={({ pressed }) => [
                styles.nudgeBtn,
                {
                  backgroundColor: pressed
                    ? palette.surfacePressed
                    : palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityLabel="Premakni center južno"
            >
              <ArrowDown size={16} color={palette.textPrimary} strokeWidth={2.5} />
              <Text style={[styles.nudgeBtnText, { color: palette.textPrimary }]}>J</Text>
            </Pressable>
            <Pressable
              onPress={() => handleNudge(-nudgeStepM, 0)}
              style={({ pressed }) => [
                styles.nudgeBtn,
                {
                  backgroundColor: pressed
                    ? palette.surfacePressed
                    : palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityLabel="Premakni center zahodno"
            >
              <ArrowLeft size={16} color={palette.textPrimary} strokeWidth={2.5} />
              <Text style={[styles.nudgeBtnText, { color: palette.textPrimary }]}>Z</Text>
            </Pressable>
            <Pressable
              onPress={() => handleNudge(nudgeStepM, 0)}
              style={({ pressed }) => [
                styles.nudgeBtn,
                {
                  backgroundColor: pressed
                    ? palette.surfacePressed
                    : palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityLabel="Premakni center vzhodno"
            >
              <ArrowRight size={16} color={palette.textPrimary} strokeWidth={2.5} />
              <Text style={[styles.nudgeBtnText, { color: palette.textPrimary }]}>V</Text>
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
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.stepChipText,
                      { color: active ? palette.accentText : palette.textSecondary },
                    ]}
                  >
                    {step}m
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Optional Manual Coordinate Entry (e.g. from ReCO 112) */}
        {showCoordEditor && (
          <View
            style={[
              styles.coordBox,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.borderStrong,
              },
            ]}
          >
            <Text style={[styles.coordHelp, { color: palette.textMuted }]}>
              Vnesite koordinate izliva (npr. iz ReCO 112) ali prilepite »lat, lon«:
            </Text>
            <View style={styles.coordInputsRow}>
              <TextInput
                value={latInput}
                onChangeText={setLatInput}
                placeholder="Širina (46.0569)"
                placeholderTextColor={palette.textMuted}
                keyboardType="numbers-and-punctuation"
                style={[
                  styles.coordInput,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderStrong,
                    color: palette.textPrimary,
                  },
                ]}
              />
              <TextInput
                value={lonInput}
                onChangeText={setLonInput}
                placeholder="Dolžina (14.5058)"
                placeholderTextColor={palette.textMuted}
                keyboardType="numbers-and-punctuation"
                style={[
                  styles.coordInput,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderStrong,
                    color: palette.textPrimary,
                  },
                ]}
              />
            </View>
            {coordError && (
              <Text style={[styles.coordErrText, { color: palette.dangerText }]}>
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
              <Text style={[styles.applyCoordText, { color: palette.accentText }]}>
                Nastavi center izliva
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Wind Direction Selector (Downwind Evacuation Cone) */}
      {zones.evacuationRadiusM !== null && (
        <View style={styles.windSection}>
          <View style={styles.sectionSubHeader}>
            <Wind size={14} color={palette.accent} strokeWidth={2.4} />
            <Text style={[styles.subLabel, { color: palette.textSecondary }]}>
              SMER ZAVETRJA (KAM PIHA VETER)
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.windChipsRow}
          >
            {WIND_OPTIONS.map((opt) => {
              const active = opt.id === windId;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setWindId(opt.id)}
                  style={[
                    styles.windChip,
                    {
                      backgroundColor: active
                        ? palette.accent
                        : palette.surfaceElevated,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.windChipText,
                      { color: active ? palette.accentText : palette.textPrimary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Color-Coded Zone Legend with Exact Distances */}
      <View
        style={[
          styles.legendBox,
          {
            backgroundColor: palette.surfaceElevated,
            borderColor: palette.border,
          },
        ]}
      >
        <View style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: "#EF4444" }]} />
          <Text style={[styles.legendName, { color: palette.textPrimary }]}>
            Rdeča cona (vroča / izolacija)
          </Text>
          <Text style={[styles.legendVal, { color: palette.dangerText }]}>
            0 – {formatDistanceMetric(zones.redRadiusM)}
          </Text>
        </View>

        <View style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: "#F59E0B" }]} />
          <Text style={[styles.legendName, { color: palette.textPrimary }]}>
            Rumena cona (topla / dekontamin.)
          </Text>
          <Text style={[styles.legendVal, { color: palette.warningText }]}>
            {formatDistanceMetric(zones.redRadiusM)} –{" "}
            {formatDistanceMetric(zones.yellowRadiusM)}
          </Text>
        </View>

        <View style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: "#22C55E" }]} />
          <Text style={[styles.legendName, { color: palette.textPrimary }]}>
            Zelena cona (hladna / varna)
          </Text>
          <Text style={[styles.legendVal, { color: palette.tihGreenText }]}>
            &gt; {formatDistanceMetric(zones.yellowRadiusM)}
          </Text>
        </View>

        {zones.evacuationRadiusM !== null && (
          <View
            style={[
              styles.legendRow,
              styles.legendRowEvac,
              { borderTopColor: palette.border },
            ]}
          >
            <View
              style={[
                styles.legendDot,
                {
                  backgroundColor: "transparent",
                  borderWidth: 2,
                  borderColor: "#FF8200",
                },
              ]}
            />
            <Text style={[styles.legendName, { color: palette.textPrimary }]}>
              Priporočena evakuacija
              {selectedWind.downwindDeg !== null
                ? ` (v smer ${selectedWind.label})`
                : zones.evacuationDownwind
                  ? " (v smeri vetra)"
                  : " (360°)"}
            </Text>
            <Text style={[styles.legendVal, { color: palette.accent }]}>
              {formatDistanceMetric(zones.evacuationRadiusM)}
            </Text>
          </View>
        )}

        {!compact && (
          <Text style={[styles.legendFootnote, { color: palette.textMuted }]}>
            Vir: {zones.sourceLabel} · Center: {spillCenter.lat.toFixed(5)},{" "}
            {spillCenter.lon.toFixed(5)}. Rumena/zelena cona sta informativni taktični
            okvir; na terenu upoštevajte veter, konfiguracijo terena in meritve.
          </Text>
        )}
      </View>
    </View>
  );

  return (
    <>
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.borderStrong },
        ]}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerTitleWrap}>
            <MapIcon size={18} color={palette.accent} strokeWidth={2.5} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.accent }]}>
                SKICA VARNOSTNIH CON
              </Text>
              <Text style={[styles.subtitle, { color: palette.textMuted }]}>
                {zones.sourceLabel}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.gpsChip,
              {
                backgroundColor:
                  gpsStatus === "ready" && !isManualCenter
                    ? palette.tihGreenBg
                    : palette.surfaceElevated,
                borderColor:
                  gpsStatus === "ready" && !isManualCenter
                    ? palette.tihGreenBorder
                    : palette.borderStrong,
              },
            ]}
          >
            <Text
              style={[
                styles.gpsChipText,
                {
                  color:
                    gpsStatus === "ready" && !isManualCenter
                      ? palette.tihGreenText
                      : palette.textSecondary,
                },
              ]}
            >
              {gpsChipLabel}
            </Text>
          </View>
        </View>

        {/* Spill vs Tank Fire Toggle (when ERG specifies tank fire radius) */}
        {zones.hasFireScenario && (
          <View style={styles.scenarioRow}>
            <Pressable
              onPress={() => setScenario("spill")}
              style={[
                styles.scenarioBtn,
                {
                  backgroundColor:
                    scenario === "spill" ? palette.accent : palette.surfaceElevated,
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
                {greenDistances.length > 0 ? "Razlitje (TIH)" : "Razlitje / Uhajanje"}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setScenario("fire")}
              style={[
                styles.scenarioBtn,
                {
                  backgroundColor:
                    scenario === "fire" ? palette.dangerSolid : palette.surfaceElevated,
                  borderColor:
                    scenario === "fire" ? palette.dangerBorder : palette.border,
                },
              ]}
            >
              <Flame
                size={15}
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
                Požar cisterne
              </Text>
            </Pressable>
          </View>
        )}

        {/* Inline Interactive Map / Offline Sketch */}
        <InteractiveZoneCanvas
          height={290}
          zones={zones}
          spillCenter={spillCenter}
          viewCenter={spillCenter}
          userGps={userGps}
          zoom={zoom}
          visualMode={visualMode}
          downwindDeg={selectedWind.downwindDeg}
          isDark={isDark}
          onTapMoveSpill={handleTapMoveSpill}
          onZoomIn={() => setZoom((z) => Math.min(18, z + 1))}
          onZoomOut={() => setZoom((z) => Math.max(10, z - 1))}
          onToggleVisualMode={() =>
            setVisualMode((m) => (m === "map" ? "sketch" : "map"))
          }
          onToggleFullscreen={() => setFullscreenOpen(true)}
        />

        {renderControlsAndLegend(false)}
      </View>

      {/* Full-Screen Tactical Map Modal */}
      <Modal
        visible={fullscreenOpen}
        animationType="slide"
        onRequestClose={() => setFullscreenOpen(false)}
      >
        <SafeAreaView
          style={[styles.modalRoot, { backgroundColor: palette.background }]}
        >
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
                Skica con · {substanceLabel}
              </Text>
              <Text
                style={[styles.modalSubtitle, { color: palette.accent }]}
                numberOfLines={1}
              >
                {zones.sourceLabel} · {gpsChipLabel}
              </Text>
            </View>
            <Pressable
              onPress={() => setFullscreenOpen(false)}
              style={[
                styles.modalCloseBtn,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityLabel="Zapri"
            >
              <X size={20} color={palette.textPrimary} strokeWidth={2.5} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.modalContent}>
            <InteractiveZoneCanvas
              height={430}
              zones={zones}
              spillCenter={spillCenter}
              viewCenter={spillCenter}
              userGps={userGps}
              zoom={zoom}
              visualMode={visualMode}
              downwindDeg={selectedWind.downwindDeg}
              isDark={isDark}
              onTapMoveSpill={handleTapMoveSpill}
              onZoomIn={() => setZoom((z) => Math.min(18, z + 1))}
              onZoomOut={() => setZoom((z) => Math.max(10, z - 1))}
              onToggleVisualMode={() =>
                setVisualMode((m) => (m === "map" ? "sketch" : "map"))
              }
              onToggleFullscreen={() => setFullscreenOpen(false)}
              isFullscreen
            />
            {renderControlsAndLegend(false)}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    gap: 11,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  headerTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: "700",
  },
  gpsChip: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  gpsChipText: {
    fontSize: 11,
    fontWeight: "800",
  },
  scenarioRow: {
    flexDirection: "row",
    gap: 8,
  },
  scenarioBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
  },
  scenarioText: {
    fontSize: 13,
    fontWeight: "800",
  },
  canvasWrap: {
    width: "100%",
    borderRadius: 12,
    borderWidth: 1.5,
    overflow: "hidden",
    position: "relative",
  },
  overlayTopLeft: {
    position: "absolute",
    top: 8,
    left: 8,
  },
  overlayTopRight: {
    position: "absolute",
    top: 8,
    right: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  overlayBottomLeft: {
    position: "absolute",
    bottom: 8,
    left: 8,
    gap: 4,
  },
  overlayBottomRight: {
    position: "absolute",
    bottom: 8,
    right: 8,
    gap: 6,
  },
  overlayPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
  },
  overlayPillText: {
    color: "#F8FAFC",
    fontSize: 12,
    fontWeight: "800",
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
  overlayIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  zoomBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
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
  controlsWrap: {
    gap: 10,
  },
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  statusBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 17,
  },
  infoHintBox: {
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  infoHintText: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
  },
  centerToolsSection: {
    gap: 8,
  },
  sectionSubHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  subLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  centerActionRow: {
    flexDirection: "row",
    gap: 8,
  },
  toolBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
  },
  toolBtnText: {
    fontSize: 12,
    fontWeight: "800",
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
    minWidth: 46,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 8,
  },
  nudgeBtnText: {
    fontSize: 12,
    fontWeight: "900",
  },
  stepRow: {
    flexDirection: "row",
    gap: 5,
  },
  stepChip: {
    minHeight: 36,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  stepChipText: {
    fontSize: 11,
    fontWeight: "800",
  },
  coordBox: {
    borderRadius: 10,
    borderWidth: 1.5,
    padding: 10,
    gap: 8,
  },
  coordHelp: {
    fontSize: 11,
    fontWeight: "600",
  },
  coordInputsRow: {
    flexDirection: "row",
    gap: 8,
  },
  coordInput: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1.5,
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: "700",
  },
  coordErrText: {
    fontSize: 11,
    fontWeight: "700",
  },
  applyCoordBtn: {
    minHeight: 44,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  applyCoordText: {
    fontSize: 13,
    fontWeight: "900",
  },
  windSection: {
    gap: 6,
  },
  windChipsRow: {
    gap: 6,
    paddingVertical: 2,
  },
  windChip: {
    minWidth: 42,
    minHeight: 38,
    borderRadius: 8,
    borderWidth: 1.5,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  windChipText: {
    fontSize: 12,
    fontWeight: "900",
  },
  legendBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    gap: 7,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  legendRowEvac: {
    borderTopWidth: 1,
    paddingTop: 7,
    marginTop: 2,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendName: {
    flex: 1,
    fontSize: 12,
    fontWeight: "700",
  },
  legendVal: {
    fontSize: 12,
    fontWeight: "900",
  },
  legendFootnote: {
    fontSize: 11,
    fontWeight: "500",
    lineHeight: 16,
    marginTop: 4,
  },
  modalRoot: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1.5,
    gap: 10,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "900",
  },
  modalSubtitle: {
    fontSize: 12,
    fontWeight: "800",
  },
  modalCloseBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  modalContent: {
    padding: 14,
    gap: 12,
    paddingBottom: 32,
  },
});
