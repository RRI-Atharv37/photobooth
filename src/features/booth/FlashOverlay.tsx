import { flashSignal } from '../../core/camera/flash';

export function FlashOverlay() {
  const flash = flashSignal.value;
  if (flash === null) return null;
  return (
    <div
      key={flash.key}
      class={
        flash.enabled ? 'flash-overlay flash-overlay--full' : 'flash-overlay flash-overlay--blink'
      }
      aria-hidden="true"
    />
  );
}
