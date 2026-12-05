// Extract translation terms into the locale files. Plain node, no gulp.
// Usage from a client project (see angular/cli.js):
//   npx sekrab extract
// or in code:
//   await require('@sekrab/bin/tasks/angular/extract.js')(config)();
//
// Steps:
// 1. for every language without a locale file (prefix-lang.js), copy the default language file,
//    switching its locale id and language name
// 2. scan the ts and html files for "'value' | translate:'key'" and, for every key not yet in
//    a locale file, add "key: 'value'," before "// inject:translations" in that file

const fs = require('fs');
const path = require('path');
const { findFiles } = require('../files');

const _translateReg = /\s*["']([\w\d?.,!\s\(\)]+)["']\s*\|\s*translate:['"]([\w]+)['"]\s*/gim;

/*
nice to have
catch count
['"]?([\w\d?.,!\s\(\)]+)['"]?\s*\|\s*translate:['"]([\w]+)['"]:(\d+)


catch select
["']?([\w\d?.,!\s\(\)]+)["']?\s*\|\s*translate:['"]([\w]+)['"]:null:["']([\w\d?.,!\s\(\)]+)["']


catch normal
['"]?([\w\d?.,!\s\(\)]+)['"]?\s*\|\s*translate:['"]([\w]+)['"][^:]
*/

const startTag = '// inject:translations';
const endTag = '// endinject';

module.exports = (options) => {
	const { prefix, languages } = options;
	const { scan, destination } = options.extract;

	const localeFile = (lang) => path.join(destination, `${prefix}-${lang.name}.js`);

	// 1. copy the default language file for a language that has none
	const createMissing = (lang) => {
		const file = localeFile(lang);
		if (fs.existsSync(file)) return;

		const defaultLanguage = languages.find((x) => x.isDefault);
		// replace 'ar-JO' with 'fr-CA'
		const content = fs.readFileSync(localeFile(defaultLanguage), 'utf8')
			.replace(`'${defaultLanguage.localeId}'`, `'${lang.localeId}'`)
			.replace(`'${defaultLanguage.name}'`, `'${lang.name}'`);

		fs.writeFileSync(file, content);
		console.log('created', file);
	};

	// 2. add the new keys found in the sources to one locale file
	const extractTo = (lang, sources) => {
		const file = localeFile(lang);
		const destinationText = fs.readFileSync(file, 'utf8');

		const start = destinationText.indexOf(startTag);
		const end = destinationText.indexOf(endTag, start);
		if (start < 0 || end < 0) {
			console.log(`no "${startTag}" ... "${endTag}" in ${file}, skipped`);
			return;
		}

		// one group of lines per source file that has new keys
		const allKeys = [];
		const groups = [];
		for (const source of sources) {
			const content = fs.readFileSync(source, 'utf8');
			const keys = [];
			let match;
			while ((match = _translateReg.exec(content))) {
				const key = match[2];
				// skip keys already in the locale file, or already found in another source
				if (destinationText.indexOf(key + ':') < 0 && allKeys.indexOf(key) < 0) {
					allKeys.push(key);
					keys.push(`${key}: '${match[1]}',`);
				}
			}
			if (keys.length) groups.push(keys.join('\n'));
		}

		if (!groups.length) {
			console.log('no new keys', file);
			return;
		}

		// the new keys replace whatever was between the tags, then the tags move after them,
		// so the keys stay in the file and the next run adds after them
		const eol = destinationText.includes('\r\n') ? '\r\n' : '\n';
		const lineStart = destinationText.lastIndexOf('\n', start) + 1;
		const indent = destinationText.substring(lineStart, start).match(/^\s*/)[0];

		const injected =
			eol + indent + groups.join(eol + indent) +
			eol + indent + startTag + ' \n   ' + endTag;

		fs.writeFileSync(
			file,
			destinationText.substring(0, start) + injected + destinationText.substring(end + endTag.length)
		);
		console.log(`added ${allKeys.length} keys to`, file);
	};

	// first create missing files, then add the keys
	return async function extract() {
		languages.forEach(createMissing);
		const sources = findFiles(scan, ['.ts', '.html']);
		languages.forEach((lang) => extractTo(lang, sources));
	};
};
