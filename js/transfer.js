// The QR Sync Hub: batching records into QR-sized parts, importing them on
// the Master, duplicate detection, receipts, and full event backups.
window.Transfer = (function () {
  const MAGIC = 'biobuzz';
  const RECEIPT_MAGIC = 'biobuzz-receipt';
  const MAX_MATCHES_PER_PART = 5;
  const MAX_PITS_PER_PART = 1;

  function isPending(rec) {
    return (rec.version || 1) > (rec.syncedVersion || 0);
  }

  function chunk(arr, size) {
    const out = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
  }

  async function buildBatchParts(setup, matches, pits) {
    const batchId = Utils.uuid();
    const rawParts = [];
    chunk(matches, MAX_MATCHES_PER_PART).forEach((items) => rawParts.push({ type: 'm', items }));
    chunk(pits, MAX_PITS_PER_PART).forEach((items) => rawParts.push({ type: 'p', items }));
    if (rawParts.length === 0) return { batchId, parts: [] };

    const chk = await Utils.pinCheckValue(setup.teamNumber, setup.eventCode, setup.teamPin, batchId);
    const parts = rawParts.map((rp, idx) => {
      const payload = {
        k: MAGIC,
        v: 1,
        tn: setup.teamNumber,
        ec: setup.eventCode,
        chk,
        bi: batchId,
        si: setup.scoutId,
        sn: setup.scoutName,
        pi: idx + 1,
        pc: rawParts.length,
        ty: rp.type,
      };
      if (rp.type === 'm') payload.ms = rp.items.map(Model.packMatch);
      else payload.ps = rp.items.map(Model.packPit);
      const text = JSON.stringify(payload);
      const summary =
        rp.type === 'm'
          ? `${rp.items.length} match ${rp.items.length === 1 ? 'entry' : 'entries'} (Matches ${rp.items.map((m) => m.match).join(', ')})`
          : `${rp.items.length} pit report${rp.items.length === 1 ? '' : 's'} (Team ${rp.items.map((p) => p.teamNumber).join(', ')})`;
      return { index: idx + 1, count: rawParts.length, text, summary, type: rp.type };
    });
    return { batchId, parts };
  }

  // One file holding every record the scout chose to send, however many. It
  // uses the same payload as a QR part (type 'r', part 1 of 1), so the Master
  // runs the same team/event/PIN checks and duplicate handling on it.
  async function buildReport(setup, matches, pits) {
    const batchId = Utils.uuid();
    const chk = await Utils.pinCheckValue(setup.teamNumber, setup.eventCode, setup.teamPin, batchId);
    const payload = {
      k: MAGIC,
      v: 1,
      tn: setup.teamNumber,
      ec: setup.eventCode,
      chk,
      bi: batchId,
      si: setup.scoutId,
      sn: setup.scoutName,
      pi: 1,
      pc: 1,
      ty: 'r',
      ms: matches.map(Model.packMatch),
      ps: pits.map(Model.packPit),
    };
    return {
      batchId,
      text: JSON.stringify(payload),
      filename: reportFilename(setup),
      matchItems: matches.map((m) => ({ recordId: m.recordId, version: m.version || 1 })),
      pitItems: pits.map((p) => ({ recordId: p.recordId, version: p.version || 1 })),
    };
  }

  // .txt rather than .json: Android's share sheet refuses .json files, and the
  // Master's file picker already accepts .txt.
  function reportFilename(setup) {
    const safe = (value) => String(value || '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'x';
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
    return `biobuzz-report-${safe(setup.teamNumber)}-${safe(setup.eventCode)}-${safe(setup.scoutName)}-${stamp}.txt`;
  }

  // Scout side: marks the records in a report as Sent, at the version that went
  // into the report. A record edited after the report stays pending.
  async function markReportSent(report) {
    return applyReceipt({ items: report.matchItems, pitItems: report.pitItems });
  }

  function parsePayload(text) {
    let obj;
    try {
      obj = JSON.parse(text.trim());
    } catch (e) {
      return { error: 'damaged', message: "That code or text didn't scan as a BIOBUZZ transfer. Try again, or ask the scout to re-send it." };
    }
    if (!obj || obj.k !== MAGIC) {
      return { error: 'damaged', message: "That doesn't look like a BIOBUZZ transfer. Check it's a Scout QR or transfer text, not something else." };
    }
    if (obj.v !== 1) {
      return { error: 'version', message: 'This transfer needs a different app version. Make sure both devices are on the same version of the app.' };
    }
    return { ok: true, obj };
  }

  async function checkOwnership(obj, setup) {
    if (String(obj.tn) !== String(setup.teamNumber)) {
      return { error: 'team', message: `This transfer is for Team ${obj.tn}, but this Master is set up for Team ${setup.teamNumber}. Check the Team Number on one of the devices.` };
    }
    if (String(obj.ec) !== String(setup.eventCode)) {
      return { error: 'event', message: `This transfer is for Event "${obj.ec}", but this Master is set up for event "${setup.eventCode}". Check the Event Code.` };
    }
    const expected = await Utils.pinCheckValue(obj.tn, obj.ec, setup.teamPin, obj.bi);
    if (expected !== obj.chk) {
      return { error: 'pin', message: "This transfer's Team PIN doesn't match this Master's PIN. Check the Team PIN on both devices." };
    }
    return { ok: true };
  }

  async function findDupPartners(dupKey, excludeRecordId) {
    const rows = await Db.getAllByIndex('matches', 'dupKey', dupKey);
    return rows.filter((r) => r.recordId !== excludeRecordId);
  }

  async function resolveDupReview(dupKey) {
    const partners = await findDupPartners(dupKey, null);
    if (partners.length < 2) {
      await Db.del('dupReviews', dupKey);
      return;
    }
    const existing = await Db.get('dupReviews', dupKey);
    if (existing && existing.status === 'resolved') return;
    const earliest = partners.slice().sort((a, b) => (a.updatedAt || '').localeCompare(b.updatedAt || ''))[0];
    await Db.put('dupReviews', {
      dupKey,
      status: 'auto',
      approvedRecordId: earliest.recordId,
      candidateIds: partners.map((p) => p.recordId),
      updatedAt: Utils.nowIso(),
    });
  }

  // Imports one scanned/pasted/file part on the Master. Returns a result the
  // UI can show immediately, e.g. "3 added · 1 already here · 1 needs review".
  async function importPart(text, setup) {
    const parsed = parsePayload(text);
    if (parsed.error) return parsed;
    const obj = parsed.obj;
    const owner = await checkOwnership(obj, setup);
    if (owner.error) return owner;

    const partKey = `${obj.bi}::${obj.pi}`;
    const already = await Db.get('partLog', partKey);

    let added = 0,
      updated = 0,
      alreadyHere = 0,
      needsReview = 0;
    const matchIds = [];
    const pitIds = [];

    // A QR part carries matches or pit reports; a report file carries both.
    if (Array.isArray(obj.ms)) {
      for (const packed of obj.ms) {
        const incoming = Model.unpackMatch(packed);
        const existing = await Db.get('matches', incoming.recordId);
        let finalVersion = incoming.version;
        if (!existing) {
          await Db.put('matches', incoming);
          added++;
        } else if (incoming.version > existing.version) {
          await Db.put('matches', Object.assign({}, incoming, { syncedVersion: existing.syncedVersion }));
          updated++;
        } else {
          finalVersion = existing.version;
          alreadyHere++;
        }
        const partners = await findDupPartners(incoming.dupKey, incoming.recordId);
        if (partners.length > 0) {
          needsReview++;
          await resolveDupReview(incoming.dupKey);
        }
        matchIds.push({ recordId: incoming.recordId, version: finalVersion });
      }
    }
    if (Array.isArray(obj.ps)) {
      for (const packed of obj.ps) {
        const incoming = Model.unpackPit(packed);
        const existing = await Db.get('pit', incoming.recordId);
        let finalVersion = incoming.version;
        if (!existing) {
          await Db.put('pit', incoming);
          added++;
        } else if (incoming.version > existing.version) {
          await Db.put('pit', incoming);
          updated++;
        } else {
          finalVersion = existing.version;
          alreadyHere++;
        }
        pitIds.push({ recordId: incoming.recordId, version: finalVersion });
      }
    }

    await Db.put('partLog', {
      partKey,
      batchId: obj.bi,
      partIndex: obj.pi,
      partCount: obj.pc,
      scoutId: obj.si,
      scoutName: obj.sn,
      kind: obj.ty === 'r' ? 'report' : 'qr',
      savedAt: Utils.nowIso(),
      matchIds,
      pitIds,
    });

    return {
      ok: true,
      repeat: !!already,
      scoutName: obj.sn,
      matchCount: matchIds.length,
      pitCount: pitIds.length,
      added,
      updated,
      alreadyHere,
      needsReview,
      partIndex: obj.pi,
      partCount: obj.pc,
      batchId: obj.bi,
      type: obj.ty,
    };
  }

  async function buildReceipt(batchId) {
    const allParts = await Db.getAll('partLog');
    const mine = allParts.filter((p) => p.batchId === batchId);
    if (mine.length === 0) return null;
    const matchIds = [];
    const pitIds = [];
    const seenM = new Set();
    const seenP = new Set();
    mine.forEach((p) => {
      (p.matchIds || []).forEach((m) => {
        if (!seenM.has(m.recordId)) {
          seenM.add(m.recordId);
          matchIds.push(m);
        }
      });
      (p.pitIds || []).forEach((pi) => {
        if (!seenP.has(pi.recordId)) {
          seenP.add(pi.recordId);
          pitIds.push(pi);
        }
      });
    });
    const partsPresent = new Set(mine.map((p) => p.partIndex));
    const totalParts = mine[0].partCount;
    const payload = {
      k: RECEIPT_MAGIC,
      v: 1,
      bi: batchId,
      partsReceived: partsPresent.size,
      partsTotal: totalParts,
      items: matchIds,
      pitItems: pitIds,
    };
    return { text: JSON.stringify(payload), matchCount: matchIds.length, pitCount: pitIds.length, partsReceived: partsPresent.size, partsTotal: totalParts };
  }

  function parseReceipt(text) {
    let obj;
    try {
      obj = JSON.parse(text.trim());
    } catch (e) {
      return { error: 'damaged', message: "That doesn't look like a receipt. Try scanning or pasting it again." };
    }
    if (!obj || obj.k !== RECEIPT_MAGIC) {
      return { error: 'damaged', message: "That doesn't look like a receipt from the Master device." };
    }
    return { ok: true, obj };
  }

  // Scout side: marks local records Synced up to the version the Master
  // acknowledged. A record the scout edited afterward stays pending.
  async function applyReceipt(obj) {
    let syncedCount = 0;
    for (const item of obj.items || []) {
      const rec = await Db.get('matches', item.recordId);
      if (rec && item.version >= (rec.syncedVersion || 0)) {
        rec.syncedVersion = Math.max(rec.syncedVersion || 0, item.version);
        await Db.put('matches', rec);
        syncedCount++;
      }
    }
    let pitSyncedCount = 0;
    for (const item of obj.pitItems || []) {
      const rec = await Db.get('pit', item.recordId);
      if (rec && item.version >= (rec.syncedVersion || 0)) {
        rec.syncedVersion = Math.max(rec.syncedVersion || 0, item.version);
        await Db.put('pit', rec);
        pitSyncedCount++;
      }
    }
    return { syncedCount, pitSyncedCount };
  }

  async function exportBackup(setup) {
    const [matches, pit, dupReviews, metaAll] = await Promise.all([
      Db.getAll('matches'),
      Db.getAll('pit'),
      Db.getAll('dupReviews'),
      Db.getAll('meta'),
    ]);
    return JSON.stringify(
      {
        k: 'biobuzz-backup',
        v: 1,
        exportedAt: Utils.nowIso(),
        teamNumber: setup.teamNumber,
        eventCode: setup.eventCode,
        matches,
        pit,
        dupReviews,
        meta: metaAll,
      },
      null,
      2
    );
  }

  function backupFilename(setup) {
    return `biobuzz-backup-${setup.teamNumber}-${setup.eventCode}-${new Date().toISOString().slice(0, 10)}.json`;
  }

  async function scoutingDataSummary() {
    const [matches, pit] = await Promise.all([Db.getAll('matches'), Db.getAll('pit')]);
    return {
      matchCount: matches.length,
      pitCount: pit.length,
      unsyncedCount: matches.filter(isPending).length + pit.filter(isPending).length,
    };
  }

  // Wipes every event's records, not just the current one, because the pick
  // list doesn't filter by event and old test data would otherwise leak in.
  // Strategy weights and pick gap are kept on purpose; the pick list order is
  // per-event team data, so it goes too.
  async function clearAllScoutingData() {
    await Db.clearStore('matches');
    await Db.clearStore('pit');
    await Db.clearStore('dupReviews');
    await Db.clearStore('partLog');
    await Db.del('meta', 'pickList');
    State.clearDraft('match');
    State.clearDraft('pit');
  }

  async function countRecordsForEvent(eventCode) {
    const [matches, pit] = await Promise.all([Db.getAll('matches'), Db.getAll('pit')]);
    return matches.filter((r) => r.eventCode === eventCode).length + pit.filter((r) => r.eventCode === eventCode).length;
  }

  // Fixes a mistyped event code: moves every record (and open draft) saved
  // under the old code to the new one. Versions go up so the records count as
  // not sent yet, and the Master gets the corrected code on the next send.
  async function changeEventCode(oldCode, newCode) {
    const now = Utils.nowIso();
    let moved = 0;
    const touchedDupKeys = [];
    for (const rec of await Db.getAll('matches')) {
      if (rec.eventCode !== oldCode) continue;
      const oldDupKey = rec.dupKey;
      rec.eventCode = newCode;
      rec.dupKey = Model.dupKey(newCode, rec.division, rec.match, rec.scoutedRobot);
      rec.version = (rec.version || 1) + 1;
      rec.updatedAt = now;
      await Db.put('matches', rec);
      touchedDupKeys.push({ oldDupKey, newDupKey: rec.dupKey });
      moved++;
    }
    for (const rec of await Db.getAll('pit')) {
      if (rec.eventCode !== oldCode) continue;
      rec.eventCode = newCode;
      rec.version = (rec.version || 1) + 1;
      rec.updatedAt = now;
      await Db.put('pit', rec);
      moved++;
    }
    // Carry any duplicate-review decision over to its new key, then recheck.
    for (const { oldDupKey, newDupKey } of touchedDupKeys) {
      const oldRow = await Db.get('dupReviews', oldDupKey);
      if (oldRow) {
        await Db.del('dupReviews', oldDupKey);
        await Db.put('dupReviews', Object.assign({}, oldRow, { dupKey: newDupKey }));
      }
      await resolveDupReview(newDupKey);
    }
    ['match', 'pit'].forEach((type) => {
      const draft = State.getDraft(type);
      if (!draft || draft.eventCode !== oldCode) return;
      draft.eventCode = newCode;
      if (type === 'match') draft.dupKey = Model.dupKey(newCode, draft.division, draft.match, draft.scoutedRobot);
      State.saveDraft(draft, type);
    });
    return { moved };
  }

  async function restoreBackup(text) {
    const obj = JSON.parse(text);
    if (!obj || obj.k !== 'biobuzz-backup') throw new Error('Not a BIOBUZZ backup file.');
    await Db.clearStore('matches');
    await Db.clearStore('pit');
    await Db.clearStore('dupReviews');
    await Db.clearStore('meta');
    for (const m of obj.matches || []) await Db.put('matches', m);
    for (const p of obj.pit || []) await Db.put('pit', p);
    for (const d of obj.dupReviews || []) await Db.put('dupReviews', d);
    for (const me of obj.meta || []) await Db.put('meta', me);
    return { matchCount: (obj.matches || []).length, pitCount: (obj.pit || []).length, teamNumber: obj.teamNumber, eventCode: obj.eventCode };
  }

  return {
    isPending,
    buildBatchParts,
    buildReport,
    markReportSent,
    importPart,
    buildReceipt,
    parseReceipt,
    applyReceipt,
    resolveDupReview,
    exportBackup,
    backupFilename,
    scoutingDataSummary,
    clearAllScoutingData,
    countRecordsForEvent,
    changeEventCode,
    restoreBackup,
  };
})();
