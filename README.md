# BIOBUZZ Scout

An offline-first scouting app for the 2026–27 FTC BIOBUZZ season, built for RoboRangers 10035 — and open for any FTC team to use with their own team number, PIN, and Master device.

No accounts, no cloud database, no internet needed at the tournament. Everything is saved on each device and shared between devices with QR codes (or a plain text/file fallback).

## Try it right now, on this computer

You don't need to publish anything to try it out first.

1. Open a terminal in this folder (in File Explorer: click the address bar, type `powershell`, press Enter).
2. Run:

```powershell
python -m http.server 8420
```

3. Open a browser to `http://localhost:8420/`.
4. Walk through setup, enter a match, and poke around. Everything saves to that browser's storage.

(This is just for trying it locally on one computer. To actually use it at a tournament across multiple devices, you need to publish it — see below.)

## Docs

- **[docs/PUBLISHING_GUIDE.md](docs/PUBLISHING_GUIDE.md)** — put the app on the web at one link, and confirm it works offline. Start here.
- **[docs/DEVICE_SETUP_GUIDE.md](docs/DEVICE_SETUP_GUIDE.md)** — first-time setup on each phone/tablet/laptop.
- **[docs/MATCH_DAY_GUIDE.md](docs/MATCH_DAY_GUIDE.md)** — how to scout, sync, back up, and run the pick list at the event, plus what's been checked already vs. what still needs testing on your real devices.

## What's in the app

- **Match Scouting** — one entry per robot per match: Auto (LEAVE, PARK, HIVE tips), TeleOp (POLLEN/NECTAR made, HIVE tips), Endgame (FLOWER placements, Final PARK), and a quick post-match recap.
- **Pit Scouting** — a structured interview with quick-choice answers and a notes box.
- **Send Data / Sync Hub** — Scouts create one report file with all their records and email it via the phone's Share menu, then mark it Sent. The Master imports many report files at once. QR codes (up to 5 matches each) with a scan-back receipt remain as a no-Wi-Fi backup.
- **Strategy Dashboard** — Team Analysis (phase averages, reliability, Typical/Low Match) and an Alliance Pick List (weighted scouting score, adjustable Auto/TeleOp/Endgame weights, grouping, manual order, Preferred/Backup/Review/Unavailable status).
- **Backups** — export/restore the whole event (matches, pit reports, duplicate decisions, strategy settings) as one file, for switching Master devices.

## How it's built

Plain HTML/CSS/JavaScript — no build step, no `npm install`. Two small vendored libraries (`vendor/qrcode.js` for generating QR codes, `vendor/jsQR.js` for scanning them) run entirely offline. A service worker (`sw.js`) caches everything after the first visit so the app keeps working with no internet.
