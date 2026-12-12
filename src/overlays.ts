// SPDX-License-Identifier: Apache-2.0
/** IDs are permanent in the WF1 overlay extension. Slider values are bytes. */
export const OVERLAYS = [
  { id: 1, name: 'Ink Grunge', hint: 'Chipped black ink and exposed flecks of paper.' },
  { id: 2, name: 'Cotton Paper', hint: 'Pressed fibers and a soft, warm paper tooth.' },
  { id: 3, name: 'Film Wear', hint: 'Hairline scratches, dust and worn emulsion.' },
  { id: 4, name: 'Limewash', hint: 'Layered brush marks and patches of dry plaster.' },
  { id: 5, name: 'Drifting Dust', hint: 'Specks of light drifting in and out of focus.' },
  { id: 6, name: 'Light Leak', hint: 'A warm wash of light spilling past the film gate.' },
] as const;
export interface OverlayConfig {
  id: typeof OVERLAYS[number]['id'];
  amount: number;
  scale: number;
  edges: number;
  motion: number;
}
export function defaultOverlay(id: OverlayConfig['id']): OverlayConfig {
  return { id, amount: 160, scale: 128, edges: 96, motion: id >= 5 ? 160 : 0 };
}

export function assertOverlay(overlay: OverlayConfig): void {
  if (!overlay || !OVERLAYS.some(item => item.id === overlay.id) ||
      [overlay.amount, overlay.scale, overlay.edges, overlay.motion].some(v => !Number.isInteger(v) || v < 0 || v > 255)) {
    throw new Error('Invalid texture overlay');
  }
}
