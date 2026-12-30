// 週間ランキングの期間。日本時間の月曜0:00から次の月曜0:00の直前まで。
const DAY = 86400000, JST = 9 * 3600000;
export function periodAt(now) {
  const day = Math.floor((now + JST) / DAY), monday = day - ((day + 3) % 7); // 1970-01-01 は木曜
  const startsAt = monday * DAY - JST;
  return { periodId: new Date(monday * DAY).toISOString().slice(0, 10), startsAt, endsAt: startsAt + 7 * DAY };
}
