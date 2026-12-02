'use strict';

const API = 'https://api.nexusmods.com/v3';

async function nexus(path) {
  const response = await fetch(`${API}${path}`, { headers: { apikey: process.env.NEXUS_API_KEY } });
  if (!response.ok) {
    throw new Error(`GET ${path} failed: ${response.status} ${await response.text()}`);
  }
  return response.json();
}

async function check({ core }) {
  const { NEXUS_FILE_ID, VERSION } = process.env;
  const { data } = await nexus(`/mod-files/${NEXUS_FILE_ID}/versions`);
  const uploaded = data.versions.some(v => v.version === VERSION);
  core.info(`Version ${VERSION} uploaded: ${uploaded}`);
  core.setOutput('is_uploaded', uploaded);
}

module.exports = { check };
