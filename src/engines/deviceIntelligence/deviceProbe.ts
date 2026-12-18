import type { BrowserProbeSnapshot } from '../../types';

export async function runLiveBrowserProbe(sampleFrames = 60): Promise<BrowserProbeSnapshot> {
  const frameDeltas: number[] = [];

  await new Promise<void>((resolve) => {
    let lastTime = performance.now();
    let count = 0;
    const tick = (now: number) => {
      const delta = now - lastTime;
      lastTime = now;
      if (count > 2 && delta > 0 && delta < 250) {
        frameDeltas.push(delta);
      }
      count += 1;
      if (count >= sampleFrames) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  let estimatedRefreshRateHz: number | null = null;
  let frameJitterMs: number | null = null;

  if (frameDeltas.length > 5) {
    const avgDelta = frameDeltas.reduce((acc, v) => acc + v, 0) / frameDeltas.length;
    estimatedRefreshRateHz = Math.round(1000 / avgDelta);
    const variance =
      frameDeltas.reduce((acc, v) => acc + Math.pow(v - avgDelta, 2), 0) / frameDeltas.length;
    frameJitterMs = Number(Math.sqrt(variance).toFixed(2));
  }

  const nav = navigator as Navigator & { deviceMemory?: number };

  return {
    capturedAt: new Date().toISOString(),
    viewportWidthCss: window.innerWidth,
    viewportHeightCss: window.innerHeight,
    screenWidthCss: window.screen.width,
    screenHeightCss: window.screen.height,
    devicePixelRatio: Number((window.devicePixelRatio || 1).toFixed(2)),
    estimatedRefreshRateHz,
    frameJitterMs,
    hardwareConcurrency: navigator.hardwareConcurrency ?? null,
    deviceMemoryGb: nav.deviceMemory ?? null,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    userAgentSummary: navigator.userAgent
  };
}
