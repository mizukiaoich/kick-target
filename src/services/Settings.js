export const defaults = { bgmOn: true, bgmVolume: 60, seOn: true, seVolume: 80, vibration: true, hudPosition: 'top', screenSize: 100 };
export function sanitize(v) {
  const o = { ...defaults };
  for (const k of Object.keys(defaults)) if (typeof v?.[k] === typeof defaults[k]) o[k] = typeof v[k] === 'number' ? Math.min(100, Math.max(0, Math.round(v[k]))) : v[k];
  if (!['top', 'bottom'].includes(o.hudPosition)) o.hudPosition = 'top';
  o.screenSize = Math.max(70, o.screenSize);
  return o;
}
