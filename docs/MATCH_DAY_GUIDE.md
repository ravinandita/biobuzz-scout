# Match Day Guide — RoboRangers 10035 at Michigan States (Northwood)

## Morning of the event

1. Every scout's device: open the app once if there's venue Wi-Fi, just to be sure it's the latest version. If there's no Wi-Fi, that's fine — it already works offline from setup day.
2. Confirm the gear icon shows the right Team Number, Team PIN, Event Code, and Scout Name on every device.
3. Confirm the Master laptop is set to **Master**, not Scout, and is plugged in / charged.
4. Pick who's scouting which matches — two scouts can watch the same match if they're each watching a different robot (even two robots on the same alliance).

## Scouting a match (Scout devices)

1. Before the match: confirm **Match Number**, **Robot I'm Scouting**, and **Red/Blue**. Fix the match number if the schedule skipped or repeated one. Optionally note Start Spot / Auto Path.
2. During Auto: tap LEAVE and Auto PARK once you know them, tap `+` on Auto HIVE Tips for each one this robot clearly causes.
3. During TeleOp: tap `+` on POLLEN Made / NECTAR Made every time a shot lands, and TeleOp HIVE Tips for each clear tip. Keep these visible through the last 60 seconds.
4. Final 60 seconds: tap `+` on NECTAR Placed in FLOWERS for each placement you see, and set Final PARK once you know it.
5. After the match: set Major Downtime, tap any quick tags that apply (No-show, Disabled, Tipped Over, Stalled, Effective Defense, Steady Driving, Human Player NECTAR Entry), jot a quick note if useful, and optionally fill in Alliance Results.
6. Tap **Save & Start Next Match**. You'll see a confirmation like "Match 12 saved · 4 Unsynced Matches Ready" and the match number advances by one automatically.
7. Made a mistake on a recent one? Scroll down to **Recent Matches**, tap it, fix it, and save again — it corrects the same record instead of creating a duplicate.

**If you couldn't watch the whole match:** tap **"I couldn't see this whole match (mark Unobserved)"** instead of guessing. That keeps it out of the averages instead of silently counting as a zero.

## Pit scouting

Open the **Pit Scouting** tab, enter the team number you're interviewing, and go through the questions in order. Mark **"Seen in pit"** only for things you actually watched (like the placement mechanism) — everything else is automatically labeled Team Reported.

## Sending your records to the Master

### Main way: email a report (whenever you have Wi-Fi, e.g. end of day)

**On your Scout device:**
1. Open **Send Data**, tap **Create Report**. One file with all your unsent matches and pit reports is saved to your Downloads.
2. Tap **Email / Share Report**, pick your email app, and send it to the Master's address. No Wi-Fi? Gmail keeps it in the Outbox and sends it later.
3. Once it's sent, tap **I've Sent It: Mark as Sent**. Those records stay on your device but won't be in your next report.
4. Need to re-send everything (e.g. an email got lost)? Tick **Also include records already marked Sent** before tapping Create Report.

**On the Master:**
1. Save each scout's report attachment from email.
2. Open **Sync Hub** → **Open Report Files**, and select all the reports at once. Each file shows its own result, like "Report from Amit (6 matches, 2 pit reports): 8 added". Red lines mean that file was refused; read the reason (usually a different Event Code).
3. Importing the same report twice is safe; it just says "already here".

### Backup way: QR codes (no Wi-Fi at all)

**On your Scout device:**
1. Open **Send Data** → **Send by QR code instead** → **Generate Batch QR Codes**.
2. If you see more than one part ("Part 1 of 2", etc.), show each one to the Master's camera in turn. Each code holds up to 5 matches.
3. If scanning is slow (bright light, glare), use **Copy Transfer Text** or **Save Transfer File** instead.

**On the Master:**
1. Scan each part (or import the file/text). You'll see a result like "3 added · 1 already here · 1 needs review" after each part.
2. Once you've gotten everything from that scout, tap **Finish & Show Receipt** under their name.

