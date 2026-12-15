import {Topic} from '../../Main';
import {FlaskScene} from './FlaskScene';
import {FlaskHud} from './Hud';
import {TL, camAt, anchors, sfxEvents} from './state';

export const flask: Topic = {tl: TL, Scene: FlaskScene, camAt, anchors, sfx: sfxEvents(), Hud: FlaskHud};
