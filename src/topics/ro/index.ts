import {Topic} from '../../Main';
import {ROScene} from './ROScene';
import {TL, camAt, anchors, sfxEvents} from './state';

export const roPurifier: Topic = {tl: TL, Scene: ROScene, camAt, anchors, sfx: sfxEvents()};
