import assert from 'node:assert/strict';
import test from 'node:test';
import { updateCalendar } from './deploy-calendar-gas.mjs';

const scriptId = 'script-id';
const deploymentId = 'AKfy-test';
const publicUrl = 'https://script.google.com/macros/s/AKfy-test/exec';
const code = version => "function doGet(){return HtmlService.createHtmlOutputFromFile('Admin')" +
  ".setTitle('吉見SMC 予定・資料管理｜公開編集 " + version + "')}";
const files = [
  { name: 'コード', type: 'SERVER_JS', source: code('v3.8.2') },
  { name: 'Admin', type: 'HTML', source: '<main>previous</main>' },
  { name: 'appsscript', type: 'JSON', source: '{"webapp":{"executeAs":"USER_DEPLOYING","access":"ANYONE_ANONYMOUS"}}' },
  { name: 'Extra', type: 'HTML', source: '<main>deployment-only file</main>' },
];

function fixture() {
  let head = structuredClone(files);
  let deployed = 16;
  const versions = new Map([[16, structuredClone(files)]]);
  const writes = [];
  const checks = [];
  const extraSettings = {
    entryPoints: [{ entryPointType: 'WEB_APP', webApp: {
      url: publicUrl, entryPointConfig: { access: 'ANYONE_ANONYMOUS', executeAs: 'USER_DEPLOYING' },
    } }],
  };
  return {
    writes, checks, versions, extraSettings,
    get head() { return head; },
    get deployed() { return deployed; },
    inputs: {
      scripts: { 'Code.gs': code('v3.8.3'), 'Admin.html': '<main>next</main>' },
      scriptId, deploymentId, commit: 'test-commit',
      async call(method, path, body) {
        if (method !== 'GET') writes.push({ method, path, body });
        if (path.endsWith('/deployments/' + deploymentId)) {
          if (method === 'PUT') {
            assert.deepEqual(body.deploymentConfig, {
              scriptId, versionNumber: body.deploymentConfig.versionNumber,
              manifestFileName: 'appsscript', description: 'Original description',
            });
            deployed = body.deploymentConfig.versionNumber;
          }
          return { deploymentId, deploymentConfig: {
            scriptId, versionNumber: deployed, manifestFileName: 'appsscript', description: 'Original description',
          }, ...extraSettings };
        }
        if (path.includes('?versionNumber=')) {
          return { files: structuredClone(versions.get(Number(path.split('=')[1]))) };
        }
        if (path.endsWith('/content')) {
          if (method === 'PUT') head = structuredClone(body.files);
          return { files: structuredClone(head) };
        }
        assert.equal(path, '/projects/script-id/versions');
        assert.equal(method, 'POST');
        versions.set(17, structuredClone(head));
        return { versionNumber: 17 };
      },
      async smoke(url, release) {
        assert.equal(url, publicUrl);
        checks.push(release);
        assert(versions.get(deployed)[0].source.includes(release));
      },
    },
  };
}

test('updates the existing deployment, keeps the manifest and extra files, and records the commit', async () => {
  const f = fixture();
  assert.deepEqual(await updateCalendar(f.inputs),
    { result: 'deployed', release: 'v3.8.3', version: 17, previousVersion: 16 });
  assert.deepEqual(f.head.slice(2), files.slice(2));
  assert.equal(f.head[0].name, 'コード');
  assert.equal(f.writes[1].body.description, 'v3.8.3 / Git test-commit');
  assert.deepEqual(f.checks, ['v3.8.2', 'v3.8.3']);
});

test('verify and a repeated release are read-only', async () => {
  const f = fixture();
  assert.equal((await updateCalendar({ ...f.inputs, verifyOnly: true })).result, 'ready');
  assert.equal((await updateCalendar({ ...f.inputs,
    scripts: { 'Code.gs': files[0].source, 'Admin.html': files[1].source },
  })).result, 'already-current');
  assert.deepEqual(f.writes, []);
});

test('leaves unpublished changes and a mismatched public URL untouched', async () => {
  const f = fixture();
  f.head[3].source += ' draft';
  await assert.rejects(updateCalendar(f.inputs), /unpublished edits/);
  f.extraSettings.entryPoints[0].webApp.url += '/unexpected';
  await assert.rejects(updateCalendar(f.inputs), /public URL/);
  assert.deepEqual(f.writes, []);
});

test('restores the previous deployment and HEAD when the new public version fails verification', async () => {
  const f = fixture();
  const smoke = async (url, release) => {
    if (release === 'v3.8.3') throw new Error('Failed public check.');
    return f.inputs.smoke(url, release);
  };
  await assert.rejects(updateCalendar({ ...f.inputs, smoke }), /restored and verified: 16/);
  assert.equal(f.deployed, 16);
  assert.deepEqual(f.head, files);
});

test('reconciles an uncertain API response after the deployment was updated', async () => {
  const f = fixture();
  const call = async (method, path, body) => {
    const response = await f.inputs.call(method, path, body);
    if (method === 'PUT' && body?.deploymentConfig?.versionNumber === 17) throw new Error('Timed out');
    return response;
  };
  await assert.rejects(updateCalendar({ ...f.inputs, call }), /restored and verified: 16/);
  assert.equal(f.deployed, 16);
  assert.deepEqual(f.head, files);
});
