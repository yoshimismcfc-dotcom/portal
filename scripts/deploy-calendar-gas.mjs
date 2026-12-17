import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const targets = [
  { names: ['Code', 'コード'], type: 'SERVER_JS', path: 'Code.gs' },
  { names: ['Admin'], type: 'HTML', path: 'Admin.html' },
];

function matches(target, file) {
  return target.names.includes(file.name) && target.type === file.type;
}

function cleanFiles(content) {
  return content.files.map(({ name, type, source }) => ({ name, type, source }));
}

function fileSignature(files) {
  return files.map(({ name, type, source }) =>
    JSON.stringify([name, type, source.replace(/\r\n/g, '\n')])).sort().join('\n');
}

function releaseVersion(files) {
  const source = files.find(file => matches(targets[0], file))?.source;
  const version = source?.match(/\.setTitle\(['"]吉見SMC 予定・資料管理｜公開編集 (v\d+\.\d+(?:\.\d+)?)['"]\)/)?.[1];
  if (!version) throw new Error('Code.gs has no recognizable version in the public page title.');
  return version;
}

function webAppSettings(deployment, scriptId, deploymentId, publicUrl) {
  const config = deployment.deploymentConfig;
  const web = deployment.entryPoints?.find(entry => entry.entryPointType === 'WEB_APP')?.webApp;
  if (deployment.deploymentId !== deploymentId || config?.scriptId !== scriptId ||
      !Number.isInteger(config.versionNumber) || !config.manifestFileName ||
      web?.url !== publicUrl || !web.entryPointConfig?.access || !web.entryPointConfig?.executeAs) {
    throw new Error('The existing deployment, project, or public URL did not match.');
  }
  return JSON.stringify([config.manifestFileName, web.url,
    web.entryPointConfig.access, web.entryPointConfig.executeAs]);
}

export async function updateCalendar({ call, smoke, scripts, scriptId, deploymentId, commit, verifyOnly }) {
  const project = '/projects/' + scriptId;
  const deploymentPath = project + '/deployments/' + deploymentId;
  const contentPath = project + '/content';
  const publicUrl = 'https://script.google.com/macros/s/' + deploymentId + '/exec';
  const before = await call('GET', deploymentPath);
  const settings = webAppSettings(before, scriptId, deploymentId, publicUrl);
  const original = before.deploymentConfig;
  const deployedFiles = cleanFiles(await call('GET', contentPath + '?versionNumber=' + original.versionNumber));
  const headFiles = cleanFiles(await call('GET', contentPath));
  const deployedSignature = fileSignature(deployedFiles);
  const headSignature = fileSignature(headFiles);
  if (headSignature !== deployedSignature) {
    throw new Error('Apps Script HEAD differs from the deployed version. Review the unpublished edits before proceeding.');
  }
  if (!headFiles.some(file => file.name === 'appsscript' && file.type === 'JSON')) {
    throw new Error('The existing appsscript manifest was not found.');
  }
  const nextFiles = headFiles.map(file => {
    const replacement = targets.find(target => matches(target, file));
    return replacement ? { ...file, source: scripts[replacement.path] } : file;
  });
  if (!targets.every(target => nextFiles.filter(file => matches(target, file)).length === 1 &&
    scripts[target.path]?.trim())) {
    throw new Error('Code.gs or Admin.html could not be matched to a nonempty project file.');
  }
  const nextSignature = fileSignature(nextFiles);
  const previousRelease = releaseVersion(deployedFiles);
  const release = releaseVersion(nextFiles);
  await smoke(publicUrl, previousRelease);
  if (headSignature === nextSignature) return { result: 'already-current', release, version: original.versionNumber };
  if (release === previousRelease) {
    throw new Error('Source changes need a distinct Code.gs title version for the public verification.');
  }
  if (verifyOnly) return { result: 'ready', release, version: original.versionNumber };

  const assertDeployment = (deployment, expectedVersion) => {
    if (webAppSettings(deployment, scriptId, deploymentId, publicUrl) !== settings ||
        deployment.deploymentConfig.versionNumber !== expectedVersion) {
      throw new Error('The active version or public/execution settings did not match.');
    }
  };
  const updateDeployment = versionNumber => call('PUT', deploymentPath, {
    deploymentConfig: { ...original, versionNumber },
  });
  let createdVersion;
  let attemptedContent = false;
  try {
    assertDeployment(await call('GET', deploymentPath), original.versionNumber);
    if (fileSignature(cleanFiles(await call('GET', contentPath))) !== headSignature) {
      throw new Error('Apps Script HEAD changed during preflight.');
    }
    attemptedContent = true;
    await call('PUT', contentPath, { files: nextFiles });
    if (fileSignature(cleanFiles(await call('GET', contentPath))) !== nextSignature) {
      throw new Error('Apps Script HEAD did not match the requested files after upload.');
    }
    const version = await call('POST', project + '/versions', { description: release + ' / Git ' + commit });
    createdVersion = version.versionNumber;
    if (!Number.isInteger(createdVersion) || createdVersion <= original.versionNumber ||
        fileSignature(cleanFiles(await call('GET', contentPath + '?versionNumber=' + createdVersion))) !== nextSignature) {
      throw new Error('The new immutable version could not be verified.');
    }
    assertDeployment(await call('GET', deploymentPath), original.versionNumber);
    await updateDeployment(createdVersion);
    assertDeployment(await call('GET', deploymentPath), createdVersion);
    await smoke(publicUrl, release);
    return { result: 'deployed', release, version: createdVersion, previousVersion: original.versionNumber };
  } catch (error) {
    if (!attemptedContent) throw error;
    try {
      const current = await call('GET', deploymentPath);
      if (webAppSettings(current, scriptId, deploymentId, publicUrl) !== settings) {
        throw new Error('Deployment settings changed.');
      }
      if (createdVersion && current.deploymentConfig.versionNumber === createdVersion) {
        await updateDeployment(original.versionNumber);
      }
      assertDeployment(await call('GET', deploymentPath), original.versionNumber);
      const currentSignature = fileSignature(cleanFiles(await call('GET', contentPath)));
      if (currentSignature !== headSignature) {
        if (currentSignature !== nextSignature) throw new Error('Apps Script HEAD changed independently.');
        await call('PUT', contentPath, { files: headFiles });
        if (fileSignature(cleanFiles(await call('GET', contentPath))) !== headSignature) {
          throw new Error('The previous HEAD could not be verified.');
        }
      }
      await smoke(publicUrl, previousRelease);
    } catch (recoveryError) {
      throw new Error(error.message + ' Recovery could not be verified. Inspect Apps Script version ' +
        original.versionNumber + ': ' + recoveryError.message);
    }
    throw new Error(error.message + ' Previous public version restored and verified: ' + original.versionNumber);
  }
}

async function main() {
  const { GAS_SCRIPT_ID, GAS_DEPLOYMENT_ID, GAS_OAUTH_CLIENT_ID, GAS_OAUTH_CLIENT_SECRET,
    GAS_OAUTH_REFRESH_TOKEN, GITHUB_SHA, GAS_OPERATION } = process.env;
  if (!/^[A-Za-z0-9_-]+$/.test(GAS_SCRIPT_ID || '') || !/^AKfy[A-Za-z0-9_-]+$/.test(GAS_DEPLOYMENT_ID || '') ||
      !/^[a-f0-9]{40}$/.test(GITHUB_SHA || '') || !['verify', 'deploy'].includes(GAS_OPERATION)) {
    throw new Error('Set the Apps Script identifiers, commit, and verify or deploy operation.');
  }
  if (![GAS_OAUTH_CLIENT_ID, GAS_OAUTH_CLIENT_SECRET, GAS_OAUTH_REFRESH_TOKEN].every(Boolean)) {
    throw new Error('Apps Script OAuth credentials are missing from the production environment.');
  }
  const scripts = Object.fromEntries(await Promise.all(targets.map(async ({ path }) =>
    [path, await readFile(new URL('../calendar-gas/' + path, import.meta.url), 'utf8')])));
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: GAS_OAUTH_CLIENT_ID, client_secret: GAS_OAUTH_CLIENT_SECRET,
      refresh_token: GAS_OAUTH_REFRESH_TOKEN, grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!tokenResponse.ok) throw new Error('Google OAuth refresh failed (HTTP ' + tokenResponse.status + ').');
  const { access_token: accessToken } = await tokenResponse.json();
  if (!accessToken) throw new Error('Google OAuth returned no access token.');
  const call = async (method, url, body) => {
    const response = await fetch('https://script.googleapis.com/v1' + url, {
      method, headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error('Apps Script API ' + method + ' failed (HTTP ' + response.status + ').');
    return response.json();
  };
  const smoke = async (url, expected) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const response = await fetch(url + '?release_check=' + Date.now(),
          { signal: AbortSignal.timeout(15_000), headers: { 'Cache-Control': 'no-cache' } });
        const title = response.ok && (await response.text()).match(/<title[^>]*>([^<]*)<\/title>/i)?.[1];
        if (title && title.endsWith(' ' + expected)) return;
      } catch {
        // Release propagation and temporary network errors may resolve on retry.
      }
      if (attempt < 4) await new Promise(resolve => setTimeout(resolve, 3000));
    }
    throw new Error('The public web app title did not report ' + expected + '.');
  };
  const result = await updateCalendar({ call, smoke, scripts, scriptId: GAS_SCRIPT_ID,
    deploymentId: GAS_DEPLOYMENT_ID, commit: GITHUB_SHA, verifyOnly: GAS_OPERATION === 'verify' });
  console.log(JSON.stringify({ ...result, commit: GITHUB_SHA }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
