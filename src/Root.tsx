import React from 'react';
import {Composition} from 'remotion';
import {Short, Topic} from './Main';
import {FPS, W, H} from './timeline';
import {pinLock} from './topics/pinlock';
import {cooker} from './topics/cooker';
import {zipper} from './topics/zipper';
import {lighter} from './topics/lighter';
import {flask} from './topics/flask';
import {matchstick} from './topics/matchstick';
import {ballPen} from './topics/ballpen';
import {soap} from './topics/soap';
import {handPump} from './topics/handpump';
import {mosquitoBat} from './topics/mosquito';
import {kettle} from './topics/kettle';
import {induction} from './topics/induction';
import {roPurifier} from './topics/ro';
import {mixer} from './topics/mixer';

const TOPICS: Record<string, Topic> = {
  PinLock: pinLock,
  Cooker: cooker,
  Zipper: zipper,
  Lighter: lighter,
  Flask: flask,
  Matchstick: matchstick,
  BallPen: ballPen,
  Soap: soap,
  HandPump: handPump,
  MosquitoBat: mosquitoBat,
  Kettle: kettle,
  Induction: induction,
  RoPurifier: roPurifier,
  Mixer: mixer,
};

// one wrapper component per topic (composition props must stay serializable)
const COMPONENTS: Record<string, React.FC> = Object.fromEntries(
  Object.entries(TOPICS).map(([id, topic]) => [id, () => <Short topic={topic} />]),
);

export const RemotionRoot: React.FC = () => (
  <>
    {Object.entries(TOPICS).map(([id, topic]) => (
      <Composition key={id} id={id} component={COMPONENTS[id]} durationInFrames={topic.tl.TOTAL_FRAMES} fps={FPS} width={W} height={H} />
    ))}
  </>
);
