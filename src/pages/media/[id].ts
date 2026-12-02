import {readMedia} from '../../lib/cms/media.js';
export const prerender=false;
export const GET=({request,locals,params})=>readMedia(request,locals.runtime.env,params.id);
