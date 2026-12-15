import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, interpolate} from 'remotion';
import {FPS, TL, TLProvider} from './timeline';
import {TopBar, HookTitle, Captions, Badge, Labels, Flash, EndCard, punchScale} from './common/Overlay';

type V3 = [number, number, number];
export type Topic = {
  tl: TL;
  Scene: React.FC;
  camAt: (t: number) => {pos: V3; target: V3; fov: number};
  anchors: (t: number) => Record<string, V3>;
  sfx: {t: number; file: string; vol: number}[];
  Hud?: React.FC; // optional topic-specific overlay (gauges etc.)
};

export const Short: React.FC<{topic: Topic}> = ({topic}) => {
  const frame = useCurrentFrame();
  const {tl, Scene, camAt, anchors, sfx, Hud} = topic;
  return (
    <TLProvider tl={tl}>
      <AbsoluteFill style={{backgroundColor: '#04080c'}}>
        <AbsoluteFill style={{transform: `scale(${punchScale(frame, tl.scenes)})`}}>
          <Scene />
        </AbsoluteFill>
        <Labels camAt={camAt} anchors={anchors} />
        {Hud && <Hud />}
        <TopBar />
        <HookTitle />
        <Badge />
        <EndCard />
        <Captions />
        <Flash />

        {tl.scenes.map((s) => (
          <Sequence key={s.id} from={s.from} durationInFrames={Math.ceil(s.audioDur * FPS) + 2} layout="none">
            <Audio src={staticFile(s.audio)} volume={1} />
          </Sequence>
        ))}
        <Audio
          src={staticFile('sfx/music.wav')}
          volume={(f) => 0.13 * interpolate(f, [0, 15, tl.TOTAL_FRAMES - 45, tl.TOTAL_FRAMES], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}
        />
        {sfx.map((e, i) => (
          <Sequence key={'sfx' + i} from={Math.max(0, Math.round(e.t * FPS))} durationInFrames={60} layout="none">
            <Audio src={staticFile(`sfx/${e.file}.wav`)} volume={e.vol} />
          </Sequence>
        ))}
      </AbsoluteFill>
    </TLProvider>
  );
};
