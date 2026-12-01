'use strict';

const API = 'https://thunderstore.io/api/experimental';

async function check({ core }) {
  const { THUNDERSTORE_NAMESPACE, THUNDERSTORE_NAME, TAG } = process.env;
  const version = TAG.replace(/^v/, '');
  const response = await fetch(`${API}/package/${THUNDERSTORE_NAMESPACE}/${THUNDERSTORE_NAME}/${version}/`);
  if (response.status !== 200 && response.status !== 404) {
    throw new Error(`Version lookup failed: ${response.status} ${await response.text()}`);
  }
  const uploaded = response.status === 200;
  core.info(`Version ${version} uploaded: ${uploaded}`);
  core.setOutput('is_uploaded', uploaded);
}

module.exports = { check };
