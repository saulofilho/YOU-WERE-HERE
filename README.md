# YOU WERE HERE

![A pixel-art globe with photos pinned on it, next to an open photo of a beach and the words YOU WERE HERE](assets/share.png)

**Live: https://saulofilho.github.io/YOU-WERE-HERE/**

Your photos on a pixel-art globe: bring them from Google, and click a pin to open the photo in pixel art, with its place and date.

Plain HTML, CSS and JavaScript. No build, no libraries.

Serve this folder on port 9703 and open http://localhost:9703. Use `localhost`, not `127.0.0.1`: both the Google sign-in and your saved photos belong to one address.

## The map

- **Five styles:** Cobalt, Classic, Orbit, Engraving and Poster. The choice is kept in the browser. Classic, Orbit and Engraving show the real night right now; it fades out as you zoom in.
- **Zoom in** with the wheel, a pinch, the buttons or `+`: coasts, islands, lakes, rivers, borders and the names of 7,342 places appear as you get closer. The place under the pointer stays under it.
- **Zoom out** past the globe: the Earth shrinks next to the Moon, and then the Milky Way takes over, with the spot where you were. Drag to tilt it. **Back to Earth** returns.

**Real:** coasts, islands, lakes, rivers, glaciers, borders and places, from Natural Earth at 1:10 million, so a small beach or a small island can be missing. **Drawn:** forests, deserts, mountains, relief, clouds and the shape and streets of towns. The Moon is far too close.

## Bring your whole library: Google Takeout

The easiest way, and the only one where Google also hands over the places. It needs no Client ID and no relay, and works on GitHub Pages.

1. Open https://takeout.google.com, deselect everything, then select **Google Photos**. You can choose only some albums.
2. When the export is ready, download it and unzip it. If it comes in several files, unzip all of them into the same folder.
3. On the site, click **Choose the Takeout folder**, or drop the folder on the page. It says how many photos it found and how many have a place, and you choose what to import.

The browser may call this an "upload". Nothing leaves your computer. Photos Google has no place for wait in the tray. Choosing the same folder again brings only what is missing, so you can stop and carry on. Videos, and photos in the trash or the locked folder, are left out. iPhone photos in HEIC may only open in Safari. A photo that already came through Connect Google Photos is not repeated: it gets its place from the export.

## Pick a few photos: connect your Google account

Google removed access to the whole library for every site in March 2025. What is left is a window where you pick photos, and they come without a place. The site asks you day by day: click the globe and the whole day is pinned. Photos from a day you already pinned go to the same place by themselves, unless that day has pins more than 100 km apart. You can undo or move any of them.

You do this once. The same steps, with links, appear when you click **Connect Google Photos**.

1. Create a project: https://console.cloud.google.com/projectcreate
2. Enable the **Google Photos Picker API**: https://console.cloud.google.com/apis/library/photospicker.googleapis.com (the "Google Picker API" is a different one).
3. In https://console.cloud.google.com/auth/overview fill in an app name and your email, with the **External** audience.
4. In https://console.cloud.google.com/auth/audience add your email under **Test users**.
5. In https://console.cloud.google.com/auth/clients create a **Web application** client. Authorized JavaScript origin: `http://localhost:9703`. Leave the redirect URIs empty.
6. Copy the **Client ID**, click Connect Google Photos on the site and paste it. The client secret is not used.

Google says changes can take from 5 minutes to a few hours. The sign-in should warn about an unverified app: that is your own app.

Google also has a **Personal** mode (https://console.cloud.google.com/auth/overview/personal), for the account that created the project only, with no test users and no warning. The choice cannot be undone in that project.

## Install it

YOU WERE HERE is an app: install it from the browser menu ("Install", or "Add to Home Screen" on a phone) and it opens in its own window, also without internet. `sw.js` lists the files it keeps; it is generated, and needs a rebuild when a file is added, renamed or removed.

## The relay

    node relay.mjs

The site first tries to download images straight from Google. If the browser blocks that, the site asks for this program. It listens on this machine only (127.0.0.1:9704), answers only the page on :9703, fetches only from `lh3.googleusercontent.com`, and stores and logs nothing.

**GitHub Pages has no server.** If direct downloads turn out not to work with real photos, a published version can connect and pick but not receive the images. Samples and files from the computer would work there. Google Photos would need a relay hosted somewhere else, which your photos and token would pass through, and a new `js/download.js`. Other people would also have to be on the test user list, or the app would have to pass Google's verification.

To see which path was used, open the browser console: the line starts with `[you-were-here]`.

## What is saved

In this browser's IndexedDB: the pixel-art version, date, place and file name. In localStorage: the Client ID, which is not a secret. The token lives only in the tab's memory. The original photo is not kept.

Google gives dates in universal time and the site shows them in this computer's time zone. A photo taken far away around midnight can be off by one day.

Without internet the globe, the saved photos, Takeout and files from the computer keep working. Google Photos needs the connection, and the page says so.

## Tests

With the site running on :9703 and Google Chrome installed:

    node --test tests/*.test.mjs
    for g in connect pins files map; do node tests/browser.mjs $g & done; wait

To play with the fake Google by hand: `node tests/fake-google.mjs`, then http://localhost:9703/?fake

The icon and the share image are drawn by the site's own code: `node tools/images.mjs` makes them again.

`node tools/map.mjs <folder>` makes the map files again from the Natural Earth 1:10m `.geojson` files (land, minor_islands, lakes, rivers_lake_centerlines, admin_0_boundary_lines_land, glaciated_areas and populated_places_simple, without the `ne_10m_` prefix).

## Credits

Map data: [Natural Earth](https://www.naturalearthdata.com), public domain. Map styles from Hello World and the Milky Way from [WEB-GALAXY](https://github.com/saulofilho/WEB-GALAXY). The globe, the converter and the sample photos come from `globo/moodboard/`. MARQUEE, PRECINCT and IBM Plex Sans: SIL OFL (`fonts/OFL.txt`). Reference cities: tz database, public domain.
