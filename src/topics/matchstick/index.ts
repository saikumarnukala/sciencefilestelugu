import {Topic} from '../../Main';
import {MatchScene} from './MatchScene';
import {TL, camAt, anchors, sfxEvents} from './state';

export const matchstick: Topic = {tl: TL, Scene: MatchScene, camAt, anchors, sfx: sfxEvents()};
