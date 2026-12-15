import {Topic} from '../../Main';
import {InductionScene} from './InductionScene';
import {InductionHud} from './Hud';
import {TL, camAt, anchors, sfxEvents} from './state';

export const induction: Topic = {tl: TL, Scene: InductionScene, camAt, anchors, sfx: sfxEvents(), Hud: InductionHud};
