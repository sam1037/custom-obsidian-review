// Create the test vault, or reset it to its sample notes.
//
//   npm run test-vault
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { MARKER, fail, isTestVault, statAt, testVaultPath } from './vault-path.mjs';

/** The local date `offset` days from today, as YYYY-MM-DD. */
function day(offset) {
	const d = new Date();
	d.setHours(12, 0, 0, 0); // noon, so a clock change can't shift the date
	d.setDate(d.getDate() + offset);
	const pad = (n) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const { id: pluginId } = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));

/** Every file in a fresh test vault, by path. The review log's name and header match the plugin's defaults (HEADER in src/core/reviewlog.ts). */
function sampleFiles() {
	return {
		'.obsidian/community-plugins.json': `${JSON.stringify([pluginId])}\n`,
		'.obsidian/daily-notes.json': '{ "folder": "Daily", "format": "YYYY-MM-DD" }\n',

		'New laptop.md': `# New laptop

Bought to replace the old one.

## Reasons

Longer battery life and a better screen. ^reasons

## Doubts

It cost more than planned.
`,
		'Projects/Garden shed.md': `# Garden shed

## Lessons learnt

- Measure the base twice.
- Order the roof felt early. ^roof-felt
`,
		'Projects/Website redesign.md': `# Website redesign

Launched with a simpler home page.

## Open questions

Do visitors find the contact page?
`,
		'Reading/Slow productivity.md': `# Slow productivity

Do fewer things, at a natural pace. ^fewer-things
`,

		[`Daily/${day(-1)}.md`]: dailyNote(day(-1)),
		[`Daily/${day(0)}.md`]: dailyNote(day(0)),

		'_review_later.md': `%% Managed by Review Later. You can edit by hand: one review per line. %%
- [ ] [[New laptop]] was it worth it? due:: ${day(-12)}
- [ ] [[Garden shed#Lessons learnt]] due:: ${day(-1)}
- [ ] [[Website redesign]] check the visitor numbers due:: ${day(0)}
- [ ] [[Slow productivity#^fewer-things]] due:: ${day(0)}
- [x] [[Garden shed]] due:: ${day(0)} done:: ${day(0)}
- [ ] [[New laptop#Doubts]] due:: ${day(3)}
- [ ] [[Garden shed#^roof-felt]] before ordering for the next build due:: ${day(6)}
- [ ] [[Website redesign#Open questions]] due:: ${day(7)}
- [ ] [[New laptop]] still happy with it? due:: ${day(90)}
- [x] [[New laptop#^reasons]] due:: ${day(-30)} done:: ${day(-28)}
- [x] [[Slow productivity]] ticked by hand, without a done date due:: ${day(-1)}
- [ ] [[Deleted note]] the link doesn't resolve due:: ${day(2)}
- [ ] [[Garden shed#Missing heading]] the heading doesn't exist due:: ${day(2)}
- [ ] [[Slow productivity]] the date can't be read due:: someday
- [ ] [[Website redesign]] there's no due date
`,
	};
}

function dailyNote(date) {
	return `# ${date}

\`\`\`review
\`\`\`
`;
}

const vault = testVaultPath();
const exists = statAt(vault) !== null;

if (exists && !isTestVault(vault)) {
	fail(`Not touching ${vault}: this command didn't create it.
Move it away, or set REVIEW_LATER_TEST_VAULT to another path.`);
}
// Check the real location: a folder in the path may be a symlink into another vault.
let parent = dirname(vault);
while (!existsSync(parent)) parent = dirname(parent);
for (let dir = realpathSync(parent); dir !== dirname(dir); dir = dirname(dir)) {
	if (existsSync(join(dir, '.obsidian'))) {
		fail(`Not creating a test vault inside another vault: ${dir}
Set REVIEW_LATER_TEST_VAULT to a path outside it.`);
	}
}

if (exists) {
	// Keep the folder itself, which Obsidian may have open, and the marker, so an interrupted reset can be run again.
	for (const name of readdirSync(vault)) {
		if (name !== MARKER) rmSync(join(vault, name), { recursive: true, force: true, maxRetries: 3 });
	}
} else {
	mkdirSync(vault, { recursive: true });
	writeFileSync(join(vault, MARKER), 'Created by `npm run test-vault`, which deletes everything in this folder when it runs again.\n');
}

for (const [path, text] of Object.entries(sampleFiles())) {
	mkdirSync(dirname(join(vault, path)), { recursive: true });
	writeFileSync(join(vault, path), text);
}

console.log(`${exists ? 'Reset' : 'Created'} the test vault: ${vault}`);
console.log('Next: npm run install-vault');
