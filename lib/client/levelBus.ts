/**
 * Tiny pub/sub for the live mic level (0..1). The 3D orb and the level ring read it every frame
 * without causing React re-renders.
 */
type Listener = (level: number) => void;

let current = 0;
const listeners = new Set<Listener>();

export function setLevel(level: number): void {
  current = Math.max(0, Math.min(1, level));
  for (const l of listeners) l(current);
}

export function getLevel(): number {
  return current;
}

export function subscribeLevel(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
