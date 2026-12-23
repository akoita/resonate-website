# resonate-website

Source of https://resonate.pydes.xyz (GitHub Pages, custom domain + TLS; DNS at OVH: `resonate` CNAME -> `akoita.github.io`).

Static landing page rebuilt from the Google Labs Pomelli design
(https://labs.google.com/pomelli/website/anXVLcAU0AF5YPgRYwRkzF): the HTML is the
Pomelli export, with its images self-hosted under `assets/`. No build step; edit
`index.html` and push to `main` to deploy.

## Brand

Logo, favicon and social card follow the Resonate brand guide (`docs/brand/` in
`akoita/resonate`). The files in `assets/brand/` are copies of the generated
assets in that repo's `web/public/brand/`; when the logo changes there, copy
them over again.

## Colours and pictures

The site follows the app's look: soft dark greys, violet for buttons and links,
Tomato for sound, no glows or gradients. Both pages and the invite dialog take
their colours from `assets/theme.css`, which mirrors the `--r-*` tokens in
`web/src/styles/tokens.css` in `akoita/resonate`; change them together.

`assets/app/` holds pictures of the app, cropped from that repo's
`web/public/help/screenshots/` (`discover-home`, `song-stage`, `show-campaign`,
`remix-studio-sections`). Crop them again when the app's look changes.
