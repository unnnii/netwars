import { useEffect, useState } from 'react';
import { getTelemetry } from '../game/stats';
import { useGame } from '../game/store';

/* ------------------------------------------------------------------ */
/*  SESSION POWER TRACE — rolling history of core power draw (watts)   */
/* ------------------------------------------------------------------ */

export const DRAW_SAMPLES = 56;
const DRAW_TICK_MS = 600;

let drawBuf: number[] = [];

function recordDraw(watts: number): void {
  if (drawBuf.length === 0) {
    for (let i = 0; i < DRAW_SAMPLES; i++) drawBuf.push(watts);
  } else {
    drawBuf.push(watts);
    if (drawBuf.length > DRAW_SAMPLES) drawBuf = drawBuf.slice(-DRAW_SAMPLES);
  }
}

/** Rolling power-draw history shared by the home hero and the rig telemetry view. */
export function usePowerTrace(liveDraw: number): number[] {
  const [hist, setHist] = useState<number[]>(() => {
    recordDraw(liveDraw);
    return drawBuf.slice();
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = useGame.getState().state;
      recordDraw(getTelemetry(s.hardware, s.software).powerDraw);
      setHist(drawBuf.slice());
    }, DRAW_TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    recordDraw(liveDraw);
    setHist(drawBuf.slice());
  }, [liveDraw]);

  return hist;
}

/** Hardware tier name shown on the server plate. */
export function serverClass(hwLevels: number): string {
  if (hwLevels <= 0) return 'BASIC_NODE';
  if (hwLevels <= 5) return 'RIG_NODE';
  if (hwLevels <= 11) return 'TOWER_NODE';
  return 'QUANTUM_NODE';
}
