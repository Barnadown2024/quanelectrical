/** Keep JSON-LD script data inert without changing its parsed values. */
export const stringifyJsonLd = value => JSON.stringify(value).replace(/</g, '\\u003c');
