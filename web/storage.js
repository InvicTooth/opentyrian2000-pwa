Module.preRun.push(() => {
	ENV.XDG_CONFIG_HOME = "/home";
	ENV.SDL_EMSCRIPTEN_KEYBOARD_ELEMENT = "#canvas";
	FS.mkdir("/home/opentyrian2000");
	FS.mount(IDBFS, { autoPersist: true }, "/home/opentyrian2000");
	addRunDependency("saves");
	FS.syncfs(true, (error) => {
		if (error) abort(error);
		removeRunDependency("saves");
	});
});
