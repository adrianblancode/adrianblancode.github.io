# [adrianblan.co](https://adrianblan.co)

My personal page, made with React and TypeScript.

![Build status](https://github.com/adrianblancode/adrianblancode.github.io/workflows/Build%20and%20deploy/badge.svg)

### How to build

`nvm use && npm install`, then `npm start` to start a dev server at `localhost:3000`.

`npm run build` type-checks the site and builds it into `build/`.
`scripts/prerender.mjs` renders the React portfolio into `build/index.html`
before GitHub Pages publishes it. The phone animation and gallery controls
load after hydration. The same React components supply both versions.

To check the HTML a crawler receives, run `npm run build` followed by
`npm run preview`. Open the preview with JavaScript disabled or inspect
`build/index.html`. The development server uses client-side rendering.
