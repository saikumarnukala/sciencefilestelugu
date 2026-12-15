import {Topic} from '../../Main';
import {MixerScene} from './MixerScene';
import {TL, camAt, anchors, sfxEvents} from './state';

export const mixer: Topic = {tl: TL, Scene: MixerScene, camAt, anchors, sfx: sfxEvents()};
