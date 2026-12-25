# Tablo

Pick a painting, set its size in centimetres, choose a frame and hang it in a 3D living room.

## Run locally

Needs Node.js 22.

    npm install
    npm start

Then open http://localhost:5200. Optional: put `UNSPLASH_ACCESS_KEY=...` in a `.env` file for daily Unsplash photos.
`npm test` runs the tests.

## Publish on Vercel

Import the repository; `vercel.json` holds the settings. Set the environment variable `SITE_PASSWORD` to put the site
behind a password. Without it, the build leaves out the artwork from Wallhaven.

`npm run snapshot` copies the current topic pictures from the local wall into the hosted version.

## Pictures

The repository stores links, not image files, except the opening picture `public/hero.webp`. Pictures belong to their artists, photographers and museums.
