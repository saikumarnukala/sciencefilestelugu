import {Topic} from '../../Main';
import {LighterScene} from './LighterScene';
import {LighterHud} from './Hud';
import {TL, camAt, anchors, sfxEvents} from './state';

export const lighter: Topic = {tl: TL, Scene: LighterScene, camAt, anchors, sfx: sfxEvents(), Hud: LighterHud};
