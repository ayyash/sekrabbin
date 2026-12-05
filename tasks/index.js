
// old gulp tasks, no longer exported
// const ng = require('./angular/ng');
// const locales = require('./angular/locales');
// const assets = require('./shut/assets');
// const icons = require('./shut/icons');

// new, without gulp
const shut = require('./shut/shut');
const shuticons = require('./shut/shut.icons');
const angular = require('./angular/angular');
const extract = require('./angular/extract');
const svelteTranslate = require('./svelte/translate');

const defaultConfig = require('./config.json');

module.exports = {
	defaultConfig, shut, shuticons, angular, extract, svelteTranslate
};
