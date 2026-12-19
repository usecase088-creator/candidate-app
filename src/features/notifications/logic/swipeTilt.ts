// Velocity tilt for notification cards (client list 2026-12-18): the numbers in one place, kept pure for tests.
// Velocities are PanResponder's: pixels per millisecond.

/** The most a card leans, in degrees. */
export const MAX_TILT = 10;
/** Degrees per px/ms: 0.015 deg per px/s, the research spec's factor. */
const TILT_PER_VELOCITY = 15;
/** A drag past this share of the card's width commits. */
const COMMIT_SHARE = 0.35;
/** A flick faster than this (800 px/s) commits however short it is. */
const FLICK = 0.8;
/** The finger must move this far sideways before the card takes the touch. */
const SLOP = 12;

export function tiltFor(vx: number): number {
  return Math.max(-MAX_TILT, Math.min(MAX_TILT, vx * TILT_PER_VELOCITY));
}

export function shouldCommit(dx: number, vx: number, width: number): boolean {
  if (Math.abs(dx) >= width * COMMIT_SHARE) return true;
  return Math.abs(vx) >= FLICK && Math.sign(vx) === Math.sign(dx);
}

/** Sideways and clearly more sideways than up or down, so vertical scrolling is never taken. */
export function isHorizontalDrag(dx: number, dy: number): boolean {
  return Math.abs(dx) > SLOP && Math.abs(dx) > Math.abs(dy) * 1.5;
}
