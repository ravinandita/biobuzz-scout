// QR Sync Hub. Scout side generates/shows batch QR codes and scans the
// receipt back. Master side scans/imports and issues receipts + backups.
window.UiSync = (function () {
  let scoutContainer = null;
  let masterContainer = null;
  let batchParts = [];
  let batchIndex = 0;
  let activeScanner = null;
  let lastScanText = '';
  let lastScanAt = 0;

  // ---------- Scout side ----------

  // Only this event's records are sent, so practice data saved under another
  // code (e.g. PRACTICE) never reaches the Master's pick list for the real event.
  async function allScoutRecords(setup) {
    const isMine = (r) => r.scoutId === setup.scoutId && r.eventCode === setup.eventCode;
    const matches = (await Db.getAllByIndex('matches', 'scoutId', setup.scoutId)).filter(isMine);
    const pit = (await Db.getAll('pit')).filter(isMine);
    return { matches, pit };
  }

  async function pendingScoutRecords(setup) {
    const { matches, pit } = await allScoutRecords(setup);
    return { matches: matches.filter(Transfer.isPending), pit: pit.filter(Transfer.isPending) };
  }

  async function otherEventPendingCount(setup) {
    const matches = await Db.getAllByIndex('matches', 'scoutId', setup.scoutId);
    const pit = (await Db.getAll('pit')).filter((r) => r.scoutId === setup.scoutId);
    return [...matches, ...pit].filter((r) => r.eventCode !== setup.eventCode && Transfer.isPending(r)).length;
  }

  function plural(count, word, pluralWord) {
    return `${count} ${count === 1 ? word : pluralWord || word + 's'}`;
  }

  async function renderScout(container) {
    scoutContainer = container;
    const setup = App.requireSetup();
    if (!setup) return;
    const { matches, pit } = await pendingScoutRecords(setup);
    const otherEventCount = await otherEventPendingCount(setup);
    const otherEventNote = otherEventCount
      ? `<p class="muted">${plural(otherEventCount, 'unsent record')} from other events (not "${Utils.escapeHtml(setup.eventCode)}") won't be included.</p>`
      : '';
    container.innerHTML = `
      <div class="card">
        <h2>Send Your Records</h2>
        <div class="btn-row" style="margin-bottom:12px;">
          <span class="badge amber">${plural(matches.length, 'Match', 'Matches')} Not Sent Yet</span>
          <span class="badge amber">${plural(pit.length, 'Pit Report')} Not Sent Yet</span>
        </div>
        ${otherEventNote}
        <label style="display:flex;gap:8px;align-items:flex-start;margin-bottom:12px;">
          <input id="include-sent" type="checkbox" style="margin-top:3px;" />
          <span>Also include records already marked Sent (use this to re-send everything)</span>
        </label>
        <button id="create-report" class="btn">Create Report</button>
        <p class="muted">Puts your records into one file, saves it to this device's Downloads, then lets you email it to the Master.</p>
      </div>
      <div id="report-area"></div>
      <details class="card">
        <summary><strong>Send by QR code instead</strong></summary>
        <div style="margin-top:12px;">
          <button id="gen-batch" class="btn secondary" ${matches.length + pit.length === 0 ? 'disabled' : ''}>Generate Batch QR Codes</button>
          <p class="muted">Show each code to the Master's camera, or use Copy Text / Save File if scanning is hard.</p>
          <div id="batch-area"></div>
          <h3>Confirm Receipt</h3>
          <p class="muted">After the Master finishes your batch, scan or paste its receipt here to mark your records Sent.</p>
          <button id="scan-receipt-btn" class="btn secondary">Scan Receipt (camera)</button>
          <video id="receipt-video" class="hidden" autoplay playsinline muted></video>
          <canvas id="receipt-canvas" class="hidden"></canvas>
          <div class="field" style="margin-top:10px;">
            <label for="receipt-text">Or paste receipt text</label>
            <textarea id="receipt-text" placeholder="paste the receipt text here"></textarea>
          </div>
          <button id="apply-receipt-btn" class="btn secondary">Apply Receipt Text</button>
          <div id="receipt-result" class="muted" style="margin-top:8px;"></div>
        </div>
      </details>`;

    container.querySelector('#create-report').addEventListener('click', async () => {
      const includeSent = container.querySelector('#include-sent').checked;
      const records = includeSent ? await allScoutRecords(setup) : await pendingScoutRecords(setup);
      if (records.matches.length + records.pit.length === 0) {
        App.toast(includeSent ? 'There are no records on this device to send.' : 'Nothing new to send. Tick the box to re-send everything.');
        return;
      }
      const report = await Transfer.buildReport(setup, records.matches, records.pit);
      // Every report is saved locally first, so there's a copy even if the email never goes out.
      Utils.downloadTextFile(report.filename, report.text, 'text/plain');
      renderReportArea(setup, report, records.matches.length, records.pit.length);
    });

    container.querySelector('#gen-batch').addEventListener('click', async () => {
      const { matches: m2, pit: p2 } = await pendingScoutRecords(setup);
      const result = await Transfer.buildBatchParts(setup, m2, p2);
      batchParts = result.parts;
      batchIndex = 0;
      renderBatchArea();
    });

    container.querySelector('#scan-receipt-btn').addEventListener('click', () => startReceiptScanner(setup));
    container.querySelector('#apply-receipt-btn').addEventListener('click', async () => {
      const text = container.querySelector('#receipt-text').value;
      await handleReceiptText(text, setup);
    });
  }

  function renderReportArea(setup, report, matchCount, pitCount) {
    const area = scoutContainer.querySelector('#report-area');
    const countsText = `${plural(matchCount, 'match', 'matches')} and ${plural(pitCount, 'pit report')}`;
    area.innerHTML = `
      <div class="card" style="border-color:var(--ok);">
        <h3>Report ready: ${countsText}</h3>
        <p>Saved to this device's Downloads as<br/><strong>${Utils.escapeHtml(report.filename)}</strong></p>
        <div class="btn-stack">
          <button id="share-report" class="btn">Email / Share Report</button>
          <button id="save-report-again" class="btn secondary">Save File Again</button>
        </div>
        <h3 style="margin-top:16px;">After you've sent it</h3>
        <p class="muted">Check the file is in your Downloads and the email went out. Then mark these records as Sent: they stay on this device but won't be in your next report.</p>
        <button id="mark-sent" class="btn amber">I've Sent It: Mark as Sent</button>
      </div>`;
    area.scrollIntoView({ behavior: 'smooth' });

    area.querySelector('#share-report').addEventListener('click', async () => {
      const message = `BIOBUZZ scouting report from ${setup.scoutName} (Team ${setup.teamNumber}, event ${setup.eventCode}): ${countsText}.`;
      const outcome = await Utils.shareTextFile(report.filename, report.text, message);
      if (outcome === 'unsupported' || outcome === 'failed') {
        App.toast("This browser can't share files. Attach the file from your Downloads to an email instead.", 6000);
      }
    });
    area.querySelector('#save-report-again').addEventListener('click', () => {
      Utils.downloadTextFile(report.filename, report.text, 'text/plain');
    });
    area.querySelector('#mark-sent').addEventListener('click', async () => {
      const applied = await Transfer.markReportSent(report);
      App.toast(`Marked ${plural(applied.syncedCount, 'match', 'matches')} and ${plural(applied.pitSyncedCount, 'pit report')} as Sent.`);
      await renderScout(scoutContainer);
    });
  }

  function renderBatchArea() {
    const area = scoutContainer.querySelector('#batch-area');
    if (!batchParts.length) {
      area.innerHTML = '';
      return;
    }
    const part = batchParts[batchIndex];
    area.innerHTML = `
      <div class="card">
        <h3>Part ${part.index} of ${part.count} — ${Utils.escapeHtml(part.summary)}</h3>
        <div class="qr-box"><div id="qr-render"></div></div>
        <div class="btn-row" style="margin-top:10px;">
          <button id="batch-prev" class="btn secondary small" ${batchIndex === 0 ? 'disabled' : ''}>&larr; Prev</button>
          <button id="batch-next" class="btn secondary small" ${batchIndex === batchParts.length - 1 ? 'disabled' : ''}>Next &rarr;</button>
        </div>
        <div class="field" style="margin-top:10px;">
          <label>Transfer Text</label>
          <textarea id="transfer-text" readonly onclick="this.select()">${Utils.escapeHtml(part.text)}</textarea>
        </div>
        <div class="btn-row">
          <button id="copy-text" class="btn secondary small">Copy Transfer Text</button>
          <button id="save-file" class="btn secondary small">Save Transfer File</button>
        </div>
      </div>`;
    QR.renderTo(area.querySelector('#qr-render'), part.text, 6);
    area.querySelector('#batch-prev').addEventListener('click', () => {
      batchIndex = Math.max(0, batchIndex - 1);
      renderBatchArea();
    });
    area.querySelector('#batch-next').addEventListener('click', () => {
      batchIndex = Math.min(batchParts.length - 1, batchIndex + 1);
      renderBatchArea();
    });
    area.querySelector('#copy-text').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(part.text);
        App.toast('Transfer text copied.');
      } catch (e) {
        area.querySelector('#transfer-text').select();
        App.toast('Select the text box and copy manually.');
      }
    });
    area.querySelector('#save-file').addEventListener('click', () => {
      Utils.downloadTextFile(`biobuzz-part-${part.index}-of-${part.count}.json`, part.text);
    });
  }

  async function startReceiptScanner(setup) {
    const video = scoutContainer.querySelector('#receipt-video');
    const canvas = scoutContainer.querySelector('#receipt-canvas');
    video.classList.remove('hidden');
    if (activeScanner) activeScanner.stop();
    activeScanner = await QR.startScanner(video, canvas, null, async (text) => {
      const now = Date.now();
      if (text === lastScanText && now - lastScanAt < 4000) return;
      lastScanText = text;
      lastScanAt = now;
      await handleReceiptText(text, setup);
    }, (err) => {
      App.toast('Could not open the camera. Use Paste Receipt Text instead.');
      video.classList.add('hidden');
    });
  }

  async function handleReceiptText(text, setup) {
    const parsed = Transfer.parseReceipt(text);
    const resultEl = scoutContainer.querySelector('#receipt-result');
    if (parsed.error) {
      resultEl.textContent = parsed.message;
      return;
    }
    const applied = await Transfer.applyReceipt(parsed.obj);
    resultEl.textContent = `Marked ${applied.syncedCount} match(es) and ${applied.pitSyncedCount} pit report(s) Synced.`;
    if (activeScanner) {
      activeScanner.stop();
      activeScanner = null;
    }
    await renderScout(scoutContainer);
  }

  // ---------- Master side ----------

  async function renderMaster(container) {
    masterContainer = container;
    const setup = App.requireSetup();
    if (!setup) return;
    const recentBatches = await listRecentBatches();
    const dupReviewRows = await loadDupReviews();
    const banner = await App.sampleBannerHtml();
    container.innerHTML = banner + `
      <div class="card">
        <h2>Import From Scouts</h2>
        <div class="field">
          <label for="open-file">Open Report Files</label>
          <input id="open-file" type="file" multiple accept="application/json,.json,.txt,text/plain" />
          <div class="hint">Save each scout's emailed report, then pick them all here at once. Importing the same report twice is safe.</div>
        </div>
        <div id="import-result" class="muted"></div>
        <div class="field" style="margin-top:14px;">
          <label>Camera (for QR codes)</label>
          <select id="camera-select"><option value="">Choose a camera…</option></select>
        </div>
        <button id="start-scan" class="btn secondary">Scan Scout QR</button>
        <video id="scan-video" class="hidden" autoplay playsinline muted></video>
        <canvas id="scan-canvas" class="hidden"></canvas>
        <div id="scan-status" class="scan-status hidden" role="status" aria-live="polite"></div>
        <div class="field" style="margin-top:10px;">
          <label for="paste-text">Paste Transfer Text</label>
          <textarea id="paste-text" placeholder="paste transfer text here"></textarea>
          <button id="paste-import" class="btn secondary small" style="margin-top:6px;">Import Pasted Text</button>
        </div>
      </div>

      <div class="card">
        <h2>Duplicate Observations Needing Review</h2>
        <div id="dup-review-area">${dupReviewRows.length ? '' : '<p class="muted">None right now.</p>'}</div>
      </div>

      <div class="card">
        <h2>Imported Reports &amp; QR Batches</h2>
        <div id="batches-list">${recentBatches.length ? '' : '<p class="muted">Nothing imported yet.</p>'}</div>
      </div>
      <div id="receipt-area"></div>`;

    App.wireSampleBanner(container, () => renderMaster(container));
    renderDupReviews(dupReviewRows);
    renderBatchesList(recentBatches);

    QR.listCameras()
      .then((cams) => {
        const sel = container.querySelector('#camera-select');
        cams.forEach((c, i) => {
          const opt = document.createElement('option');
          opt.value = c.deviceId;
          opt.textContent = c.label || `Camera ${i + 1}`;
          sel.appendChild(opt);
        });
        const def = QR.pickDefaultDeviceId(cams);
        if (def) sel.value = def;
      })
      .catch(() => {});

    container.querySelector('#start-scan').addEventListener('click', () => startMasterScanner(setup));
    container.querySelector('#open-file').addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      const resultEl = masterContainer.querySelector('#import-result');
      resultEl.innerHTML = `Importing ${plural(files.length, 'file')}…`;
      const lines = [];
      for (const file of files) {
        let result;
        try {
          result = await Transfer.importPart(await Utils.readFileAsText(file), setup);
        } catch (err) {
          result = { error: 'read', message: "This file couldn't be read." };
        }
        lines.push(importResultHtml(result, file.name));
      }
      resultEl.innerHTML = lines.join('');
      await refreshAfterImport();
      e.target.value = '';
    });
    container.querySelector('#paste-import').addEventListener('click', async () => {
      const text = container.querySelector('#paste-text').value;
      await handleImportText(text, setup);
    });
  }

  async function startMasterScanner(setup) {
    const video = masterContainer.querySelector('#scan-video');
    const canvas = masterContainer.querySelector('#scan-canvas');
    const deviceId = masterContainer.querySelector('#camera-select').value || null;
    video.classList.remove('hidden');
    setScanStatus('looking', 'Looking for a QR code…');
    if (activeScanner) activeScanner.stop();
    activeScanner = await QR.startScanner(video, canvas, deviceId, async (text) => {
      const now = Date.now();
      if (text === lastScanText && now - lastScanAt < 3000) return;
      lastScanText = text;
      lastScanAt = now;
      const result = await handleImportText(text, setup);
      showScanResult(result);
    }, () => {
      App.toast('Could not open the camera. Use Open Transfer File or Paste Transfer Text instead.');
      video.classList.add('hidden');
      setScanStatus(null);
    });
  }

  // The camera view fills most of the screen, so scan results are shown in a
  // big box right under it instead of only in the small line further up.
  function setScanStatus(kind, html) {
    const el = masterContainer.querySelector('#scan-status');
    if (!el) return;
    if (!kind) {
      el.className = 'scan-status hidden';
      el.innerHTML = '';
      return;
    }
    el.className = `scan-status ${kind}`;
    el.innerHTML = html;
  }

  function showScanResult(result) {
    if (result.error) {
      setScanStatus('error', `&#10007; ${Utils.escapeHtml(result.message)}<div class="scan-status-sub">Fix that, then show the code again.</div>`);
      return;
    }
    const remaining = result.type === 'r' || result.partIndex === result.partCount ? '' : '<div class="scan-status-sub">Show the next code.</div>';
    const what = result.type === 'r' ? `Report from ${Utils.escapeHtml(result.scoutName)}` : `Part ${result.partIndex} of ${result.partCount}`;
    setScanStatus('ok', `&#10003; ${what}: ${result.added} added${result.alreadyHere ? ` · ${result.alreadyHere} already here` : ''}${result.needsReview ? ` · ${result.needsReview} needs review` : ''}${remaining}`);
  }

  function importResultHtml(result, label) {
    const prefix = label ? `<strong>${Utils.escapeHtml(label)}</strong><br/>` : '';
    if (result.error) {
      return `<div style="color:#c62828;margin-bottom:8px;">${prefix}${Utils.escapeHtml(result.message)}</div>`;
    }
    const what =
      result.type === 'r'
        ? `Report from ${Utils.escapeHtml(result.scoutName)} (${plural(result.matchCount, 'match', 'matches')}, ${plural(result.pitCount, 'pit report')})`
        : `Part ${result.partIndex} of ${result.partCount}`;
    return `<div style="color:#2e7d32;margin-bottom:8px;">${prefix}${what}: ${result.added} added · ${result.updated} updated · ${result.alreadyHere} already here · ${result.needsReview} needs review.</div>`;
  }

  async function handleImportText(text, setup) {
    const resultEl = masterContainer.querySelector('#import-result');
    const result = await Transfer.importPart(text, setup);
    resultEl.innerHTML = importResultHtml(result);
    if (!result.error) await refreshAfterImport();
    return result;
  }

  async function refreshAfterImport() {
    const dupReviewRows = await loadDupReviews();
    renderDupReviews(dupReviewRows);
    const batches = await listRecentBatches();
    renderBatchesList(batches);
  }

  async function loadDupReviews() {
    const rows = await Db.getAll('dupReviews');
    const out = [];
    for (const row of rows) {
      const ids = Array.from(new Set([row.approvedRecordId, ...(row.candidateIds || [])]));
      const records = [];
      for (const id of ids) {
        const rec = await Db.get('matches', id);
        if (rec) records.push(rec);
      }
      out.push({ row, records });
    }
    return out;
  }

  function matchSummaryLine(rec) {
    return `Match ${Utils.escapeHtml(rec.match)} · Robot ${Utils.escapeHtml(rec.scoutedRobot)} · by ${Utils.escapeHtml(rec.scoutName)} — POLLEN ${rec.pollenMade}, NECTAR ${rec.nectarMade}, TeleOp Tips ${rec.teleopHiveTips}, Auto Tips ${rec.autoHiveTips}`;
  }

  function renderDupReviews(dupReviewRows) {
    const area = masterContainer.querySelector('#dup-review-area');
    if (!area) return;
    if (!dupReviewRows.length) {
      area.innerHTML = '<p class="muted">None right now.</p>';
      return;
    }
    area.innerHTML = dupReviewRows
      .map(({ row, records }) => {
        return `<div class="card" style="background:#fffde7;">
          <p><strong>${Utils.escapeHtml(row.dupKey)}</strong> — ${row.status === 'resolved' ? 'Resolved' : 'Needs a pick (auto-picked earliest for now)'}</p>
          ${records
            .map(
              (rec) => `<div class="team-row">
                <span>${matchSummaryLine(rec)} ${rec.recordId === row.approvedRecordId ? '<span class=\"badge green\">Approved</span>' : ''}</span>
                <button class="btn secondary small" data-approve="${row.dupKey}" data-record="${rec.recordId}">${rec.recordId === row.approvedRecordId ? 'Keep' : 'Use This One'}</button>
              </div>`
            )
            .join('')}
        </div>`;
      })
      .join('');
    area.querySelectorAll('[data-approve]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const dupKey = btn.dataset.approve;
        const recordId = btn.dataset.record;
        const row = (await Db.get('dupReviews', dupKey)) || { dupKey };
        row.status = 'resolved';
        row.approvedRecordId = recordId;
        row.updatedAt = Utils.nowIso();
        await Db.put('dupReviews', row);
        const rows = await loadDupReviews();
        renderDupReviews(rows);
        App.toast('Duplicate review updated.');
      });
    });
  }

  async function listRecentBatches() {
    const parts = await Db.getAll('partLog');
    const byBatch = {};
    parts.forEach((p) => {
      if (!byBatch[p.batchId]) byBatch[p.batchId] = { batchId: p.batchId, scoutName: p.scoutName, parts: [], latest: p.savedAt };
      byBatch[p.batchId].parts.push(p);
      if (p.savedAt > byBatch[p.batchId].latest) byBatch[p.batchId].latest = p.savedAt;
    });
    return Object.values(byBatch).sort((a, b) => (b.latest || '').localeCompare(a.latest || ''));
  }

  function renderBatchesList(batches) {
    const el = masterContainer.querySelector('#batches-list');
    if (!el) return;
    if (!batches.length) {
      el.innerHTML = '<p class="muted">Nothing imported yet.</p>';
      return;
    }
    el.innerHTML = batches
      .map((b) => {
        const matchCount = new Set(b.parts.flatMap((p) => p.matchIds.map((m) => m.recordId))).size;
        const pitCount = new Set(b.parts.flatMap((p) => p.pitIds.map((m) => m.recordId))).size;
        // Report files are confirmed by the scout, so they need no receipt.
        if (b.parts.some((p) => p.kind === 'report')) {
          return `<div class="team-row">
            <span>${Utils.escapeHtml(b.scoutName)} — report file, ${matchCount} match(es), ${pitCount} pit report(s)</span>
            <span class="badge green">Imported</span>
          </div>`;
        }
        return `<div class="team-row">
          <span>${Utils.escapeHtml(b.scoutName)} — ${b.parts.length} QR part(s), ${matchCount} match(es), ${pitCount} pit report(s)</span>
          <button class="btn amber small" data-receipt="${b.batchId}">Finish &amp; Show Receipt</button>
        </div>`;
      })
      .join('');
    el.querySelectorAll('[data-receipt]').forEach((btn) => {
      btn.addEventListener('click', () => showReceipt(btn.dataset.receipt));
    });
  }

  async function showReceipt(batchId) {
    const receipt = await Transfer.buildReceipt(batchId);
    const area = masterContainer.querySelector('#receipt-area');
    if (!receipt) {
      area.innerHTML = '<p class="muted">Nothing to show for that batch.</p>';
      return;
    }
    area.innerHTML = `
      <div class="card">
        <h3>Receipt — ${receipt.matchCount} match(es), ${receipt.pitCount} pit report(s), ${receipt.partsReceived} of ${receipt.partsTotal} part(s)</h3>
        <div class="qr-box"><div id="receipt-qr"></div></div>
        <div class="field" style="margin-top:10px;"><label>Receipt Text</label><textarea readonly onclick="this.select()">${Utils.escapeHtml(receipt.text)}</textarea></div>
      </div>`;
    QR.renderTo(area.querySelector('#receipt-qr'), receipt.text, 6);
    area.scrollIntoView({ behavior: 'smooth' });
  }

  // ---------- Backup ----------

  async function renderBackup(container) {
    const setup = App.requireSetup();
    if (!setup) return;
    container.innerHTML = `
      <div class="card">
        <h2>Export Event Backup</h2>
        <p class="muted">Save everything on this Master — match records, pit reports, duplicate decisions, and strategy settings — to one file you can restore on another device.</p>
        <button id="export-backup" class="btn">Export Event Backup</button>
      </div>
      <div class="card">
        <h2>Restore Event Backup</h2>
        <p class="muted">Use this when switching this event to a new Master device. This replaces this device's current records with the backup's.</p>
        <input id="restore-file" type="file" accept="application/json,.json" />
        <div id="restore-result" class="muted" style="margin-top:8px;"></div>
      </div>`;
    container.querySelector('#export-backup').addEventListener('click', async () => {
      const json = await Transfer.exportBackup(setup);
      Utils.downloadTextFile(Transfer.backupFilename(setup), json);
    });
    container.querySelector('#restore-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const resultEl = container.querySelector('#restore-result');
      if (!confirm('This replaces this device\'s current match and pit records with the backup. Continue?')) {
        e.target.value = '';
        return;
      }
      try {
        const text = await Utils.readFileAsText(file);
        const res = await Transfer.restoreBackup(text);
        resultEl.textContent = `Restored ${res.matchCount} match(es) and ${res.pitCount} pit report(s) for Team ${res.teamNumber}, event ${res.eventCode}. Check the Pick List before this device takes over.`;
      } catch (err) {
        resultEl.textContent = 'That file could not be read as a BIOBUZZ backup.';
      }
      e.target.value = '';
    });
  }

  return { renderScout, renderMaster, renderBackup };
})();
