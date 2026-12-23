import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

/**
 * Prepares a release: raises the version, dates the "Unreleased" part of the changelog and writes it
 * to release-notes.md. Usage: node tools/release.ts patch|minor|major
 */
const kind = process.argv[2] ?? '';
if (!['patch', 'minor', 'major'].includes(kind)) throw new Error('Say which kind of release: patch, minor or major');

const changelog = readFileSync('CHANGELOG.md', 'utf8');
const [, before, notes, after] = /^([\s\S]*## \[Unreleased\]\n)([\s\S]*?)(\n## \[[\s\S]*)?$/.exec(changelog) ?? [];
if (!notes?.trim()) throw new Error('CHANGELOG.md has nothing under Unreleased');

execFileSync('npm', ['version', kind, '--no-git-tag-version'], { shell: true });
const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const date = new Date().toISOString().slice(0, 10);
writeFileSync('CHANGELOG.md', `${before}\n## [${version}] - ${date}\n\n${notes.trim()}\n${after ?? ''}`);
writeFileSync('release-notes.md', `${notes.trim()}\n`);
console.log(version);
