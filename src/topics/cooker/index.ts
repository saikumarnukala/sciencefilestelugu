import {Topic} from '../../Main';
import {CookerScene} from './CookerScene';
import {CookerHud} from './Hud';
import {TL, camAt, anchors, sfxEvents} from './state';

export const cooker: Topic = {tl: TL, Scene: CookerScene, camAt, anchors, sfx: sfxEvents(), Hud: CookerHud};
