#!/bin/sh
set -eu
scratch=$(mktemp -d)
node cli.mjs
node cli.mjs --example > "$scratch/example.json"
node cli.mjs --batch "$scratch/example.json" > "$scratch/batch.json"
node --input-type=module - "$scratch" <<'JS'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=name=>JSON.parse(readFileSync(process.argv[2]+'/'+name+'.json'))
const report=read('batch'),ex=read('example')
assert.equal(report.distance,237)
assert.equal(report.rows[0].keepExtra,5)
assert.equal(report.rows.length,14)
assert.equal(report.rows.filter(r=>r.selectors).length,7)
for(const r of report.rows){
 if(r.status!=='forced'){assert(!r.selectors);continue}
 const [{start,end},{prefix,exact,suffix}]=r.selectors
 assert.equal(exact,r.exact)
 assert.equal(ex.target.slice(start-prefix.length,end+suffix.length),prefix+exact+suffix)
}
JS
node cli.mjs --joint results/conflict.json > "$scratch/joint.json"
grep '"cost": null' "$scratch/joint.json"
node cli.mjs --audit results/input.json > "$scratch/check.json"
cmp results/report.json "$scratch/check.json"
node cli.mjs --verify "$scratch/check.json"
if node cli.mjs --verify results/corrupt.json 2>"$scratch/error";then exit 1;fi
grep 'Report differs from replay' "$scratch/error"
node tests/edge.mjs
node tests/oracle.mjs > "$scratch/oracle.txt"
node tests/study.mjs > "$scratch/study.json"
node tests/counts.mjs > "$scratch/counts.txt"
for f in oracle.txt study.json counts.txt;do cmp results/$f "$scratch/$f";done
cat "$scratch/oracle.txt" "$scratch/counts.txt"
if [ "${TRANSCRIPTS:-0}" = 1 ];then node tests/transcripts.mjs;fi
if [ "${BENCH:-0}" = 1 ];then node tests/bench.mjs;fi
if [ "${BROWSER:-0}" = 1 ];then
 sh build.sh "$scratch/quotetrail"
 export CAPTURE=${CAPTURE:-$scratch/screens}
 STATIC_ROOT="$scratch/quotetrail" node tests/browser.mjs
 for f in "$CAPTURE"/*.json;do node cli.mjs --verify "$f";done
fi
echo 'Checks passed'
