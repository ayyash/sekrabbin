#!/usr/bin/env node
// shut command line, installed as the "shut" bin of @sekrab/bin.
// Run from a client folder that has a config.json:
//   npx shut <rawless|buildcss|critical|watch|icons>

const { loadConfig, run } = require('../cli');
const config = loadConfig();

run('shut', {
	...require('./shut')(config),
	icons: require('./shut.icons')(config),
});
