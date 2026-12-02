'use strict';

const fs = require('fs');
const path = require('path');

const LABELS = ['feature', 'bug'];
const RELEASE_TAG = /^v(\d+)\.(\d+)\.(\d+)$/;
const HAND_WRITTEN = require('../changelog.json');

function compareTags(a, b) {
  const [, ...x] = a.match(RELEASE_TAG);
  const [, ...y] = b.match(RELEASE_TAG);
  for (let i = 0; i < 3; i++) {
    if (x[i] !== y[i]) return Number(x[i]) - Number(y[i]);
  }
  return 0;
}

async function releaseTags({ github, owner, repo }) {
  const refs = await github.paginate(github.rest.git.listMatchingRefs, { owner, repo, ref: 'tags/v', per_page: 100 });
  return refs.map(r => r.ref.replace('refs/tags/', '')).filter(t => RELEASE_TAG.test(t)).sort(compareTags);
}

async function labeledPullTitles({ github, owner, repo, from, to }) {
  const { data: compare } = await github.rest.repos.compareCommitsWithBasehead({ owner, repo, basehead: `${from}...${to}` });
  const titles = [];
  for (const commit of compare.commits) {
    const { data: pulls } = await github.rest.repos.listPullRequestsAssociatedWithCommit({ owner, repo, commit_sha: commit.sha });
    for (const pull of pulls) {
      if (pull.labels.some(label => LABELS.includes(label.name))) titles.push(pull.title);
    }
  }
  return titles;
}

async function entriesFor({ github, owner, repo, tags, tag }) {
  const handWritten = HAND_WRITTEN[tag.replace(/^v/, '')];
  if (handWritten) return handWritten;
  const index = tags.indexOf(tag);
  if (index <= 0) return [];
  return labeledPullTitles({ github, owner, repo, from: tags[index - 1], to: tag });
}

function currentTag(context) {
  const tag = context.ref.replace('refs/tags/', '');
  if (!RELEASE_TAG.test(tag)) throw new Error(`${context.ref} is not a release tag`);
  return tag;
}

async function entries({ github, context }) {
  const { owner, repo } = context.repo;
  const tags = await releaseTags({ github, owner, repo });
  return entriesFor({ github, owner, repo, tags, tag: currentTag(context) });
}

async function write({ github, context, core }) {
  const { owner, repo } = context.repo;
  const tag = currentTag(context);
  const tags = (await releaseTags({ github, owner, repo })).filter(t => compareTags(t, tag) <= 0);
  if (tags.at(-1) !== tag) throw new Error(`Tag ${tag} not found`);
  const sections = [];
  for (const t of tags.toReversed()) {
    const lines = await entriesFor({ github, owner, repo, tags, tag: t });
    if (lines.length > 0) sections.push(`## ${t.replace(/^v/, '')}\n\n${lines.map(line => `- ${line}`).join('\n')}\n`);
  }
  const markdown = `# Changelog\n\n${sections.join('\n')}`;
  fs.writeFileSync(path.join(process.env.GITHUB_WORKSPACE ?? '.', 'CHANGELOG.md'), markdown);
  core.info(markdown);
}

module.exports = { entries, write };
