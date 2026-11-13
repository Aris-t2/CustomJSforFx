// 'Vertical Add-on Bar' script for Firefox by Aris
//
// no 'close' button
// 'toggle' toolbar with 'Ctr + Alt + /' on Windows/Linux or 'Cmd + Alt + /' on macOS
// optional toggle button hides the toolbar temporarily, it gets restored on every restart
// 'Vertical Add-on Bar' entry is only visible in toolbars context menu when in customizing mode
//
// flexible spaces on toolbar work 'vertically'
// toolbar can be on the left or on the right
// toolbar is display horizontally in customizing mode

// [!] Fix for WebExtensions with own windows by 黒仪大螃蟹 (for 1-N scripts)

(function() {

  // ==UserConfig==
  const addonbar_v_label = "Vertical Add-on Bar";    // toolbar name
  const button_label = "Toggle vertical Add-on Bar"; // toggle button name
  const addonbar_v_width = "30px";                   // toolbar width
  const addonbar_v_togglebutton = true;              // display toggle button for vertical toolbar (true) or not (false)
  const addonbar_v_on_the_left = true;               // display vertical toolbar on the left (true) or the right (false)
  const style_addonbar_v = true;                     // apply default toolbar appearance/colors to vertical add-on bar
  const theme_support = true;                        // better Firefox native theme support
  const compact_buttons = false;                     // compact button size (true) or default button size (false)
  // ==UserConfig==

  function init() {
	if (location != "chrome://browser/content/browser.xhtml") return;
    if (document.documentElement.matches(
      "[mini-window], [taskbartab], [web-extension-popup-window], [popup-window]"
    )) return;

	try {
	  let bar = document.getElementById("addonbar_v");
	  if (!bar) {
		const tb_addonbarv = document.createXULElement("toolbar");
		[
		  ["id", "addonbar_v"],
		  ["customizable", "true"],
		  ["class", "toolbar-primary chromeclass-toolbar browser-toolbar customization-target"],
		  ["mode", "icons"],
		  ["iconsize", "small"],
		  ["toolboxid", "navigator-toolbox"],
		  ["orient", "vertical"],
		  ["flex", "1"],
		  ["context", "toolbar-context-menu"],
		  ["toolbarname", addonbar_v_label],
		  ["label", addonbar_v_label],
		  ["lockiconsize", "true"],
		  ["defaultset", "spring"],
		  ["accesskey", ""]
		].forEach(([name, value]) => tb_addonbarv.setAttribute(name, value));

		const browser = document.getElementById("browser");
		addonbar_v_on_the_left
		  ? browser.insertBefore(tb_addonbarv, browser.firstChild)
		  : browser.appendChild(tb_addonbarv);

		bar = tb_addonbarv;

		// Register
		CustomizableUI.registerArea("addonbar_v", { legacy: true });
		CustomizableUI.registerToolbarNode(tb_addonbarv);

		// In case Firefox missed it during init, apply order manually
		tb_addonbarv.style.order = addonbar_v_on_the_left ? 0 : browser.childElementCount;

		// Restore state from prefs
		// Apply after register to prevent silent fail when it's in collapsed state
		const prefs = Services.prefs.getBranch("browser.vaddonbar.");
	    try {
	  	  Services.prefs.getDefaultBranch("browser.vaddonbar.").setBoolPref("enabled", true);
		  const enabled = prefs.getBoolPref("enabled");
		  bar.collapsed = !enabled;
	    } catch(e) {}


		const bgBox = document.createXULElement("vbox");
		bgBox.id = "addonbar_v_bg";
		bar.appendChild(bgBox);
		
		// Detect theme change and apply necessary classes for theme support + Apply vertical background
		if (theme_support) {
		  bar.classList.add("experimental");
		  const updateBackgroundClass = () => {
			const cs = getComputedStyle(document.documentElement);
			const hasHeader = cs.getPropertyValue("--lwt-header-image").trim();
			const hasAdditional = cs.getPropertyValue("--lwt-additional-images").trim();
			const validHeader = hasHeader && hasHeader !== "none";
			const validAdditional = hasAdditional && hasAdditional !== "none";
			bar.classList.toggle("header", validHeader);
			bar.classList.toggle("additional", validAdditional && !validHeader);
		  };
		  updateBackgroundClass();
		  Services.prefs.addObserver("extensions.activeThemeID", {observe: updateBackgroundClass});
		}

		// Movable toggle button
	    if (addonbar_v_togglebutton && CustomizableUI.getWidget("togglebutton_addonbar_v")?.provider !== "api") {
	  	  CustomizableUI.createWidget({
	  	    id: "togglebutton_addonbar_v", // button id
	  	    defaultArea: CustomizableUI.AREA_NAVBAR,
	  	    removable: true,
	  	    label: button_label, // button title
	  	    tooltiptext: button_label + "\nToggle: Ctrl + Alt + /", // tooltip title
			onClick(event) {
			  if (event.button == 0 || event.button == 1) {
				for (let win of Services.wm.getEnumerator("navigator:browser")) {
				  const bar = win.document.getElementById("addonbar_v");
				  const state = bar.collapsed = !bar.collapsed;
				  prefs.setBoolPref("enabled", !state);
				  win.document.querySelector("#togglebutton_addonbar_v")?.toggleAttribute("checked", !state);
				}
			  }
			},
			onCreated(button) {
			  if (prefs.getBoolPref("enabled")) button.setAttribute("checked", "true");
			  return button;
			}
	  	  });
	    }

	    // Toggle bar hotkey
		const key = document.createXULElement("key");
		key.id = "key_toggleVAddonBar";
		key.setAttribute("key", "/");
		key.setAttribute("modifiers", "accel,alt");
		key.addEventListener("command", () => {
		  for (let win of Services.wm.getEnumerator("navigator:browser")) {
			const bar = win.document.getElementById("addonbar_v");
			const state = bar.collapsed = !bar.collapsed;
			prefs.setBoolPref("enabled", !state);
			win.document.querySelector("#togglebutton_addonbar_v")?.toggleAttribute("checked", !state);
		  }
		});
		document.getElementById("mainKeyset").appendChild(key);

		// Attach handlers for buttons moved outside #navigator-toolbox
	    // https://searchfox.org/firefox-main/source/browser/base/content/navigator-toolbox.js
	    const customHandlers = {
	  	  "unified-extensions-button": (el, e) => gUnifiedExtensions.togglePanel(e),
	  	  "fxa-toolbar-menu-button":   (el, e) => gSync.toggleAccountPanel(el, e),
	  	  "firefox-view-button":       (el, e) => FirefoxViewHandler.openToolbarMouseEvent(e),
	  	  "downloads-button":          (el, e) => DownloadsIndicatorView.onCommand(e),
	  	  "pageActionButton":          (el, e) => BrowserPageActions.mainButtonClicked(e),
	  	  "alltabs-button":            (el, e) => gTabsPanel.showAllTabsPanel(e, "alltabs-button"),
	  	  "library-button":            (el, e) => PanelUI.showSubView("appMenu-libraryView", el, e),
	  	  "import-button":             (el, e) => MigrationUtils.showMigrationWizard(window, {
	  	    entrypoint: MigrationUtils.MIGRATION_ENTRYPOINTS.BOOKMARKS_TOOLBAR,
	  	  }),
	    };

		bar.addEventListener("mousedown", (e) => {
		  const button = e.target.closest("toolbarbutton");
		  if (button?.id && customHandlers[button.id]) customHandlers[button.id](button, e);
		});

		bar.addEventListener("dragover", e => {
		  if (e.dataTransfer.getData("text/toolbarwrapper-id/main-window") == "togglebutton_addonbar_v")
			e.stopImmediatePropagation();
		}, true);

		// Force display during customization
		document.addEventListener("beforecustomization", () => {
		  const customization = document.querySelector("#customization-content-container");
		  bar?.toggleAttribute("addonbar-v-right", !addonbar_v_on_the_left);
		  customization?.parentElement.insertBefore(bar, customization);
		  bar.collapsed = false;
		});
		document.addEventListener("aftercustomization", () => {
		  addonbar_v_on_the_left
			? browser.insertBefore(bar, browser.firstChild)
			: browser.appendChild(bar);
		  bar.collapsed = !prefs.getBoolPref("enabled", true);
		});
	  }
	  // Ignore download-button's autohide `browser.download.autohideButton` preference
	  if (!Services.prefs.getBranch("browser.download.").getBoolPref("autohideButton"))
		document.getElementById("downloads-button")?.removeAttribute("hidden");

	  // Custom handling for button placement during customization
	  // since native logic uses horizontal left/right positioning
	  handleVerticalDragAndDrop(bar);

	} catch(e) {}


	// Style toolbar
	let css = `
	  #main-window #addonbar_v:not([collapsed="true"]) {
	  	width: ${addonbar_v_width};
	  	min-width: ${addonbar_v_width};
	  	max-width: ${addonbar_v_width};
	  }

	  /* vertical alignment in customise mode */
	  #main-window[customizing] #customization-container {
		display: grid !important;
		grid-template-columns: ${addonbar_v_width} minmax(0, 1fr) !important;
		grid-template-rows: minmax(0, 1fr) auto !important;

		#addonbar_v {
		  grid-column: 1 !important;
		  grid-row: 1 / -1 !important;

		  width: ${addonbar_v_width} !important;
		  min-width: ${addonbar_v_width} !important;
		  max-width: ${addonbar_v_width} !important;

		  height: auto !important;
		  min-height: 0 !important;
		  max-height: none !important;

		  flex: none !important;
		  align-self: stretch !important;

		  outline: 1px dashed !important;
		  outline-offset: -2px !important;

		  /* button alignment + separator size */
		  > toolbarpaletteitem > :is(toolbaritem, toolbarbutton, toolbarseparator, toolbarspacer) {
			width: 100% !important;
		  }
		}

		#customization-content-container {
		  grid-row: 1 !important;
		  grid-column: 2 !important;
		  min-width: 0 !important;
		  min-height: 0 !important;
		}

		#customization-footer {
		  grid-row: 2 !important;
		  grid-column: 2 !important;
		}

		/* addonbar_v_on_the_left=false */
		&:has(#addonbar_v[addonbar-v-right]) {
		  grid-template-columns: minmax(0, 1fr) ${addonbar_v_width} !important;

		  #addonbar_v {
			grid-column: 2 !important;
		  }

		  #customization-content-container,
		  #customization-footer {
			grid-column: 1 !important;
		  }
		}
	  }
	`;

	if (style_addonbar_v) {
	  css += `
		${addonbar_v_on_the_left
		  ? "#addonbar_v { border-inline-end: 1px solid var(--sidebar-border-color, rgba(0,0,0,0.1)) !important; }"
		  : "#addonbar_v { border-inline-start: 1px solid var(--sidebar-border-color, rgba(0,0,0,0.1)) !important; }"
		}
		#addonbar_v {
		  appearance: none !important;
		  position: relative !important;
		  overflow: hidden !important;
		  background-color: var(--toolbox-background-color);
		  background-image: var(--toolbar-bgimage);
		  background-clip: padding-box;
		  color: var(--toolbar-color, inherit);
		}

		#addonbar_v_bg {
		  position: absolute !important;
          bottom: 0 !important;
          left: 0 !important;
		  z-index: 0 !important;
		  pointer-events: none !important;
		}

		#addonbar_v > *:not(#addonbar_v_bg) {
		  position: relative !important;
		  z-index: 1 !important;
		}

		#addonbar_v.experimental {
		  z-index: 2 !important;
		}
		/* rotate the background image in a vertical toolbar */
		#addonbar_v_bg::before {
		  content: "";
		  position: absolute;
		  top: 0;
		  left: 0;
		  /* the horizontal length becomes the vertical span once rotated */
		  width: 100vh !important;
		  height: ${addonbar_v_width} !important;
		  background-repeat: no-repeat !important;
		  background-position: right top !important;
		  background-size: cover !important;
		  transform: rotate(90deg) translate(-100%, 0) !important;
		  transform-origin: bottom left !important;
		  z-index: 0 !important;
		  display: block !important;
		}

		#addonbar_v.experimental #addonbar_v_bg::before {
		  background-image: var(--lwt-header-image, var(--lwt-additional-images, none)) !important;
		  background-color: rgb(from var(--toolbox-background-color) r g b / 1) !important;
		}

		#addonbar_v.experimental.header #addonbar_v_bg::before {
		  background-size: auto !important;
		}
		#addonbar_v.experimental.additional #addonbar_v_bg::before {
		  background-size: auto, cover !important;
		  background-repeat: var(--lwt-background-tiling), no-repeat !important;
		}

        /* nova theme */
		#main-window[theme-effective-id^="firefox-compact-"][theme-effective-id$="@mozilla.org"] #addonbar_v_bg::before,
		#main-window[theme-effective-id="default-theme@mozilla.org"] #addonbar_v_bg::before {
		  background-image: var(--toolbox-background-image) !important;

		  @media not -moz-pref("browser.nova.enabled") {
			background-color: rgb(from var(--toolbar-background-color) r g b / 1) !important;
		  }
		}
		/* nova-sun inactive window */
		@media -moz-pref("browser.nova.enabled") {
		  #main-window[theme-effective-id="nova-sun@mozilla.org"]:-moz-window-inactive #addonbar_v.experimental #addonbar_v_bg::before {
			background-color: var(--lwt-accent-color-inactive) !important;
		  }
		}

		#main-window[chromehidden="menubar toolbar location directories status extrachrome "] #addonbar_v:not([collapsed="true"]),
		#main-window[sizemode="fullscreen"] #addonbar_v:not([collapsed="true"]) {
		  min-width: 0px;
		  width: 0px;
		  max-width: 0px;
		}
		#addonbar_v toolbarbutton,
		#addonbar_v toolbar .toolbarbutton-1 {
		  padding: 0 !important;
		}
		#unified-extensions-button[hidden] {
		  visibility: visible !important;
		  display: flex !important;
		}
		#addonbar_v toolbaritem separator {
		  display: none !important;
		}
		#main-window #addonbar_v > toolbarpaletteitem > toolbaritem,
		#main-window #addonbar_v > toolbaritem {
		  writing-mode: vertical-rl !important;
		  text-orientation: mixed !important;
		  transform: rotate(0deg) !important;
		}
		#main-window #addonbar_v > toolbaritem menupopup {
		  max-height: 170px !important;
		  max-width: 170px !important;
		  transform: rotate(-90deg) !important;
		}
		#main-window #addonbar_v > toolbaritem .toolbarbutton-badge {
		  transform: rotate(-90deg) !important;
		  position: absolute !important;
		  padding: 1px 2px !important;
		  top: -4px !important;
		}
		#main-window #addonbar_v #search-container,
		#main-window #addonbar_v #wrapper-search-container {
		  flex: unset !important;
		}
		#main-window #addonbar_v #search-container {
		  min-width: unset !important;
		  width: unset !important;
		  height: 100px !important;

		  &[width] {
			flex: unset !important;
		  }
		}
		#main-window[customizing] #addonbar_v > #wrapper-zoom-controls {
		  height: 96px !important; /* 32px per button */
		}
		#main-window #addonbar_v #zoom-reset-button > .toolbarbutton-text {
		  min-width: unset !important;
		  min-height: unset !important;
		  writing-mode: horizontal-tb !important;
		  padding-bottom: calc(var(--toolbarbutton-inner-padding, var(--toolbarbutton-padding-inner)) - 1px) !important;
		  padding-left:   calc(var(--toolbarbutton-inner-padding, var(--toolbarbutton-padding-inner)) - 6px) !important;
		  padding-right:  calc(var(--toolbarbutton-inner-padding, var(--toolbarbutton-padding-inner)) - 6px) !important;
		}
		#main-window #addonbar_v > #zoom-controls {
		  margin: 2px 0px 2px 0px !important;
		}
		#main-window #addonbar_v #zoom-reset-button:not([label]) {
		  display: none !important;
		}
		#main-window #addonbar_v .toolbarbutton-combined-buttons-dropmarker > .toolbarbutton-icon {
		  width: unset !important;
		  height: 16px !important;
		}
		#main-window #addonbar_v:not([collapsed="true"], .header, .additional) {
		  box-shadow:
			0 -1px 0 rgb(from var(--toolbar-background-color) r g b / 1),
			0 1px 0 rgb(from var(--toolbar-background-color) r g b / 1);
		}
	  `;
	}

	let icon = parseInt(Services.appinfo.version) >= 151
	  ? "chrome://browser/skin/sidebar-collapsed.svg"
	  : "chrome://browser/skin/sidebars.svg";

	// Toggle button styling
	if (addonbar_v_togglebutton) {
	  css += `
		#togglebutton_addonbar_v .toolbarbutton-icon {
		  list-style-image: url("${icon}");
		  fill: var(--toolbarbutton-icon-fill);
		}
	  `;
	}

	// Compact button styling
	if (compact_buttons) {
	  css += `
		#addonbar_v toolbarbutton .toolbarbutton-icon {
		  padding: 0 !important;
		  width: 16px !important;
		  height: 16px !important;
		}
		#addonbar_v .toolbarbutton-badge-stack {
		  padding: 0 !important;
		  margin: 0 !important;
		  width: 16px !important;
		  min-width: 16px !important;
		  height: 16px !important;
		  min-height: 16px !important;
		}
		#addonbar_v toolbarbutton .toolbarbutton-badge {
		  margin-top: 0px !important;
		  font-size: 8px !important;
		}
	  `;
	}

	const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
	const uri = Services.io.newURI("data:text/css;charset=UTF-8," + encodeURIComponent(css));
	if (!sss.sheetRegistered(uri, sss.AGENT_SHEET)) {
	  sss.loadAndRegisterSheet(uri, sss.AGENT_SHEET);
	}
  }

  function handleVerticalDragAndDrop(bar) {
	let target = null;
	let direction = null;
	let draggedItem = null;
	let pushed = null;

	// prevent layout jump on addonbar button drag start
	const hide_dragged = {
	  "height": "0px",
	  "min-height": "0px",
	  "opacity": "0",
	};

	function setDraggedHidden(hidden) {
	  if (!draggedItem) return;
	  for (const prop in hide_dragged) {
		hidden ? draggedItem.style.setProperty(prop, hide_dragged[prop], "important")
			   : draggedItem.style.removeProperty(prop);
	  }
	}
	function clearInsertionSpace() {
	  if (!pushed) return;
	  pushed.style.removeProperty("margin-top");
	  pushed.style.removeProperty("margin-bottom");
	  pushed = null;
	}
	function clear() {
	  clearInsertionSpace();
	  target = null;
	  direction = null;
	}
	function finishDrag() {
	  clear();
	  setDraggedHidden(false);
	  draggedItem = null;
	}
	function dragOutside(event) {
	  const node = event.type == "dragleave" ? event.relatedTarget : event.target;
	  if (target && !bar.contains(node)) clear();
	}
	function pushItems(list, index, dir) {
	  clearInsertionSpace();
	  const afterLast = dir == "after" && index == list.length - 1;
	  const item = afterLast ? list[index] : dir == "before" ? list[index] : list[index + 1];
	  item.style.setProperty(afterLast ? "margin-bottom" : "margin-top", "32px");
	  pushed = item;
	}
	function suppressNativeSpacing() {
	  for (const item of bar.querySelectorAll("toolbarpaletteitem")) {
		item.style.setProperty("border-inline-start-width", "0px", "important");
		item.style.setProperty("border-inline-end-width", "0px", "important");
	  }
	}
	function suppressNativeAction(event) {
	  event.preventDefault();
	  event.stopImmediatePropagation();
	}
	function draggedId(event) {
	  return event.dataTransfer.getData("text/toolbarwrapper-id/main-window");
	}
	function items(id) {
	  return [...bar.children].filter(node =>
		node.localName == "toolbarpaletteitem" && node.id && node.id != "wrapper-" + id
	  );
	}

	function dragOver(event) {
	  if (!document.documentElement.hasAttribute("customizing")) return;

	  const id = draggedId(event);
	  if (!id || !CustomizableUI.canWidgetMoveToArea(id, "addonbar_v")) return;

	  const list = items(id);
	  if (!list.length) {
		suppressNativeAction(event);
		return;
	  }

	  // find insertion target
	  let index = list.findIndex(item => {
		const r = item.getBoundingClientRect();
		return event.clientY < r.top + r.height / 2;
	  });
	  const dir = index !== -1 ? "before" : "after";
	  if (index === -1) index = list.length - 1;
	  const item = list[index];

	  // set current dragged item and keep it fresh
	  if (!draggedItem || !draggedItem.isConnected) {
		draggedItem = document.getElementById("wrapper-" + id);
		setDraggedHidden(true);
	  }

	  if (item !== target || dir !== direction) {
		target = item;
		direction = dir;
		pushItems(list, index, dir);
	  }

	  suppressNativeSpacing();
	  suppressNativeAction(event);
	}

	function drop(event) {
	  if (!document.documentElement.hasAttribute("customizing")) return;

	  const id = draggedId(event);
	  if (!id) {
		finishDrag();
		return;
	  }
	  // when addonbar_v is empty
	  if (!target) {
		CustomizableUI.addWidgetToArea(id, "addonbar_v", 0);
		finishDrag();
		suppressNativeAction(event);
		return;
	  }

	  const targetId = target.firstElementChild?.id || target.id.replace(/^wrapper-/, "");
	  const placement = CustomizableUI.getPlacementOfWidget(targetId);

	  if (!placement) {
		finishDrag();
		suppressNativeAction(event);
		return;
	  }

	  let position = placement.position;
	  if (direction == "after") position++;

	  const wrapper = document.getElementById("wrapper-" + id);
	  const origin = wrapper?.closest('[customizable="true"]');

	  if (origin?.id == "addonbar_v") {
		CustomizableUI.moveWidgetWithinArea(id, position);
	  } else {
		CustomizableUI.addWidgetToArea(id, "addonbar_v", position);
	  }

	  finishDrag();
	  suppressNativeAction(event);
	}

	// suppressNativeSpacing() is often too slow
	const observer = new MutationObserver(mutations => {
	  for (const { type, target: item, attributeName } of mutations) {
		if (type != "attributes" || item.localName != "toolbarpaletteitem" || attributeName != "style") continue;
		item.style.removeProperty("border-inline-start-width");
		item.style.removeProperty("border-inline-end-width");
		if (item == draggedItem) setDraggedHidden(true);
	  }
	});

	function dragAndDropListeners(enable) {
	  const method = enable ? "addEventListener" : "removeEventListener";
	  bar[method]("dragover", dragOver, true);
	  bar[method]("drop", drop, true);
	  bar[method]("dragleave", dragOutside, true);
	  document[method]("dragend", finishDrag, true);
	  document[method]("dragover", dragOutside, true);
	}

	document.addEventListener("beforecustomization", () => {
	  dragAndDropListeners(true);
	  observer.observe(bar, { subtree: true, attributes: true, attributeFilter: ["style"] });
	});
	document.addEventListener("aftercustomization", () => {
	  dragAndDropListeners(false);
	  observer.disconnect();
	});
  }

  /* initialization delay */
  if (typeof gBrowserInit !== "undefined" && gBrowserInit.delayedStartupFinished) {
	init();
  } else {
	const delayedListener = (subject, topic) => {
	  if (topic === "browser-delayed-startup-finished" && subject === window) {
		Services.obs.removeObserver(delayedListener, topic);
		init();
	  }
	};
	Services.obs.addObserver(delayedListener, "browser-delayed-startup-finished");
  }

  /* Alternative delays */
  // document.addEventListener("DOMContentLoaded", () => init(), { once: true });
  // or
  // document.addEventListener('DOMContentLoaded', init(), false);
  // or
  // Promise.resolve().then(() => init());
  // or
  // setTimeout(() => init(), 2000);

})();