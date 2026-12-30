import { viewConfig } from '../config/viewConfig.js';
export const createHaptics = (settings) => (name) => { if (!settings.vibration) return; try { navigator.vibrate?.(viewConfig.vibration[name]); } catch { /* 非対応端末では何もしない */ } };
