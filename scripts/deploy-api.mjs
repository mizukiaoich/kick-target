// ランキングAPIを Cloudflare に公開する。D1データベースがなければ作り、テーブルを最新にしてから公開する。
// 必要な環境変数: CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID / ALLOWED_ORIGINS
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const NAME = 'kick-target', OUT = 'server/wrangler.generated.toml';
const origins = process.env.ALLOWED_ORIGINS;
if (!origins || !/^https:\/\/[a-z0-9.,:/-]+$/.test(origins)) { console.error('ALLOWED_ORIGINS に https://ユーザー名.github.io を指定してください'); process.exit(1); }
const run = (args, capture) => execFileSync('npx', ['wrangler', ...args], { encoding: 'utf8', stdio: ['ignore', capture ? 'pipe' : 'inherit', 'inherit'] });
const find = () => { const s = run(['d1', 'list', '--json'], true); return JSON.parse(s.slice(s.indexOf('['))).find((d) => d.name === NAME)?.uuid; };
let id = find();
if (!id) { run(['d1', 'create', NAME]); id = find(); }
if (!id) throw new Error('D1データベースを作成できませんでした');
writeFileSync(OUT, readFileSync('server/wrangler.toml', 'utf8').replace(/^ALLOWED_ORIGINS = .*$/m, `ALLOWED_ORIGINS = "${origins}"`).replace(/^database_id = .*$/m, `database_id = "${id}"`));
run(['d1', 'migrations', 'apply', NAME, '--remote', '-c', OUT]);
run(['deploy', '-c', OUT]);
