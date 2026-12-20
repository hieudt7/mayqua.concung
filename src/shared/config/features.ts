/**
 * Feature flags (build time). A feature that is off is hidden everywhere: its card in the games list, the buttons that
 * lead to it, and its route (a direct link goes back to /games). Its code stays, so turning it on again is one line.
 *
 * For a local try-out without editing this file: VITE_FEATURES_ON=dollhouse,nails npm run dev
 */
const FLAGS = {
  /** Trang trí nhà (/dollhouse) — hidden for now. */
  dollhouse: false,
  /** Tiệm Nail (/creative/nails) — hidden for now. */
  nails: false,
  /** Tô tượng (/creative/statue) — hidden for now. */
  statue: false,
};

export type Feature = keyof typeof FLAGS;

const forcedOn = new Set(String(import.meta.env.VITE_FEATURES_ON ?? '').split(',').map((s) => s.trim()).filter(Boolean));

export const isFeatureOn = (f: Feature): boolean => FLAGS[f] || forcedOn.has(f);
