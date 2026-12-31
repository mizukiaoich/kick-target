#!/bin/sh
# 画面で使う文字だけを抜き出した書体を作り直す(UIの文言を増やしたときに実行)。
# 必要: pip install fonttools brotli / 元の書体: RocknRoll One (SIL OFL 1.1)
set -e
[ -f /tmp/rock.ttf ] || curl -sLo /tmp/rock.ttf https://raw.githubusercontent.com/google/fonts/main/ofl/rocknrollone/RocknRollOne-Regular.ttf
cat src/ui/*.js src/game/*.js src/scene/*.js src/main.js index.html shared/stageConfig.js shared/courses.js > /tmp/glyphs.txt
pyftsubset /tmp/rock.ttf --text-file=/tmp/glyphs.txt --unicodes="U+0020-007E,U+3040-30FF,U+FF01,U+FF0B,U+301C,U+FF5E" --flavor=woff2 --output-file=src/styles/rocknroll-subset.woff2
ls -l src/styles/rocknroll-subset.woff2
