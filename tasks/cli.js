// Shared by the package commands (shut/cli.js and angular/cli.js).
// loadConfig: the package defaults, merged with config.json in the current folder.
// run: call the task named by the first command line argument.

const fs = require('fs');
const path = require('path');

const loadConfig = () => {
	const defaults = require('./config.json');
	const localFile = path.resolve('config.json');
	const local = fs.existsSync(localFile) ? require(localFile) : {};
	return { ...defaults, ...local };
};

const run = (command, tasks) => {
	const task = process.argv[2];
	if (!tasks[task]) {
		console.log(`usage: ${command} <${Object.keys(tasks).join('|')}>`);
		process.exit(1);
	}
	Promise.resolve(tasks[task]()).catch((err) => {
		console.error(err.message || err);
		process.exit(1);
	});
};

module.exports = { loadConfig, run };
