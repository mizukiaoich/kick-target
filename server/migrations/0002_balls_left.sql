-- 全クリア同士は残り球数の多い順にする。
-- score_key: 未クリア = 破壊枚数(0〜35) / 全クリア = 136 + 残り球数。以前の全クリアは一律136だった。
-- すでに受理済みの全クリア記録から、各自の最も多い残り球数を反映する(記録は消さない)。
UPDATE weekly_rankings SET score_key = 136 + COALESCE((
  SELECT MAX(json_extract(r.stage_results, '$[3].balls')) FROM weekly_records r
  WHERE r.player_id = weekly_rankings.player_id AND r.period_id = weekly_rankings.period_id AND r.cleared_all = 1), 0)
WHERE cleared_all = 1;
DELETE FROM score_counts WHERE score_key >= 136;
INSERT INTO score_counts (period_id, score_key, players)
  SELECT period_id, score_key, COUNT(*) FROM weekly_rankings WHERE cleared_all = 1 GROUP BY period_id, score_key;
