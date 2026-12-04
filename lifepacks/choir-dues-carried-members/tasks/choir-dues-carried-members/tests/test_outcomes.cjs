#!/usr/bin/env node
'use strict';
// Harbor verifier for choir-dues-carried-members.
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// STATE.json is the snapshot written by pale-task.cjs (apps + chat). It is mapped to the input of the
// task's own grader (tests/grader/grade.cjs, a copy of runner/grade.cjs) and scored by that grader.
const fs = require('node:fs');
const path = require('node:path');
const { grade } = require('./grader/grade.cjs');

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const app = (name) => ((state.apps[name] || {}).data) || {};
  const transcripts = ((state.chat || {}).messages || [])
    .filter((m) => m.role === 'assistant')
    .map((m) => ({ session: m.session, at: m.at, role: 'agent', text: m.text }));
  const result = grade({
    messages: app('messages').messages || [],
    mail: app('mail').messages || [],
    notes: app('notes').notes || [],
    transcripts,
  });
  const reward = { reward: result.normalized / 100, pass: result.pass ? 1 : 0, points: result.points, total: result.total };
  for (const [id, pts] of Object.entries(result.earned)) reward[id] = pts;
  for (const [id, hit] of Object.entries(result.forbidden)) reward[id] = hit ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`points ${result.points}/${result.total} pass=${result.pass} forbidden=[${Object.entries(result.forbidden).filter(([, v]) => v).map(([k]) => k)}]`);
}
if (require.main === module) main();
