// Renders branding/logo/comix-logo.svg into every PNG/ICO size the Firefox branding folder needs.
// Usage: node tools/icon-gen/generate.js
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');
const pngToIco = require('png-to-ico');

const root = path.resolve(__dirname, '..', '..');
const svg = fs.readFileSync(path.join(root, 'branding', 'logo', 'comix-logo.svg'));
const out = path.join(root, 'branding', 'generated');
fs.mkdirSync(out, { recursive: true });

function render(size) {
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: size } });
  return r.render().asPng();
}

(async () => {
  const sizes = [16, 22, 24, 32, 48, 64, 128, 256, 512];
  for (const s of sizes) fs.writeFileSync(path.join(out, `default${s}.png`), render(s));
  fs.writeFileSync(path.join(out, 'about-logo.png'), render(192));
  fs.writeFileSync(path.join(out, 'about-logo@2x.png'), render(384));
  fs.writeFileSync(path.join(out, 'about-logo-private.png'), render(192));
  fs.writeFileSync(path.join(out, 'about-logo-private@2x.png'), render(384));
  const rx = fs.readFileSync(path.join(root, 'branding', 'rotexit', 'rotexit-icon.svg'));
  fs.writeFileSync(path.join(out, 'rotexit-icon-128.png'), new Resvg(rx, { fitTo: { mode: 'width', value: 128 } }).render().asPng());
  const icoSizes = [16, 24, 32, 48, 64, 128, 256].map(render);
  const ico = await pngToIco(icoSizes);
  for (const n of ['firefox.ico', 'document.ico', 'pbmode.ico', 'newwindow.ico', 'newtab.ico', 'firefox64.ico', 'document_pdf.ico', 'comix.ico'])
    fs.writeFileSync(path.join(out, n), ico);
  // Mascot PNG (replaces Firefox fox PNG illustrations)
  const mascot = fs.readFileSync(path.join(root, 'branding', 'logo', 'comix-mascot.svg'));
  fs.writeFileSync(path.join(out, 'comix-mascot.png'), new Resvg(mascot, { fitTo: { mode: 'width', value: 480 } }).render().asPng());
  console.log('Generated icons in', out);
})();
