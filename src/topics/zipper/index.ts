import {Topic} from '../../Main';
import {ZipperScene} from './ZipperScene';
import {ZipperHud} from './Hud';
import {TL, camAt, anchors, sfxEvents} from './state';

export const zipper: Topic = {tl: TL, Scene: ZipperScene, camAt, anchors, sfx: sfxEvents(), Hud: ZipperHud};
