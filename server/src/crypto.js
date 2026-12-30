const enc = new TextEncoder();
export async function sha256(s) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join(''); }
export const randomHex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
export function sameString(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
// 見間違えやすい文字(0 O 1 I)を除いた32文字 × 20桁 = 100ビット
const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newTransferCode = () => [...crypto.getRandomValues(new Uint8Array(20))].map((b) => ABC[b & 31]).join('').match(/.{4}/g).join('-');
export const normalizeCode = (s) => (typeof s === 'string' && s.length < 80 ? s.normalize('NFKC').toUpperCase().replace(/[^0-9A-Z]/g, '') : '');
