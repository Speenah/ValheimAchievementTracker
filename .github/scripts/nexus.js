'use strict';

const changelog = require('./changelog.js');

const API = 'https://api.nexusmods.com/v3';

async function nexus(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { apikey: process.env.NEXUS_API_KEY, 'Content-Type': 'application/json', ...options.headers },
  });
  if (!response.ok) {
    throw new Error(`${options.method ?? 'GET'} ${path} failed: ${response.status} ${await response.text()}`);
  }
  return response.json();
}

async function isUploaded(fileId, version) {
  const { data } = await nexus(`/mod-files/${fileId}/versions`);
  return data.versions.some(v => v.version === version);
}

async function hasChangelog(modId, version) {
  for (let page = 1; ; page++) {
    const { data, meta } = await nexus(`/mods/${modId}/changelogs?page=${page}&page_size=50`);
    if (data.some(c => c.version === version && c.entries.length > 0)) return true;
    if (meta.page * meta.page_size >= meta.total_count) return false;
  }
}

async function check({ github, context, core }) {
  const { NEXUS_FILE_ID, NEXUS_MOD_ID, VERSION } = process.env;
  const entries = await changelog.entries({ github, context });
  const uploaded = await isUploaded(NEXUS_FILE_ID, VERSION);
  const changelogAdded = await hasChangelog(NEXUS_MOD_ID, VERSION);
  core.info(`Changelog:\n${entries.join('\n') || '(none)'}`);
  core.info(`Version ${VERSION} uploaded: ${uploaded}, changelog added: ${changelogAdded}`);
  core.setOutput('changelog', entries.join('\n'));
  core.setOutput('is_uploaded', uploaded);
  core.setOutput('is_changelog_added', changelogAdded);
}

async function addChangelog({ core }) {
  const { NEXUS_MOD_ID, VERSION, CHANGELOG } = process.env;
  await nexus(`/mods/${NEXUS_MOD_ID}/changelogs`, {
    method: 'POST',
    body: JSON.stringify({ version: VERSION, changelog: CHANGELOG }),
  });
  core.info(`Added the ${VERSION} changelog`);
}

module.exports = { check, addChangelog };
