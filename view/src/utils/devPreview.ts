/**
 * True on the dev server started by hand, where no plugin will ever answer and the page plays its
 * part with sample values. The mode decides, as nothing in the page tells the game from a browser
 * while the scripts start: the plugin adds its functions once the page has loaded.
 */
export const IS_DEV_PREVIEW = import.meta.env.DEV && import.meta.env.MODE === 'development';
