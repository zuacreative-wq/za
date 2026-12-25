import test from 'node:test';
import assert from 'node:assert/strict';
import { APP_HOME } from './shellResolver';
import { createInitialFs, executeCommand } from './virtualFs';

test('supports pwd, mkdir, cd, echo INFIN8, and bash --version', () => {
  let fs = createInitialFs();
  let cwd = APP_HOME;
  let env = { HOME: APP_HOME, PATH: '/data/data/com.infin8.termux/files/usr/bin' };

  let res = executeCommand('pwd', { cwd, env, fs, history: [], shellName: 'bash' });
  assert.equal(res.lines[0]?.text, APP_HOME);

  res = executeCommand('echo INFIN8', { cwd: res.cwd, env: res.env, fs: res.fs, history: [], shellName: 'bash' });
  assert.equal(res.lines[0]?.text, 'INFIN8');

  res = executeCommand('mkdir testdir && cd testdir && pwd', { cwd: res.cwd, env: res.env, fs: res.fs, history: [], shellName: 'bash' });
  assert.equal(res.cwd, `${APP_HOME}/testdir`);
  assert.equal(res.lines[0]?.text, `${APP_HOME}/testdir`);

  res = executeCommand('bash --version', { cwd: res.cwd, env: res.env, fs: res.fs, history: [], shellName: 'bash' });
  assert.ok(res.lines[0]?.text.includes('GNU bash'));
});

test('supports ls, cat, grep, and rm -r safely', () => {
  const fs = createInitialFs();
  const env = { HOME: APP_HOME, PATH: '/data/data/com.infin8.termux/files/usr/bin' };

  const lsRes = executeCommand('ls', { cwd: APP_HOME, env, fs, history: [], shellName: 'bash' });
  assert.ok(lsRes.lines[0]?.text.includes('notes.txt'));

  const grepRes = executeCommand('grep Galaxy notes.txt', { cwd: APP_HOME, env, fs, history: [], shellName: 'bash' });
  assert.ok(grepRes.lines[0]?.text.includes('Samsung Galaxy A07'));

  const rmFail = executeCommand('rm projects', { cwd: APP_HOME, env, fs, history: [], shellName: 'bash' });
  assert.ok(rmFail.lines[0]?.text.includes('Is a directory'));

  const rmOk = executeCommand('rm -r projects', { cwd: APP_HOME, env, fs, history: [], shellName: 'bash' });
  assert.equal(rmOk.fs[`${APP_HOME}/projects`], undefined);
});

test('supports whoami and reports honest pkg update custom-prefix diagnosis', () => {
  const fs = createInitialFs();
  const env = { HOME: APP_HOME, PATH: '/data/data/com.infin8.termux/files/usr/bin' };

  const whoRes = executeCommand('whoami', { cwd: APP_HOME, env, fs, history: [], shellName: 'bash' });
  assert.equal(whoRes.lines[0]?.text, 'u0_a312');

  const pkgRes = executeCommand('pkg update', { cwd: APP_HOME, env, fs, history: [], shellName: 'bash' });
  const combined = pkgRes.lines.map((l) => l.text).join('\n');
  assert.ok(combined.includes('browser preview'));
  assert.ok(combined.includes('libapt-pkg.so: 27 hardcoded hits'));
  assert.ok(combined.includes('id -u == 0'));
  assert.ok(combined.includes('proot 5.1.107.105'));
  assert.ok(combined.includes('PrefixIsolationManager.kt'));
});
