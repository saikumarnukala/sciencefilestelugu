import {Topic} from '../../Main';
import {BallPenScene} from './BallPenScene';
import {TL, camAt, anchors, sfxEvents} from './state';

export const ballPen: Topic = {tl: TL, Scene: BallPenScene, camAt, anchors, sfx: sfxEvents()};
