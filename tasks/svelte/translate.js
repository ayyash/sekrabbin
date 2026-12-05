// Svelte translate: collect translate('value', 'key') calls into keys.lang.json files.
// Plain node, no gulp. Usage from a client project (see angular/cli.js):
//   npx sekrab svelteTranslate
// or in code:
//   await require('@sekrab/bin/tasks/svelte/translate.js')(config)();
//
// For every language, keys already in extract.destination/keys.lang.json keep their values;
// new keys found in the ts and svelte files under extract.scan are added with the found value.

const fs = require('fs');
const path = require('path');
const { findFiles } = require('../files');

// match all translate('text', 'key',);
const _translateReg = /translate\(\s*'([^']*)'\s*,\s*'([^']*)'[\s,]*\)/gim;
// VER_NEXT: do toast meessages and Res.Get
// const _toastReg = /Toast.Show\(Error|Warning|Success)\('([^']*)'/gim;

module.exports = (options) => {
	const { languages } = options;
	const { scan, destination } = options.extract;

	return async function svelteTranslate() {
		// key => value found in the sources; the first source with a key wins
		const found = {};
		for (const source of findFiles(scan, ['.ts', '.svelte'])) {
			const content = fs.readFileSync(source, 'utf8');
			let match;
			while ((match = _translateReg.exec(content)) !== null) {
				if (!(match[2] in found)) found[match[2]] = match[1];
			}
		}

		for (const lang of languages) {
			const jsonPath = path.join(destination, `keys.${lang.name}.json`);
			const keys = fs.existsSync(jsonPath) ? JSON.parse(fs.readFileSync(jsonPath, 'utf8')) : {};

			let added = 0;
			for (const key in found) {
				if (!(key in keys)) {
					keys[key] = found[key];
					added++;
				}
			}

			fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
			fs.writeFileSync(jsonPath, JSON.stringify(keys, null, 4));
			console.log(`added ${added} keys to`, jsonPath);
		}
	};
};
