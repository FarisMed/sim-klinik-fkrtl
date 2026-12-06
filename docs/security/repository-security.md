# Compensating repository controls (SEC-02)
Status: partial mitigation, not native branch protection. GitHub Free private repository.
- Install local hooks on every clone: `sh scripts/install-hooks.sh` or `powershell -File scripts/install-hooks.ps1`. Verify with `git config --get core.hooksPath`. Hooks can be bypassed; API/web writes do not run them.
- Repository policy workflow detects suspicious main updates after the fact; it cannot prevent or undo them. Use squash merges only. Metadata delays may cause false alarms; investigate rather than auto-revert.
- Preserve existing CI audit gates, tests and builds. Review workflow, auth/RBAC, migrations and integration changes manually; never commit real patient data or credentials.
- Controlled merge: install/authenticate GitHub CLI and Node 22. Human reviews exact full head SHA, verifies CI and runs `node scripts/security/controlled-merge.mjs PR SHA` (read-only). Only after explicit approval set CONFIRM_REVIEWED_SHA to that SHA and append --merge. Never use --admin. Do not use UI merge/direct push as routine alternatives. The first guard PR requires manual bootstrap review because the workflow may not yet exist on main.
- A PR can modify its own checks; review CI and guard diffs against main. The script is voluntary, cannot guarantee review identity, and cannot atomically lock main against races. Keep write access minimal. No deployment is authorized.
- On policy failure: stop merges/deployments, inspect commits and actor, preserve logs, rotate exposed secrets if needed, and obtain owner approval for remediation. Never automatically reset main.
- SEC-02 remains partial until server-enforced rules are independently verified.
