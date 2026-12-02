import {
  onRequestPost,
  onRequestOptions,
} from "../../../functions/api/contact.js";
export const prerender = false;
export const POST = ({ request, locals }) =>
  onRequestPost({ request, env: locals.runtime.env });
export const OPTIONS = () => onRequestOptions();
