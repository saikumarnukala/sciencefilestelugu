import {Topic} from '../../Main';
import {SoapScene} from './SoapScene';
import {TL, camAt, anchors, sfxEvents} from './state';

export const soap: Topic = {tl: TL, Scene: SoapScene, camAt, anchors, sfx: sfxEvents()};
