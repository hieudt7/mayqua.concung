import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('feature flags', () => {
  it('keeps the dollhouse, nail salon and statue off by default', async () => {
    const { isFeatureOn } = await import('./features');
    expect([isFeatureOn('dollhouse'), isFeatureOn('nails'), isFeatureOn('statue')]).toEqual([false, false, false]);
  });

  it('turns features on from VITE_FEATURES_ON for a local try-out', async () => {
    vi.stubEnv('VITE_FEATURES_ON', 'nails, statue');
    const { isFeatureOn } = await import('./features');
    expect([isFeatureOn('dollhouse'), isFeatureOn('nails'), isFeatureOn('statue')]).toEqual([false, true, true]);
  });
});
