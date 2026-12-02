import { onRequestGet } from "../../../functions/api/reviews.js";
export const prerender = false;
export const GET = ({ locals }) => onRequestGet({ env: locals.runtime.env });
