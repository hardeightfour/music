/**
 * Lets the installed app rotate.
 *
 * Android saves an installed web app's orientation when it's installed, and
 * the very first version of this app said "portrait". Phones that installed it
 * then can keep that lock long after the manifest changed. An installed app may
 * set its own orientation, so ask for "any" whenever it opens from the home
 * screen. In a browser tab the browser already follows auto-rotate.
 */
let status = 'not checked';

export function rotationStatus(): string {
  return status;
}

export async function allowRotation(): Promise<void> {
  const installed = ['standalone', 'fullscreen', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches);
  if (!installed) {
    status = 'browser tab, follows auto-rotate';
    return;
  }
  const orientation = screen.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
  if (!orientation?.lock) {
    status = 'installed app, follows the device';
    return;
  }
  try {
    await orientation.lock('any');
    status = 'installed app, rotation unlocked';
  } catch (e) {
    status = `installed app, unlock refused (${e instanceof Error ? e.name : 'error'})`;
  }
}
