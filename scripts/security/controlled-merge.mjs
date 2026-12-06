// Run locally with Node 22 and authenticated GitHub CLI. Default is read-only.
import { execFileSync } from 'node:child_process';
const repo = 'FarisMed/sim-klinik-fkrtl';
const [number, approvedSha, mode] = process.argv.slice(2);
function requireCondition(ok, message) { if (!ok) throw new Error(message); }
function gh(...args) { return execFileSync('gh', args, {encoding:'utf8', stdio:['ignore','pipe','inherit']}); }
function api(path) { return JSON.parse(gh('api', path)); }
requireCondition(/^[1-9][0-9]*$/.test(number || ''), 'Provide PR number');
requireCondition(/^[a-f0-9]{40}$/.test(approvedSha || ''), 'Provide explicitly reviewed full head SHA');
requireCondition(!mode || mode === '--merge', 'Unknown mode');
const root = 'repos/' + repo;
function snapshot() {
  const pr = api(root + '/pulls/' + number);
  requireCondition(pr.state === 'open' && !pr.draft && pr.base.ref === 'main' && pr.mergeable === true, 'PR must be open, ready and mergeable');
  requireCondition(pr.head.repo.full_name === repo && pr.head.sha === approvedSha, 'Unexpected repository or head SHA');
  const base = api(root + '/branches/main').commit.sha;
  const comparison = api(root + '/compare/' + base + '...' + approvedSha);
  requireCondition(comparison.status === 'ahead', 'Update branch from current main and rerun CI');
  return base;
}
const base = snapshot();
function verifyWorkflow(file, jobs) {
  const runs = api(root + '/actions/workflows/' + file + '/runs?event=pull_request&head_sha=' + approvedSha + '&per_page=100').workflow_runs;
  const run = runs.find(r => r.head_sha === approvedSha && r.pull_requests.some(p => p.number === Number(number) && p.base.sha === base));
  requireCondition(run && run.status === 'completed' && run.conclusion === 'success', 'Latest matching workflow not successful: ' + file);
  const result = api(root + '/actions/runs/' + run.id + '/attempts/' + run.run_attempt + '/jobs?per_page=100');
  requireCondition(result.total_count === result.jobs.length, 'Unexpected job pagination');
  requireCondition(jobs.every(name => result.jobs.some(j => j.name === name && j.conclusion === 'success')), 'Required jobs missing or unsuccessful');
  requireCondition(result.jobs.every(j => j.conclusion === 'success'), 'Workflow contains non-successful job');
}
verifyWorkflow('ci.yml', ['api','web']);
verifyWorkflow('branch-guard.yml', ['policy']);
requireCondition(snapshot() === base, 'main changed; repeat review');
console.log('CI and head verified. Human must review diff, security policy and approve this exact SHA.');
if (mode === '--merge') {
  requireCondition(process.env.CONFIRM_REVIEWED_SHA === approvedSha, 'Explicit human approval required: CONFIRM_REVIEWED_SHA');
  // GitHub enforces head SHA at merge; base can still race without native protection.
  gh('pr','merge',number,'--repo',repo,'--squash','--match-head-commit',approvedSha);
  console.log('Merge requested by authenticated operator.');
} else console.log('Read-only validation complete; no merge performed.');