**Back on your Scout device:**
1. Open **Send Data** → **Send by QR code instead** → **Scan Receipt** (or paste the receipt text).
2. Records the Master confirmed are marked Sent. Anything not covered (missed a part, or you edited it after sending) stays unsent; send it again next time.

## Moving a transfer file with no venue Wi-Fi

If camera scanning isn't working and the devices aren't on the same network, use **Save Transfer File** on the Scout device, then get that file onto the Master however you normally move files between these two devices — a USB cable, a shared flash drive, Bluetooth/AirDrop, or a messaging app that lets you send files. On the Master, use **Open Report Files** and pick it.

## Duplicate observations

If two scouts both watched Team 12345 in Match 12 (in the same division), the Master's **Duplicate Observations Needing Review** list shows both side by side. The app picks the earliest one by default so the dashboard keeps working, but the strategy lead should review these between matches and pick whichever report looks more reliable.

## Backing up or switching Masters

Only **one Master should be active at a time** for your team at this event.

- **Routine backup:** on the Master, open **Backup** → **Export Event Backup** → save the file somewhere safe (a flash drive, cloud folder, email to yourself if there's Wi-Fi).
- **Switching to a new Master device:** export a backup from the old one, open the app on the new device, set it up as **Master** with the same Team Number/PIN/Event Code, then go to **Backup** → **Restore Event Backup** and pick the file. **Check the restored Team Analysis and Pick List before the new device takes over** — don't let scouts send new batches to it until you've confirmed the restore worked.

## Updating the Alliance Pick List during alliance selection

1. Open the **Pick List** tab on the Master.
2. Adjust the Auto/TeleOp/Endgame weight sliders if you want to re-balance (default: 15% / 55% / 30%).
3. Set each team's status: **Preferred**, **Backup**, **Review**, or **Unavailable** (once another alliance picks them), and jot a short reason if it helps.
4. Use the ↑ / ↓ buttons to put teams in your own order — that manual order sticks even if you move the weight sliders afterward.
5. Dashed lines mark a new "tier" (more than the grouping gap — default 10 points — behind the group's top score). Adjust the gap number if 10 doesn't feel right once you see real data.

---

## What's already been checked (in a simulated browser, not yet on real hardware)

- Offline setup, saving six-plus matches in a row, draft recovery after closing/reopening, and fixing a saved match from Recent Matches.
- Full match flow: counters, Yes/No/Can't-tell toggles, Unobserved/No-show tags, Save & Start Next Match (advances match number, resets the right fields, keeps the rest).
- QR batch generation (short-key JSON, splits at 5 matches per code), Master import with the "X added · Y already here · Z needs review" summary, duplicate detection across two different scouts.
- Receipt generation and the scoring math (Team Analysis averages and the weighted Auto/TeleOp/Endgame ranking score) checked by hand against the numbers shown.
- Export Event Backup → Restore Event Backup round-trip.
- The app fully reloading and working with the local server turned off entirely (true offline), and the layout at phone width.

## What you still need to verify yourselves before States (Section 7 of the plan)

- [ ] Camera QR **scanning** on your actual devices — a simulated browser can't test a real camera. Test the RoboRangers laptop's webcam specifically, including in bright light.
- [ ] Installing to the Home Screen and the airplane-mode offline test on each real device you're bringing (iPhone, iPad, Android phone/tablet, the Windows laptop).
- [ ] Moving a transfer file between your actual devices with no Wi-Fi (cable / flash drive / AirDrop — whichever you'll really use).
- [ ] A full rehearsal: one student using this app and another using your paper scouting card on the same live or recorded match, then comparing what they captured.
- [ ] Deciding whether the default 10-point grouping gap on the Pick List actually feels right once you have real scouting numbers.
- [ ] Bring paper scouting cards as a backup at the venue regardless.
