import {Topic} from '../../Main';
import {BatScene} from './BatScene';
import {BatHud} from './Hud';
import {TL, camAt, anchors, sfxEvents} from './state';

export const mosquitoBat: Topic = {tl: TL, Scene: BatScene, camAt, anchors, sfx: sfxEvents(), Hud: BatHud};
