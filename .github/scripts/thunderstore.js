'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const API = 'https://thunderstore.io/api/experimental';
const COMMUNITY = 'valheim';

async function thunderstore(endpoint, body) {
  const response = await fetch(`${API}${endpoint}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${process.env.THUNDERSTORE_TOKEN}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`${body ? 'POST' : 'GET'} ${endpoint} failed: ${response.status} ${await response.text()}`);
  }
  return response.json();
}

async function isUploaded(team, name, version) {
  const response = await fetch(`${API}/package/${team}/${name}/${version}/`);
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`Version lookup failed: ${response.status} ${await response.text()}`);
  return true;
}

async function categories(team, name) {
  const pkg = await thunderstore(`/package/${team}/${name}/`);
  const listing = pkg.community_listings.find(l => l.community === COMMUNITY);
  return listing.categories.map(c => c.slug ?? c);
}

async function uploadFile(zipPath) {
  const bytes = fs.readFileSync(zipPath);
  const { user_media: media, upload_urls: urls } = await thunderstore('/usermedia/initiate-upload/', {
    filename: path.basename(zipPath),
    file_size_bytes: bytes.length,
  });
  try {
    const parts = await Promise.all(urls.map(async part => {
      const chunk = bytes.subarray(part.offset, part.offset + part.length);
      const response = await fetch(part.url, {
        method: 'PUT',
        headers: { 'Content-MD5': crypto.createHash('md5').update(chunk).digest('base64') },
        body: chunk,
      });
      const etag = response.headers.get('etag');
      if (!response.ok || !etag) throw new Error(`Part ${part.part_number} failed: ${response.status} ${await response.text()}`);
      return { ETag: etag, PartNumber: part.part_number };
    }));
    await thunderstore(`/usermedia/${media.uuid}/finish-upload/`, { parts });
    return media.uuid;
  } catch (error) {
    await fetch(`${API}/usermedia/${media.uuid}/abort-upload/`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.THUNDERSTORE_TOKEN}` },
    });
    throw error;
  }
}

async function publish({ core }) {
  const { THUNDERSTORE_TEAM: team, THUNDERSTORE_PACKAGE: name, TAG, ZIP } = process.env;
  const version = TAG.replace(/^v/, '');
  if (await isUploaded(team, name, version)) {
    core.info(`${team}-${name}-${version} is already on Thunderstore`);
    return;
  }
  const communityCategories = await categories(team, name);
  core.info(`Categories: ${communityCategories.join(', ') || '(none)'}`);
  const uuid = await uploadFile(ZIP);
  const { package_version: published } = await thunderstore('/submission/submit/', {
    author_name: team,
    communities: [COMMUNITY],
    categories: [],
    community_categories: { [COMMUNITY]: communityCategories },
    has_nsfw_content: false,
    upload_uuid: uuid,
  });
  core.info(`Published ${team}-${name}-${version}: ${published.download_url}`);
}

module.exports = { publish };
