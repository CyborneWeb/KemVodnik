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
      {/* Soft ambient background music, gently ducked under narration */}
      <Audio src={staticFile("audio/ambient_bed.wav")} volume={0.22} />

      {/* Transition whoosh SFX aligned to scene cuts */}
      {scenes.slice(1).map((sc) => (
        <Sequence
          key={`sfx-${sc.id}`}
          from={Math.max(0, sc.startFrame - 4)}
          durationInFrames={16}
        >
          <Audio src={staticFile("audio/whoosh.wav")} volume={0.24} />
        </Sequence>
      ))}

      {/* Visual Scenes with smooth modern transitions */}
      <TransitionSeries>
        {scenes.map((sc, idx) => {
          const Comp = SCENE_COMPONENTS[idx];
          const isLast = idx === scenes.length - 1;
          const useSlide = idx % 2 === 1;

          return (
            <React.Fragment key={sc.id}>
              <TransitionSeries.Sequence durationInFrames={sc.durationFrames}>
                <Comp />
                {/* Slovenian voiceover for this scene */}
                <Sequence from={sc.padBeforeFrames}>
                  <Audio src={staticFile(sc.audioFile)} volume={1.0} />
                </Sequence>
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
