import {Topic} from '../../Main';
import {KettleScene} from './KettleScene';
import {KettleHud} from './Hud';
import {TL, camAt, anchors, sfxEvents} from './state';

export const kettle: Topic = {tl: TL, Scene: KettleScene, camAt, anchors, sfx: sfxEvents(), Hud: KettleHud};
