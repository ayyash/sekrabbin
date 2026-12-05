// Shut assets: build css from the client's less files + the shut library less files.
// Plain node, no gulp. Usage from a client project (see cli.js):
//   npx shut <rawless|buildcss|critical|watch>
// or in code:
//   const shut = require('@sekrab/bin/tasks/shut/shut.js')(config);
//   await shut.buildcss();

const fs = require('fs');
const path = require('path');
const less = require('less');
const CleanCSS = require('clean-css');
const { CriticalText } = require('./critical.js');

module.exports = function (config) {
	const { srcPath, shutPath, distPath, minifyPath, cssFileName } = config.assets;

	const lessDir = path.join(srcPath, 'less');
	const cssDir = path.join(distPath, 'css');

	// list less files in the client less folder that start with a prefix, e.g. "ui."
	const listLess = (prefix) =>
		fs.readdirSync(lessDir)
			.filter((f) => f.startsWith(prefix) && f.endsWith('.less'))
			.sort();

	// replace everything between "// inject:name" and "// endinject" with @import lines
	const inject = (text, name, files) => {
		const imports = files.map((f) => `@import "${f}";`).join('\n');
		const re = new RegExp(`(// inject:${name}\\s*\\n)[\\s\\S]*?(// endinject)`);
		return text.replace(re, `$1${imports}\n$2`);
	};

	const write = (file, content) => {
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, content);
		console.log('wrote', file);
	};

	// 1. sh.imports.less + ui.*.less + media.*.less => less/all.less
	// 2. compile all.less (with shut library less folder on the path) => css/sh.css
	const rawless = async () => {
		let text = fs.readFileSync(path.join(lessDir, 'sh.imports.less'), 'utf8');
		text = inject(text, 'uiless', listLess('ui.'));
		text = inject(text, 'medialess', listLess('media.'));

		const allLess = path.join(lessDir, 'all.less');
		write(allLess, text);

		const output = await less.render(text, {
			filename: path.resolve(allLess),
			paths: [path.join(shutPath, 'less')],
		});
		write(path.join(cssDir, `${cssFileName}.css`), output.css);
		return output.css;
	};

	// rawless, then minify into the public folder
	const buildcss = async () => {
		const css = await rawless();
		const min = new CleanCSS().minify(css);
		if (min.errors.length) throw new Error(min.errors.join('\n'));
		write(path.join(minifyPath, 'css', `${cssFileName}.min.css`), min.styles);
	};

	// rawless, then split into sh.general.css and sh.critical.css
	// (critical = blocks wrapped in /* CRITICAL BEGIN */ ... /* CRITICAL END */)
	const critical = async () => {
		const css = await rawless();
		write(path.join(cssDir, `${cssFileName}.general.css`), CriticalText(css, false));
		write(path.join(cssDir, `${cssFileName}.critical.css`), CriticalText(css, true));
	};

	// rebuild on change of sh.*, ui.*, media.* less files (all.less is ignored, we write it)
	const watch = () => {
		const run = () => rawless().catch((err) => console.error(err.message || err));
		let timer;
		run();
		fs.watch(lessDir, (event, file) => {
			if (!/^(sh|ui|media)\..*\.less$/.test(file || '')) return;
			clearTimeout(timer);
			timer = setTimeout(run, 100);
		});
		console.log('watching', lessDir);
	};

	return { rawless, buildcss, critical, watch };
};
