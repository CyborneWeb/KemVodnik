import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import manifest from "./audioManifest.json";
import { Scene01Intro } from "./scenes/Scene01Intro";
import { Scene02HomeSearch } from "./scenes/Scene02HomeSearch";
import { Scene03Hazards } from "./scenes/Scene03Hazards";
import { Scene04ProtectionActions } from "./scenes/Scene04ProtectionActions";
import { Scene05ZonesMap } from "./scenes/Scene05ZonesMap";
import { Scene06Tools } from "./scenes/Scene06Tools";
import { Scene07Themes } from "./scenes/Scene07Themes";
import { Scene08Outro } from "./scenes/Scene08Outro";

const SCENE_COMPONENTS = [
  Scene01Intro,
  Scene02HomeSearch,
  Scene03Hazards,
  Scene04ProtectionActions,
  Scene05ZonesMap,
  Scene06Tools,
  Scene07Themes,
  Scene08Outro,
];

export const KemVodnikPromo: React.FC = () => {
  const { scenes, transitionFrames } = manifest;

  return (
    <AbsoluteFill style={{ backgroundColor: "#090D12" }}>
      {/* Clean standalone instrumental soundtrack (no TTS) */}
      <Audio src={staticFile("audio/ambient_music.wav")} volume={0.82} />

      {/* Subtle transition whoosh SFX aligned to scene cuts */}
      {scenes.slice(1).map((sc) => (
        <Sequence
          key={`sfx-${sc.id}`}
          from={Math.max(0, sc.startFrame - 4)}
          durationInFrames={16}
        >
          <Audio src={staticFile("audio/whoosh.wav")} volume={0.22} />
        </Sequence>
      ))}

      {/* Text-driven visual scenes with smooth modern transitions */}
      <TransitionSeries>
        {scenes.map((sc, idx) => {
          const Comp = SCENE_COMPONENTS[idx];
          const isLast = idx === scenes.length - 1;
          const useSlide = idx % 2 === 1;

          return (
            <React.Fragment key={sc.id}>
              <TransitionSeries.Sequence durationInFrames={sc.durationFrames}>
                <Comp />
              </TransitionSeries.Sequence>

              {!isLast && (
                <TransitionSeries.Transition
                  presentation={
                    useSlide
                      ? slide({ direction: "from-right" })
                      : fade()
                  }
                  timing={linearTiming({ durationInFrames: transitionFrames })}
                />
              )}
            </React.Fragment>
          );
        })}
      </TransitionSeries>
    </AbsoluteFill>
  );
};
