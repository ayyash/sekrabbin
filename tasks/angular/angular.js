// Angular generators: create components, views, routes, pipes, directives, models and services
// from the templates folder. Plain node, no gulp. Same behavior as ng.js.
// Usage from a client project (see angular/cli.js):
//   npx sekrab component --major Projects --name List [--ispartial] [--isform] [--isdialog] [--standalone]
//   npx sekrab fullService --name Project [--withstate]
// or in code:
//   const ng = require('@sekrab/bin/tasks/angular/angular.js')(config);
//   await ng.createComponent({ major: 'Projects', name: 'List' });
// Each function takes the params object; it defaults to the command line arguments.

// This version: all pipes directives and partial components are standalone
// default imports: CommonModule

const fs = require('fs');
const path = require('path');
const argv = require('minimist')(process.argv.slice(2));

module.exports = function (config) {
	const prefix = config.prefix;
	const appPath = config.ng.appPath;
	const templatesDir = path.join(__dirname, config.ng.templates || '/angulartemplates/');

	const templates = {
		Components: 'component.template',
		DialogComponents: 'component.dialog.template',
		FormComponents: 'component.form.template',
		PartialComponents: 'component.partial.template',
		Views: 'view.template',
		PartialViews: 'view.partial.template',
		FormViews: 'view.form.template',
		Directives: 'directive.standalone.template',
		Pipes: 'pipe.standalone.template',
		Route: 'route.template',
		RouteModule: 'routeModule.template',
		RouteStandalone: 'route.standalone.template',
		Module: 'module.template',
		Model: 'model.template',
		Service: 'service.template',
		State: 'state.template',
		ApiConfig: 'config.template',
	};
	for (const key in templates) templates[key] = path.join(templatesDir, templates[key]);
	const declaration = 'MajorNamePartialComponent';

	const destinations = {
		Components: path.join(appPath, 'components'),
		Views: path.join(appPath, 'components'),
		Directives: path.join(appPath, 'lib/directives'),
		Pipes: path.join(appPath, 'lib/pipes'),
		Routes: path.join(appPath, 'routes'),
		Models: path.join(appPath, 'services'),
		Services: path.join(appPath, 'services'),
	};
	const apiConfigFile = path.join(appPath, 'config.ts');

	// a string search replaces every occurrence, with no special $ patterns (like gulp-replace);
	// a regex search uses String.replace
	const replace = (text, search, replacement) =>
		typeof search === 'string' ? text.split(search).join(replacement) : text.replace(search, replacement);

	// apply [search, replacement] pairs in order; a pair of null is skipped (a false condition)
	const replaceAll = (text, pairs) =>
		pairs.reduce((t, pair) => (pair ? replace(t, pair[0], pair[1]) : t), text);

	const read = (file) => fs.readFileSync(file, 'utf8');

	// write a new file; never overwrite one that exists
	const create = (dir, fileName, content) => {
		const file = path.join(dir, fileName);
		if (fs.existsSync(file)) {
			console.log('exists, skipped', file);
			return;
		}
		fs.mkdirSync(dir, { recursive: true });
		fs.writeFileSync(file, content);
		console.log('created', file);
	};

	// change a file that exists
	const update = (file, content) => {
		fs.writeFileSync(file, content);
		console.log('updated', file);
	};

	// "Projects/Active/List" => first: "Projects", last: "List"
	const firstPart = (name) => name.split('/')[0];
	const lastPart = (name) => name.substring(name.lastIndexOf('/') + 1);

	// models, services and states go into a folder named after the first part, unless there is only one part
	const serviceDest = (root, name) =>
		firstPart(name) === lastPart(name) ? root : path.join(root, firstPart(name));

	const createRouteModule = async (params = argv) => {
		const { major, standalone, ispartial, isdialog } = params;
		if (!major || ispartial || isdialog) return;

		const majorName = firstPart(major);
		// if common or layouts, do not create module
		if (majorName === 'Common' || majorName === 'Layouts') return;

		// avoid modules, keep adding to the same route file
		// if the route file is new, its kind follows the first component created
		const src = standalone ? templates.RouteStandalone : templates.RouteModule;
		create(destinations.Routes, `${majorName.toLowerCase()}.route.ts`, replace(read(src), 'Major', majorName));
	};

	// add component to the route file of its major
	const addComponentToRoute = async (params = argv) => {
		const { major, name, ispartial, isdialog, standalone } = params;
		if (!major || ispartial || isdialog) return;

		const majorName = firstPart(major);
		const subMajorName = lastPart(major); // could be the same
		if (majorName === 'Common' || majorName === 'Layouts') return;

		const routeFile = path.join(destinations.Routes, `${majorName.toLowerCase()}.route.ts`);
		if (!fs.existsSync(routeFile)) return;

		// route: path and component (first occurrence only)
		const route = read(templates.Route)
			.replace('major', subMajorName.toLowerCase())
			.replace('name', name.toLowerCase())
			.replace('Major', subMajorName)
			.replace('Name', name);

		// the first route is empty, like this: /projects instead of /projects/list
		const firsttimeRoute = route.replace(name.toLowerCase(), '');

		let component = declaration.replace('Major', subMajorName).replace('Name', name);
		if (!ispartial) component = component.replace('Partial', '');

		const importStatement = `import { ${component} } from '../components/${major.toLowerCase()}/${name.toLowerCase()}.${ispartial ? 'partial' : 'component'}';`;

		const when = (condition, search, replacement) => (condition ? [search, replacement] : null);

		update(routeFile, replaceAll(read(routeFile), [
			// if it is not partial force a route for it, even if standalone
			when(!ispartial, '// **gulproute**', ',' + route + '\n// **gulproute**'),
			// if first time adding, the route has no name
			when(!ispartial, '// **gulproute_first**', firsttimeRoute + '\n// **gulproute**'),
			// if not standalone place in declarations
			when(!standalone, '// **gulpcomponent**', ', ' + component + '\n// **gulpcomponent**'),
			when(!standalone, '// **gulpcomponent_first**', component + '\n// **gulpcomponent**'),
			// if standalone place in imports
			when(standalone, '// **gulpcomponent_standalone**', component + ', ' + '\n// **gulpcomponent_standalone**'),
			// if standalone, check if not partial before adding
			when(!(standalone && ispartial), '// **gulpimport**', importStatement + '\n// **gulpimport**'),
		]));
	};

	const createView = async (params = argv) => {
		const { major, name, ispartial, isform, isdialog } = params;
		if (!major) return;
		// major can be Something/Something, the view goes into destination views + that path
		const majorName = lastPart(major);

		let src = templates.Views;
		if (isform) src = templates.FormViews;
		if (ispartial && !isform) src = templates.PartialViews;
		if (isdialog) src = templates.PartialViews;

		const suffix = isdialog ? '.dialog' : ispartial ? '.partial' : '';
		create(
			path.join(destinations.Views, major.toLowerCase()),
			`${name.toLowerCase()}${suffix}.html`,
			replaceAll(read(src), [
				['Major', majorName],
				['major', majorName.toLowerCase()],
			])
		);
	};

	const createComponentFile = async (params = argv) => {
		const { major, name, ispartial, isform, standalone, isdialog } = params;
		if (!major) return;

		// partial, form and dialog are always standalone
		const standaloneBlock = /\/\* STANDALONE \*\/[\s\S]*?\/\* ENDSTANDALONE \*\//gim;
		const standaloneComments = /(\/\* STANDALONE \*\/\s\s*|\/\* ENDSTANDALONE \*\/\s\s*)/gim;

		let isStandalone = standalone;
		let viewSuffix = '';
		let suffix = '.component';

		let majorName = lastPart(major);
		// if common, or layout dont include name
		if (majorName === 'Common' || majorName === 'Layouts') majorName = '';
		const selector = `selector: '${prefix}${majorName ? '-' + majorName.toLowerCase() : ''}-${name.toLowerCase()}',`;

		if (ispartial) {
			isStandalone = true;
			viewSuffix = '.partial';
			suffix = '.partial';
		}
		if (isdialog) {
			isStandalone = true;
			viewSuffix = '.dialog';
			suffix = '.dialog';
		}

		let src = templates.Components;
		if (isform) src = templates.FormComponents;
		if (ispartial && !isform) src = templates.PartialComponents;
		if (isdialog) src = templates.DialogComponents;

		create(
			path.join(destinations.Components, major.toLowerCase()),
			`${name.toLowerCase()}${suffix}.ts`,
			replaceAll(read(src), [
				['Major', majorName],
				['Name', name],
				['major', majorName.toLowerCase()],
				['viewpath', name.toLowerCase() + viewSuffix],
				['_selector_', selector],
				isStandalone ? null : [standaloneBlock, ''],
				// remove comments
				[standaloneComments, ''],
			])
		);
	};

	// a template that only needs _Name_ and _name_
	const fromTemplate = (src, dir, name, suffix) =>
		create(dir, `${name.toLowerCase()}${suffix}.ts`, replaceAll(read(src), [
			['_Name_', name],
			['_name_', name.toLowerCase()],
		]));

	const createPipe = async (params = argv) => {
		if (!params.name) return;
		fromTemplate(templates.Pipes, destinations.Pipes, params.name, '.pipe');
	};

	const createDirective = async (params = argv) => {
		if (!params.name) return;
		fromTemplate(templates.Directives, destinations.Directives, params.name, '.directive');
	};

	const createModel = async (params = argv) => {
		const { name } = params;
		if (!name) return;
		fromTemplate(templates.Model, serviceDest(destinations.Models, name), lastPart(name), '.model');
	};

	const createService = async (params = argv) => {
		const { name } = params;
		if (!name) return;
		// limitation: when in sub folder, the config.API.name is not defined
		fromTemplate(templates.Service, serviceDest(destinations.Services, name), lastPart(name), '.service');
	};

	const createState = async (params = argv) => {
		const { name, withstate } = params;
		if (!name || !withstate) return;
		fromTemplate(templates.State, serviceDest(destinations.Services, name), lastPart(name), '.state');
	};

	// add a node to config.ts for the new service
	const addToConfig = async (params = argv) => {
		const { name } = params;
		// if in subfolder, ignore
		if (!name || name.indexOf('/') > -1) return;
		if (!fs.existsSync(apiConfigFile)) {
			console.log('not found, skipped', apiConfigFile);
			return;
		}
		const apiconfig = read(templates.ApiConfig).replace(/_name_/gim, name.toLowerCase());
		update(apiConfigFile, replace(read(apiConfigFile), '// **gulpmodel**', ', ' + apiconfig + '\n// **gulpmodel**'));
	};

	// view, component and route file first, then add the component to the route file
	const createComponent = async (params = argv) => {
		await createView(params);
		await createComponentFile(params);
		await createRouteModule(params);
		await addComponentToRoute(params);
	};

	const createFullService = async (params = argv) => {
		await createModel(params);
		await createService(params);
		await addToConfig(params);
		await createState(params);
	};

	return {
		createRouteModule,
		createComponent,
		createPipe,
		createDirective,
		createModel,
		createService,
		createFullService,
	};
};
