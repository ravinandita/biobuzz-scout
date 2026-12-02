# Publishing BIOBUZZ Scout — Plain-English Guide

"Publishing" just means putting the app's files on a web server so it has one link (like `https://your-app-name.vercel.app`). Anyone who opens that link — any FTC team — gets their own copy of the app on their own device, with their own Team Number, PIN, and records. Nothing is shared between teams except the one link.

You only have to do this once (and again any time you want to push an update).

You have two good options. **Option A needs no software installed at all.** Option B is a little faster to update but needs one free tool.

---

## Option A: GitHub Pages (no installs, all in a web browser)

1. Go to [github.com](https://github.com) and click **Sign up** (free).
2. Once logged in, click the **+** icon top-right → **New repository**.
   - Name it something like `biobuzz-scout`.
   - Leave it **Public**.
   - Click **Create repository**.
3. On the new repository's page, click **uploading an existing file** (or **Add file → Upload files**).
4. Open the `FTC Scouting App` folder on this computer in File Explorer, select **all the files and folders inside it** (index.html, manifest.webmanifest, sw.js, the `css`, `js`, `vendor`, `icons`, `docs` folders — everything), and **drag them all into the GitHub upload box** at once. GitHub keeps the folder structure.
5. Scroll down and click **Commit changes**.
6. Click the repository's **Settings** tab → **Pages** (left sidebar).
7. Under **Build and deployment → Source**, choose **Deploy from a branch**. Under **Branch**, choose `main` and `/ (root)`, then **Save**.
8. Wait about a minute, then reload the Pages settings page. It will show your link, something like:
   `https://YOUR-USERNAME.github.io/biobuzz-scout/`
9. That's the one link to give every scout and the Master device.

**To publish an update later:** repeat step 3–5 to upload the changed files again (GitHub will ask to replace them — say yes). Then open `sw.js` in the upload box's text editor (or edit it on your computer first) and change `biobuzz-scout-v1` to `biobuzz-scout-v2` (bump the number) so devices know to grab the new files — see "Why bump the version number" below.

---

## Option B: Vercel (a little faster, needs Node.js once)

1. Install [Node.js](https://nodejs.org) (the "LTS" version) — one-time install, free.
2. Open a terminal in the `FTC Scouting App` folder. In File Explorer, click the address bar, type `powershell`, press Enter.
3. Run:

```powershell
npx vercel
```

4. The first time, it opens a browser page asking you to log in (free account, email or GitHub). Approve it.
5. Back in the terminal, answer the prompts:
   - "Set up and deploy?" → **Y**
   - "Link to existing project?" → **N**
   - Project name → press Enter to accept the default
   - "In which directory is your code located?" → press Enter (current folder)
   - It auto-detects no framework — press Enter / accept defaults for the rest.
6. It prints a link like `https://biobuzz-scout-xxxx.vercel.app` — that's a preview link. For the real permanent link, run:

```powershell
npx vercel --prod
```

That prints your permanent link. Give that one to the team.

**To publish an update later:** from the same folder, bump the version number in `sw.js` (see below), then just run `npx vercel --prod` again.

---

## Why bump the version number in `sw.js`

The app saves a copy of itself on each device so it works with no internet. That copy only refreshes when the device notices the files changed. Open `sw.js` and find this line near the top:

```js
const CACHE_NAME = 'biobuzz-scout-v1';
```

Every time you publish an update, change `v1` to `v2`, then `v3`, and so on, **before** you publish. That tells every device "there's something new, go get it" next time it opens the app with internet.

---

## How to check the published app actually works offline

Do this on **each** device before trusting it at a tournament:

1. Make sure the device has internet (Wi-Fi or cellular).
2. Open the published link in the browser (Safari on iPhone/iPad, Chrome on Android, Edge or Chrome on Windows).
3. Wait about 10 seconds after the page loads (this gives it time to save itself for offline use).
4. Turn on **Airplane Mode** (or turn off Wi-Fi).
5. Fully close the browser tab/app (swipe it away, don't just switch apps).
6. Reopen the browser and go to the same link again (or tap the Home Screen icon if you added one — see the Device Setup Guide).
7. **It should load normally** and you should be able to tap around and start a match entry.

If it doesn't load: turn connectivity back on, open the link once more, wait longer this time (give it 30 seconds, especially on a slow connection — there are a few files to download, including the QR code libraries), then repeat the airplane-mode test.

---

## Adding the app to the Home Screen (do this on every device)

**iPhone / iPad (Safari):**
1. Open the published link in **Safari** (not Chrome — Add to Home Screen only works from Safari on iOS).
2. Tap the **Share** icon (square with an arrow) at the bottom.
3. Scroll down and tap **Add to Home Screen** → **Add**.

**Android phone / tablet (Chrome):**
1. Open the published link in **Chrome**.
2. Tap the **⋮** menu (top-right) → **Add to Home screen** or **Install app**.
3. Confirm **Install** / **Add**.

**Windows laptop or desktop (Edge or Chrome):**
1. Open the published link.
2. Click the **install icon** in the address bar (a little monitor-with-arrow icon on the right side of the address bar), or open the **⋮** menu → **Apps** → **Install this site as an app**.
3. Confirm **Install**. This creates a Start Menu / taskbar shortcut that opens the app in its own window.

Once installed this way, the device shows **"Ready for offline use"** behavior automatically — it opens straight to the app, no browser address bar, and keeps working with no internet.
