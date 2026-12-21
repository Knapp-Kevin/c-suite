import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';
import {offlineEnv} from '../tools/w1-gates.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

async function withServer(db, exercise) {
  const child = spawn(process.execPath, ['src/server.mjs'], {
    cwd: root, env: {...offlineEnv(process.env), PORT: '0', C_SUITE_DB_PATH: db},
    stdio: ['ignore', 'pipe', 'inherit']
  });
  const closed = once(child, 'close');
  const timer = setTimeout(() => child.kill('SIGKILL'), 20000);
  try {
    const lines = createInterface({input: child.stdout});
    const {value} = await lines[Symbol.asyncIterator]().next();
    const origin = /^C-Suite boardroom: (http:\/\/127\.0\.0\.1:\d+)$/.exec(value)?.[1];
    assert.ok(origin, 'Loopback server did not announce its address');
    async function command(action, params = {}) {
      const res = await fetch(origin + '/api/workspace', {
        method: 'POST', headers: {origin, 'content-type': 'application/json', 'x-boardroom-request': '1'},
        body: JSON.stringify({action, ...params}), signal: AbortSignal.timeout(5000)
      });
      assert.equal(res.status, 200, action);
      return res.json();
    }
    await exercise(command, origin);
  } finally {
    child.kill();
    try { await closed; } finally { clearTimeout(timer); }
  }
}

test('README no-inference exercise matches navigation and survives a fresh process', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'csuite-readme-'));
  const db = join(dir, 'workspace.sqlite');
  const name = 'Example Company', context = 'Fictional onboarding exercise';
  const title = 'Example operating constraint', body = 'This fictional company has one engineer.';
  let organizationId;
  try {
    await withServer(db, async (command, origin) => {
      const md = await readFile(join(root, 'README.md'), 'utf8');
      const steps = md.split('### Try the workspace without inference')[1].split('### ')[0];
      const html = await (await fetch(origin)).text();
      for (const id of ['nav-organization','nav-knowledge','createWorkspace','addKnowledge','listWorkspaces','openWorkspace']) {
        const label = new RegExp('<button id="' + id + '"[^>]*>([^<]+)</button>').exec(html)?.[1];
        assert.ok(label && steps.includes('**' + label + '**'), id);
      }
      assert.ok(html.includes('<summary>Paste text instead</summary>') && steps.includes('**Paste text instead**'));
      for (const sample of [name,context,title,body]) assert.ok(steps.includes(sample), sample);
      const {organization} = await command('create', {name, context});
      organizationId = organization.id;
      await command('addKnowledge', {organizationId, revision: organization.revision, title, body});
    });
    await withServer(db, async command => {
      const {organizations} = await command('list');
      assert.deepEqual(organizations.map(o => o.id), [organizationId]);
      const saved = await command('open', {organizationId});
      assert.equal(saved.organization.context, context);
      assert.deepEqual(saved.knowledge.map(k => [k.title,k.body]), [[title,body]]);
      assert.deepEqual(saved.artifacts, []);
    });
  } finally {
    await rm(dir, {recursive:true, force:true});
  }
});
