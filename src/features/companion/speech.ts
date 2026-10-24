import speech from './speech.json';

export const SPEECH = speech;

/** Replace {key} placeholders: fill('Chào {name}!', { name: 'Bi' }). */
export const fill = (line: string, vars: Record<string, string | number> = {}) => line.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
