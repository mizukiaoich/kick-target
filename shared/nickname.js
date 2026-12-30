// ニックネームの検査。端末とサーバーで共用。最終判断は必ずサーバー側で行う。
const NG = ['死ね', '殺す', 'きちがい', 'ちんこ', 'ちんぽ', 'まんこ', 'せっくす', 'おなにー', 'れいぷ', 'うんこ', 'がいじ', 'fuck', 'bitch', 'nigger', 'nigga', 'faggot', 'penis', 'vagina', 'porn', 'hitler', '運営', 'うんえい', '管理者'];
// 人名などの一部に現れやすい語(よしと=yoshito など)は、完全一致のときだけ拒否する
const NG_EXACT = ['しね', 'ころす', 'shit', 'rape', 'nazi', 'admin'];
const fold = (s) => s.normalize('NFKC').toLowerCase()
  .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
  .replace(/[ー・_\-\s]/g, '').replace(/0/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's');
const NGF = NG.map(fold), NGE = NG_EXACT.map(fold);
export function checkNickname(raw) {
  if (typeof raw !== 'string' || raw.length > 60) return { ok: false, message: 'ニックネームを入力してください。' };
  const name = raw.normalize('NFKC').trim(), n = [...name].length;
  if (n < 2 || n > 12) return { ok: false, message: 'ニックネームは2〜12文字で入力してください。' };
  if (!/^[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー々〆・A-Za-z0-9]+$/u.test(name)) return { ok: false, message: '使えるのは、ひらがな・カタカナ・漢字・英数字です。' };
  const f = fold(name);
  if (NGF.some((w) => f.includes(w)) || NGE.includes(f)) return { ok: false, message: 'このニックネームは使えません。別の名前にしてください。' };
  return { ok: true, name };
}
