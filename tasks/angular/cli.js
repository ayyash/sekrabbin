#!/usr/bin/env node
// sekrab command line for the angular generators, installed as the "sekrab" bin of @sekrab/bin.
// Run from a client folder that has a config.json:
//   npx sekrab component --major Projects --name List [--ispartial] [--isform] [--isdialog] [--standalone]
//   npx sekrab <routemodule|pipe|directive|model|service> --name X
//   npx sekrab fullService --name Project [--withstate]
//   npx sekrab extract
//   npx sekrab svelteTranslate

const { loadConfig, run } = require('../cli');
const config = loadConfig();
const ng = require('./angular')(config);

run('sekrab', {
	// extract translation terms into the locale files
	extract: require('./extract')(config),
	// collect svelte translate() calls into keys.lang.json files
	svelteTranslate: require('../svelte/translate')(config),
	// the generators read --major, --name and flags from the command line
	routemodule: ng.createRouteModule,
	component: ng.createComponent,
	pipe: ng.createPipe,
	directive: ng.createDirective,
	model: ng.createModel,
	service: ng.createService,
	fullService: ng.createFullService,
});
