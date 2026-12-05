/** The screens reached from the bottom navigation: their header shows the logo, not a back button. */
const TOP_LEVEL = new Set(['/', '/visits', '/devices', '/warranties', '/more']);

function normalise(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

export function isTopLevel(pathname: string): boolean {
  return TOP_LEVEL.has(normalise(pathname));
}

/**
 * Where back goes when there is no history to go back through (the screen
 * was opened from a notification or a link): one level up, e.g. a device's
 * schedule form → the device → the devices list.
 */
export function parentPath(pathname: string): string {
  const path = normalise(pathname);
  return path.slice(0, path.lastIndexOf('/')) || '/';
}
