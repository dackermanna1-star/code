// The browser's own sheet colors links with a:link / a.vstd, which outranks a plain "a { color }".
// links() lets our style sheets keep saying "a { ... }" the way people really wrote it.
export const links = css => css.replace(/(^|[\s},])a\{/g, '$1a:link,a.vstd{');
