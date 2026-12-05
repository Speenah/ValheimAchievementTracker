'use strict';

const fs = require('fs');
const path = require('path');

const RELEASE_TAG = /^v(\d+)\.(\d+)\.(\d+)$/;

function compareTags(a, b) {
  const x = a.match(RELEASE_TAG).slice(1).map(Number);
  const y = b.match(RELEASE_TAG).slice(1).map(Number);
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

function currentTag(context) {
  const tag = context.ref.replace('refs/tags/', '');
  if (!RELEASE_TAG.test(tag)) throw new Error(`${context.ref} is not a release tag`);
  return tag;
}

async function releaseNotes({ github, context, core }) {
  const { owner, repo } = context.repo;
  const { data } = await github.rest.repos.generateReleaseNotes({ owner, repo, tag_name: currentTag(context) });
  const typed = (process.env.NOTES ?? '').replaceAll('\\n', '\n');
  const notes = typed ? `${typed}\n\n${data.body}` : data.body;
  core.info(notes);
  core.setOutput('notes', notes);
}

const DEV_SECTIONS = ['repo and ci', 'other changes', 'new contributors'];

function headingLevel(line) {
  return line.match(/^(#{1,6}) /)?.[1].length ?? 0;
}

function withoutDevSections(lines) {
  const kept = [];
  let skipLevel = 0;
  for (const line of lines) {
    const level = headingLevel(line);
    if (level && skipLevel && level <= skipLevel) skipLevel = 0;
    if (level && DEV_SECTIONS.includes(line.slice(level + 1).trim().toLowerCase())) skipLevel = level;
    if (skipLevel || line.startsWith('**Full Changelog**') || line.startsWith('<!--')) continue;
    kept.push(line.replace(/ by @\S+ in https:\/\/github\.com\/\S+\/pull\/\d+$/, ''));
  }
  return kept;
}

function withoutEmptyHeadings(lines) {
  const kept = [];
  for (const line of [...lines].reverse()) {
    const level = headingLevel(line);
    const next = kept.find(l => l.trim());
    if (level && (!next || (headingLevel(next) && headingLevel(next) <= level))) continue;
    kept.unshift(line);
  }
  return kept;
}

function section(tag, notes) {
  const lines = withoutEmptyHeadings(withoutDevSections(notes.split(/\r?\n/)));
  const body = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim().replace(/^#{1,5} /gm, heading => `#${heading}`);
  return body ? `## ${tag.replace(/^v/, '')}\n\n${body}\n` : null;
}

async function write({ github, context, core }) {
  const { owner, repo } = context.repo;
  const notes = process.env.RELEASE_NOTES;
  const tag = notes ? currentTag(context) : null;
  const releases = await github.paginate(github.rest.repos.listReleases, { owner, repo, per_page: 100 });
  const earlier = releases
    .filter(r => !r.draft && RELEASE_TAG.test(r.tag_name) && (!tag || compareTags(r.tag_name, tag) < 0))
    .sort((a, b) => compareTags(b.tag_name, a.tag_name));
  const sections = earlier.map(r => section(r.tag_name, r.body ?? ''));
  if (tag) sections.unshift(section(tag, notes));
  const markdown = `# Changelog\n\n${sections.filter(Boolean).join('\n')}`;
  const dist = path.join(process.env.GITHUB_WORKSPACE ?? '.', 'dist');
  fs.mkdirSync(dist, { recursive: true });
  fs.writeFileSync(path.join(dist, 'CHANGELOG.md'), markdown);
  core.info(markdown);
}

module.exports = { releaseNotes, write };
