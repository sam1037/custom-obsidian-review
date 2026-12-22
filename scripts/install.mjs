// Build the plugin, copy it into a vault and reload it in Obsidian.
//
//   npm run install-vault                       # the test vault
//   npm run install-vault -- "/path/to/vault"   # another vault
import { execSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail, isTestVault, testVaultPath } from './vault-path.mjs';

process.chdir(join(dirname(fileURLToPath(import.meta.url)), '..'));

const named = process.argv[2];
const vault = named ? resolve(named) : testVaultPath();

if (!named && !isTestVault(vault)) {
	fail(`No test vault at ${vault}
Create it with: npm run test-vault
To install to another vault, name it: npm run install-vault -- "/path/to/vault"`);
}
if (!existsSync(join(vault, '.obsidian'))) fail(`Not an Obsidian vault: ${vault}`);

try {
	execSync('npm run build', { stdio: 'inherit' });
} catch {
	fail('Build failed; nothing was installed.');
}

const { id } = JSON.parse(readFileSync('manifest.json', 'utf8'));
const dest = join(vault, '.obsidian', 'plugins', id);
mkdirSync(dest, { recursive: true });
for (const file of ['main.js', 'manifest.json', 'styles.css']) copyFileSync(file, join(dest, file));
console.log(`Copied to ${dest}`);

// The Obsidian CLI exits with 0 even when it fails, so its output has to be checked too.
const reload = spawnSync('obsidian', [`vault=${basename(vault)}`, 'plugin:reload', `id=${id}`], {
	encoding: 'utf8',
	timeout: 10_000,
});
const output = `${reload.stdout ?? ''}${reload.stderr ?? ''}`.trim();
if (reload.status === 0 && !/error|not found/i.test(output)) {
	console.log(`Reloaded ${id} in Obsidian`);
} else {
	console.log(`Couldn't reload automatically${output ? ` (${output})` : ''}: reload the plugin in Obsidian by hand`);
}
