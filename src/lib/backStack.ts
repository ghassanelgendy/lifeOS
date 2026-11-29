import { useEffect, useRef } from 'react';

/**
 * Stack of open "layers" (sheets, dialogs, drawers, selection modes), newest on top, so the Android
 * system back button/gesture can close the topmost one before navigating
 * (see src/lib/androidBack.ts). Only Android reads it; on other platforms registering does nothing.
 */

/** `null` = the layer cannot be stepped back from: back leaves the app and the layer stays. */
export type BackHandler = (() => void) | null;

export interface BackLayer {
  readonly blocking: boolean;
  close(): void;
}

const layers: BackLayer[] = [];

export function topBackLayer(): BackLayer | undefined {
  return layers[layers.length - 1];
}

/** Adds a layer on top of the stack and returns the function that removes it. */
export function pushBackLayer(layer: BackLayer): () => void {
  layers.push(layer);
  return () => {
    const index = layers.indexOf(layer);
    if (index !== -1) layers.splice(index, 1);
  };
}

/**
 * Registers a layer while `open` is true. `onBack` may change on every render without moving the
 * layer in the stack.
 */
export function useBackLayer(open: boolean, onBack: BackHandler): void {
  const onBackRef = useRef(onBack);
  useEffect(() => {
    onBackRef.current = onBack;
  });
  const blocking = onBack === null;
  useEffect(() => {
    if (!open) return;
    return pushBackLayer({ blocking, close: () => onBackRef.current?.() });
  }, [open, blocking]);
}
