// Shared file helpers for the plain node tasks.

const fs = require('fs');
const path = require('path');

// all files under a folder with one of the extensions, sorted, grouped in extension order
// e.g. findFiles('src', ['.ts', '.html']) gives all ts files first, then all html files
const findFiles = (dir, extensions) => {
	const all = [];
	const walk = (folder) => {
		for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
			const full = path.join(folder, entry.name);
			if (entry.isDirectory()) walk(full);
			else all.push(full);
		}
	};
	walk(dir);
	all.sort();
	return extensions.flatMap((ext) => all.filter((f) => f.endsWith(ext)));
};

module.exports = { findFiles };
