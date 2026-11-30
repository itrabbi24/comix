/* Process script (every content process): registers Comix about: pages the binary doesn't know yet.
 * Loaded by ComixAbout.sys.mjs via Services.ppmm.loadProcessScript. Developed by rotexit (rotexit.com) */
ChromeUtils.importESModule("chrome://browser/content/comix/ComixAbout.sys.mjs").registerComixAboutPages();
