import test from 'node:test';
import assert from 'node:assert/strict';
import { APP_BIN, resolveShell } from './shellResolver';

test('resolves bash cleanly even when /usr/bin/login is missing', () => {
  const result = resolveShell({
    preferredShell: 'auto',
    bootstrapInstalled: true,
    loginBinaryPresent: false,
    allowSystemFallback: true,
    installedShells: ['bash', 'sh'],
  });
  assert.equal(result.status, 'resolved');
  assert.equal(result.executable, `${APP_BIN}/bash`);
  assert.equal(result.isFallbackSystemShell, false);
  assert.equal(result.diagnostics.some((d) => d.includes('login binary absent')), true);
});

test('falls back through bash -> zsh -> fish -> sh order', () => {
  const result = resolveShell({
    preferredShell: 'auto',
    bootstrapInstalled: true,
    loginBinaryPresent: false,
    allowSystemFallback: true,
    installedShells: ['fish', 'sh'],
  });
  assert.equal(result.status, 'resolved');
  assert.equal(result.executable, `${APP_BIN}/fish`);
});

test('honors explicit preferred shell when installed', () => {
  const result = resolveShell({
    preferredShell: 'zsh',
    bootstrapInstalled: true,
    loginBinaryPresent: false,
    allowSystemFallback: true,
    installedShells: ['bash', 'zsh', 'sh'],
  });
  assert.equal(result.status, 'resolved');
  assert.equal(result.executable, `${APP_BIN}/zsh`);
});

test('returns /system/bin/sh rescue shell when bootstrap missing and fallback enabled', () => {
  const result = resolveShell({
    preferredShell: 'auto',
    bootstrapInstalled: false,
    loginBinaryPresent: false,
    allowSystemFallback: true,
    installedShells: [],
  });
  assert.equal(result.status, 'resolved');
  assert.equal(result.executable, '/system/bin/sh');
  assert.equal(result.isFallbackSystemShell, true);
});

test('returns actionable missing_bootstrap error when no shell exists and fallback disabled', () => {
  const result = resolveShell({
    preferredShell: 'auto',
    bootstrapInstalled: false,
    loginBinaryPresent: false,
    allowSystemFallback: false,
    installedShells: [],
  });
  assert.equal(result.status, 'missing_bootstrap');
  assert.ok(result.remediation.includes('bootstrap-aarch64.zip'));
});
