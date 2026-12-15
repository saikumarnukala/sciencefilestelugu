import {Topic} from '../../Main';
import {PumpScene} from './PumpScene';
import {TL, camAt, anchors, sfxEvents} from './state';

export const handPump: Topic = {tl: TL, Scene: PumpScene, camAt, anchors, sfx: sfxEvents()};
