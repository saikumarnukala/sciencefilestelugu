import {Topic} from '../../Main';
import {LockScene} from './LockScene';
import {TL, camAt, anchors, sfxEvents} from './state';

export const pinLock: Topic = {tl: TL, Scene: LockScene, camAt, anchors, sfx: sfxEvents()};
