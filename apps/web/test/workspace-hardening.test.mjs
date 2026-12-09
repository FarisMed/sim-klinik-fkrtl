import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
const page = readFileSync(new URL('../src/app/dashboard/page.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/app/dashboard/workspace.css', import.meta.url), 'utf8');

test('Copilot uses native modal and restores trigger focus on close', () => {
  assert.match(page, /dialog\.showModal\(\)/);
  assert.match(page, /<dialog[^>]*onClose=\{restoreCopilotFocus\}/);
  assert.match(page, /copilotTrigger\.current\?\.focus\(\)/);
  assert.match(page, /aria-haspopup="dialog" aria-expanded=\{copilotOpen\} aria-controls="workspace-copilot"/);
  assert.match(page, /copilotDialog\.current\?\.close\(\)/);
});
test('Copilot does not resize workspace and has mobile bottom drawer', () => {
  assert.match(page, /className="workspace-layout"/);
  assert.doesNotMatch(page + css, /workspace-layout--copilot/);
  assert.match(css, /\.workspace-copilot \{ position:fixed/);
  assert.match(css, /@media\(max-width:760px\) \{\s*\.workspace-copilot \{ inset:auto 0 0/);
  assert.match(css, /overflow-x:auto/);
});
test('Copilot remains inactive and displays readable module labels', () => {
  assert.match(page, /Model AI belum aktif/);
  assert.match(page, /moduleLabels\[activeTab\]/);
  assert.match(page, /clinical: 'Rekam Medis'/);
  const panel = page.slice(page.indexOf('<dialog'), page.indexOf('</dialog>'));
  assert.doesNotMatch(panel, /<input|<textarea|fetch\(|accessToken|userId/);
});
