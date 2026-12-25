export type HoverSide = 'top' | 'bottom' | 'left' | 'right';

export interface Size {
  width: number;
  height: number;
}
export interface Box {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

const OPPOSITE: Record<HoverSide, HoverSide> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

/**
 * The side a card should open on: the one asked for when it fits in the viewport, otherwise the
 * opposite side when that fits, otherwise whichever of the two has more room.
 */
export function resolveSide(side: HoverSide, trigger: Box, card: Size, viewport: Size, gap = 8): HoverSide {
  const room = (s: HoverSide) => {
    if (s === 'bottom') return viewport.height - trigger.bottom - gap - card.height;
    if (s === 'top') return trigger.top - gap - card.height;
    if (s === 'right') return viewport.width - trigger.right - gap - card.width;
    return trigger.left - gap - card.width;
  };
  const opposite = OPPOSITE[side];
  if (room(side) >= 0) return side;
  if (room(opposite) >= 0) return opposite;
  return room(opposite) > room(side) ? opposite : side;
}

/** A number of ms, or a function returning one so the value can change after setup. */
export type Delay = number | (() => number);

export interface HoverIntentOptions {
  /** Pointer must rest this long (ms) before the card opens. Default 700. */
  openDelay?: Delay;
  /** After the pointer leaves, wait this long (ms) before closing. Default 300. */
  closeDelay?: Delay;
}

export interface HoverIntent {
  /** Pointer entered the trigger or the card: open after the delay (and cancel a pending close). */
  enter(): void;
  /** Pointer left both: close after the delay (and cancel a pending open). */
  leave(): void;
  /** Open right away, e.g. on keyboard focus. */
  openNow(): void;
  /** Close right away, e.g. on Escape. */
  closeNow(): void;
  /** Cancel anything pending; call when the component is destroyed. */
  dispose(): void;
}

/** Debounces opening and closing so a card doesn't flash as the pointer passes over it. */
export function createHoverIntent(onChange: (open: boolean) => void, options: HoverIntentOptions = {}): HoverIntent {
  const { openDelay = 700, closeDelay = 300 } = options;
  const ms = (delay: Delay) => (typeof delay === 'function' ? delay() : delay);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isOpen = false;

  const setOpen = (open: boolean) => {
    if (open === isOpen) return;
    isOpen = open;
    onChange(open);
  };

  const clear = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  const schedule = (open: boolean, delay: number) => {
    clear();
    // Already there: the only job was to cancel whatever was pending.
    if (open === isOpen) return;
    if (delay <= 0) setOpen(open);
    else timer = setTimeout(() => ((timer = undefined), setOpen(open)), delay);
  };

  return {
    enter: () => schedule(true, ms(openDelay)),
    leave: () => schedule(false, ms(closeDelay)),
    openNow: () => schedule(true, 0),
    closeNow: () => schedule(false, 0),
    dispose: clear,
  };
}
