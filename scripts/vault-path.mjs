// Where the test vault is, and how the scripts recognise it.
import { lstatSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, normalize } from 'node:path';

/** Written into the vault when it's created. A folder without it is never reset, or installed to by default. */
export const MARKER = '.review-later-test-vault';

/** The test vault's path: $REVIEW_LATER_TEST_VAULT, or a folder in Documents. */
export function testVaultPath() {
	const path = process.env.REVIEW_LATER_TEST_VAULT || join(homedir(), 'Documents', 'review-later-test-vault');
	if (!isAbsolute(path)) fail(`REVIEW_LATER_TEST_VAULT must be an absolute path: ${path}`);
	return normalize(path);
}

/** What's at `path` itself (a symlink isn't followed), or null when there's nothing. */
export function statAt(path) {
	return lstatSync(path, { throwIfNoEntry: false }) ?? null;
}

/** Whether `path` is a real folder that the test-vault command created. */
export function isTestVault(path) {
	return !!statAt(path)?.isDirectory() && !!statAt(join(path, MARKER))?.isFile();
}

export function fail(message) {
	console.error(message);
	process.exit(1);
}
