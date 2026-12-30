import React from "react";
import { Composition } from "remotion";
import manifest from "./audioManifest.json";
import { KemVodnikPromo } from "./KemVodnikPromo";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="KemVodnikPromo"
        component={KemVodnikPromo}
        durationInFrames={manifest.totalFrames}
        fps={manifest.fps}
        width={1920}
        height={1080}
      />
    </>
  );
};
