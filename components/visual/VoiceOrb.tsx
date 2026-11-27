'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getLevel } from '@/lib/client/levelBus';
import { createOrbScene, type OrbMode, type OrbScene } from './orbScene';

export type { OrbMode } from './orbScene';

/**
 * Decorative Three.js particle orb that breathes with the mic level and changes colour with the
 * conversation state. three.js is code-split (dynamic import) so it never blocks the first paint;
 * falls back to a CSS glow without WebGL, and renders a single still frame for reduced motion.
 */
export function VoiceOrb({ mode, className = '' }: { mode: OrbMode; className?: string }): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<OrbScene | null>(null);
  const modeRef = useRef(mode);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    modeRef.current = mode;
    sceneRef.current?.setMode(mode);
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let cleanup: (() => void) | null = null;

    void import('three')
      .then((THREE) => {
        if (disposed) return;
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const scene = createOrbScene(THREE, canvas, { reduceMotion: reduce, getLevel });
        if (!scene) {
          setFailed(true);
          return;
        }
        scene.setMode(modeRef.current);
        sceneRef.current = scene;
        cleanup = () => {
          scene.dispose();
          sceneRef.current = null;
        };
      })
      .catch(() => setFailed(true));

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  return (
    <div className={`pointer-events-none ${className}`} aria-hidden="true">
      {failed ? (
        <div className="size-full rounded-full bg-[radial-gradient(circle,rgb(176_21_61/0.55),rgb(109_0_26/0.2)_45%,transparent_70%)] blur-xl" />
      ) : (
        <canvas ref={canvasRef} className="size-full" />
      )}
    </div>
  );
}
