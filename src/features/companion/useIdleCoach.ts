import { useEffect, useRef } from 'react';

/**
 * Speaks `steps` one by one while the child does nothing: the first after `firstMs` of no touch, then every `gapMs`.
 * Any tap restarts the wait (but not the sequence, so repeated slips keep getting new help). Stops after the last step.
 * `resetKey` (e.g. the question id) restarts the whole sequence.
 */
export function useIdleCoach({ active, resetKey, steps, say, firstMs = 9000, gapMs = 13000, onStep }: { /** Called with the index of each step as it is spoken. */ onStep?: (i: number) => void; active: boolean; resetKey: string; steps: string[]; say: (text: string) => void; firstMs?: number; gapMs?: number }) {
  const sayRef = useRef(say);
  sayRef.current = say;
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const stepCb = useRef(onStep);
  stepCb.current = onStep;
  const index = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    index.current = 0;
  }, [resetKey]);

  useEffect(() => {
    if (!active) return;
    const schedule = (ms: number) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        const text = stepsRef.current[index.current];
        if (text === undefined) return;
        stepCb.current?.(index.current);
        index.current++;
        sayRef.current(text);
        schedule(gapMs);
      }, ms);
    };
    const touch = () => index.current < stepsRef.current.length && schedule(firstMs);
    schedule(firstMs);
    window.addEventListener('pointerdown', touch, true);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('pointerdown', touch, true);
    };
  }, [active, resetKey, firstMs, gapMs]);
}
