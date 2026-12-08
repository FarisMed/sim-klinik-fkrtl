import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const directory = fileURLToPath(new URL('../../test-results/', import.meta.url));

export default class SafeReporter {
  rows = [];

  onTestEnd(test, result) {
    // Test titles are authored in source. Do not serialize errors, attachments or requests.
    const row = { title: test.title, line: test.location.line, status: result.status, durationMs: result.duration };
    this.rows.push(row);
    console.log(`${row.status}: ${row.title}`);
  }

  onStepEnd(_test, _result, step) {
    if (step.category === 'test.step' && step.error) console.log(`failed check: ${step.title}`);
  }

  onEnd(result) {
    mkdirSync(directory, { recursive: true });
    writeFileSync(`${directory}/uat-summary.json`, JSON.stringify({ status: result.status, tests: this.rows }, null, 2));
  }

  printsToStdio() { return true; }
}
