// First-time device setup, and the "change at shift change" settings modal.
window.UiSetup = (function () {
  function validate(form) {
    const errors = [];
    if (!/^[0-9]{1,6}$/.test(form.teamNumber)) errors.push('Team Number should be digits only.');
    if (!/^[0-9]{4}$/.test(form.teamPin)) errors.push('Team PIN must be exactly 4 digits (0-9 is fine, including a leading zero).');
    if (!form.scoutName.trim()) errors.push('Enter a scout name or initials.');
    if (!form.eventCode.trim()) errors.push('Enter an Event Code.');
    if (!form.role) errors.push('Choose Scout or Master.');
    return errors;
  }

  function render(container, onDone) {
    container.innerHTML = `
      <div class="card">
        <h2>Welcome to BIOBUZZ Scout</h2>
        <p class="muted">Every teammate's device uses the same Team Number, Team PIN, and Event Code. The first device for your team picks the PIN — share it with teammates so their devices match.</p>
        <div class="field">
          <label for="su-team">Our FTC Team Number</label>
          <input id="su-team" type="text" inputmode="numeric" pattern="[0-9]*" placeholder="e.g. 10035" />
        </div>
        <div class="field">
          <label for="su-pin">Team PIN (4 digits, chosen by your team)</label>
          <input id="su-pin" type="text" inputmode="numeric" pattern="[0-9]*" placeholder="e.g. 0427" maxlength="4" />
          <div class="hint">Zeros at the start are fine. This never leaves the device in plain text — it just helps devices confirm they belong to the same team.</div>
        </div>
        <div class="field">
          <label for="su-name">Scout Name or Initials</label>
          <input id="su-name" type="text" placeholder="e.g. Amit B." />
        </div>
        <div class="field">
          <label for="su-event">Event Code</label>
          <input id="su-event" type="text" placeholder="e.g. MISTA (Michigan States at Northwood)" />
        </div>
        <div class="field">
          <label>This device is the…</label>
          <div class="toggle-group">
            <button type="button" data-role="scout" class="role-btn">Scout</button>
            <button type="button" data-role="master" class="role-btn">Master</button>
          </div>
          <div class="hint">Scout: watches matches in the stands. Master: one device per team that collects everyone's records and runs strategy.</div>
        </div>
        <div id="su-errors" class="muted" style="color:#c62828;"></div>
        <button id="su-save" class="btn">Save & Start</button>
      </div>`;

    let role = '';
    container.querySelectorAll('.role-btn').forEach((b) => {
      b.addEventListener('click', () => {
        role = b.dataset.role;
        container.querySelectorAll('.role-btn').forEach((x) => x.classList.toggle('selected', x === b));
        container.querySelectorAll('.role-btn').forEach((x) => x.classList.toggle('yes', x === b));
      });
    });

    container.querySelector('#su-save').addEventListener('click', () => {
      const form = {
        teamNumber: container.querySelector('#su-team').value.trim(),
        teamPin: container.querySelector('#su-pin').value.trim(),
        scoutName: container.querySelector('#su-name').value.trim(),
        eventCode: container.querySelector('#su-event').value.trim(),
        role,
      };
      const errors = validate(form);
      const errEl = container.querySelector('#su-errors');
      if (errors.length) {
        errEl.innerHTML = errors.map((e) => `• ${Utils.escapeHtml(e)}`).join('<br/>');
        return;
      }
      errEl.textContent = '';
      State.saveSetup(Object.assign({ division: 'none', scoutId: Utils.uuid() }, form));
      onDone();
    });
  }

  function renderChangeModal(onDone) {
    const setup = State.getSetup();
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="modal-overlay" id="su-modal">
        <div class="modal-box">
          <h2>Device Setup</h2>
          <div class="field">
            <label>Scout Name or Initials (change at shift change)</label>
            <input id="cm-name" type="text" value="${Utils.escapeHtml(setup.scoutName)}" />
            <div class="hint">Earlier matches stay credited to whoever entered them.</div>
          </div>
          <div class="field">
            <label>Division (for events with more than one)</label>
            <input id="cm-division" type="text" value="${Utils.escapeHtml(setup.division === 'none' ? '' : setup.division)}" placeholder="leave blank if there's only one division" />
          </div>
          <div class="field">
            <label>Event Code</label>
            <input id="cm-event" type="text" value="${Utils.escapeHtml(setup.eventCode)}" />
            <div class="hint">Must match the Master exactly (capitals too). If records are saved under the old code, you'll be asked whether to move them.</div>
          </div>
          <p class="muted">Team ${Utils.escapeHtml(setup.teamNumber)} · Role: ${setup.role}</p>
          <div class="btn-row">
            <button id="cm-save" class="btn">Save</button>
            <button id="cm-cancel" class="btn secondary">Cancel</button>
          </div>
          <h3>Danger zone</h3>
          <button id="cm-clear-sample" class="btn amber small">Clear Sample Data</button>
          <button id="cm-clear-all" class="btn danger small" style="margin-top:8px;">Clear All Scouting Data</button>
          <button id="cm-reset" class="btn danger small" style="margin-top:8px;">Start Over on This Device</button>
        </div>
      </div>`;
    document.getElementById('cm-cancel').addEventListener('click', () => {
      root.innerHTML = '';
    });
    document.getElementById('cm-save').addEventListener('click', async () => {
      const division = document.getElementById('cm-division').value.trim() || 'none';
      const oldCode = setup.eventCode;
      const newCode = document.getElementById('cm-event').value.trim() || oldCode;
      const scoutName = document.getElementById('cm-name').value.trim() || setup.scoutName;
      const finish = () => {
        State.updateSetup({ scoutName, division, eventCode: newCode });
        root.innerHTML = '';
        onDone('saved');
      };
      if (newCode === oldCode) return finish();
      const count = await Transfer.countRecordsForEvent(oldCode);
      if (count === 0) {
        App.toast(`Event Code is now "${newCode}".`);
        return finish();
      }
      renderEventCodeChoice(oldCode, newCode, count, setup.role, finish);
    });
    document.getElementById('cm-clear-sample').addEventListener('click', async () => {
      await Seed.clear();
      root.innerHTML = '';
      onDone('saved');
    });
    document.getElementById('cm-clear-all').addEventListener('click', () => {
      renderClearAllConfirm(onDone);
    });
    document.getElementById('cm-reset').addEventListener('click', () => {
      if (!confirm('This clears this device\'s setup (not your saved match/pit records). Continue?')) return;
      State.resetDevice();
      root.innerHTML = '';
      onDone('reset');
    });
  }

  function showModal(innerHtml) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `<div class="modal-overlay"><div class="modal-box">${innerHtml}</div></div>`;
    return root;
  }

  // A code change is either a typo fix (records should follow) or a switch to
  // another event, like PRACTICE back to the real one (records should stay).
  function renderEventCodeChoice(oldCode, newCode, count, role, finish) {
    const oldSafe = Utils.escapeHtml(oldCode);
    const newSafe = Utils.escapeHtml(newCode);
    const sendNote = role === 'scout' ? ' They will show as not sent yet, so send them again.' : '';
    const root = showModal(`
      <h2>Change Event Code to "${newSafe}"?</h2>
      <p>This device has <strong>${count} record(s)</strong> saved under "${oldSafe}".</p>
      <div class="btn-stack">
        <button id="ec-move" class="btn">Fix a typo: move them to "${newSafe}"</button>
        <p class="muted" style="margin:0;">${count} record(s) change to "${newSafe}".${sendNote}</p>
        <button id="ec-keep" class="btn secondary">Different event: leave them under "${oldSafe}"</button>
        <p class="muted" style="margin:0;">For example, switching from PRACTICE back to the real event.</p>
        <button id="ec-cancel" class="btn secondary">Cancel</button>
      </div>`);
    root.querySelector('#ec-move').addEventListener('click', async () => {
      const { moved } = await Transfer.changeEventCode(oldCode, newCode);
      App.toast(`Event Code is now "${newCode}". ${moved} record(s) moved.`);
      finish();
    });
    root.querySelector('#ec-keep').addEventListener('click', () => {
      App.toast(`Event Code is now "${newCode}".`);
      finish();
    });
    root.querySelector('#ec-cancel').addEventListener('click', () => (root.innerHTML = ''));
  }

  async function renderClearAllConfirm(onDone) {
    const setup = State.getSetup();
    const summary = await Transfer.scoutingDataSummary();
    const total = summary.matchCount + summary.pitCount;
    if (total === 0) {
      const root = showModal(`
        <h2>Nothing to clear</h2>
        <p>There are no match entries or pit reports on this device.</p>
        <div class="btn-row"><button id="ca-close" class="btn secondary">Close</button></div>`);
      root.querySelector('#ca-close').addEventListener('click', () => (root.innerHTML = ''));
      return;
    }
    // Unsynced records only matter on a Scout: once deleted there, the Master
    // never gets them. On a Master, imported records aren't "pending" anywhere.
    const unsyncedWarning =
      setup.role === 'scout' && summary.unsyncedCount > 0
        ? `<p style="color:var(--danger);font-weight:700;">&#9888; ${summary.unsyncedCount} record(s) have NOT been synced to the Master yet. They will be lost.</p>`
        : '';
    const root = showModal(`
      <h2>Delete all scouting data on this device?</h2>
      <p>This will delete <strong>${summary.matchCount} match ${summary.matchCount === 1 ? 'entry' : 'entries'}</strong>
        and <strong>${summary.pitCount} pit report${summary.pitCount === 1 ? '' : 's'}</strong> from every event,
        plus duplicate decisions, the import log, and the pick list order. This can't be undone.</p>
      ${unsyncedWarning}
      <p class="muted">Kept: device setup (team, event, role, PIN) and strategy settings.</p>
      <div class="btn-stack">
        <button id="ca-export" class="btn">Export Backup, then Delete</button>
        <button id="ca-delete" class="btn danger">Delete Without Backup</button>
        <button id="ca-cancel" class="btn secondary">Cancel</button>
      </div>`);
    root.querySelector('#ca-cancel').addEventListener('click', () => (root.innerHTML = ''));
    root.querySelector('#ca-delete').addEventListener('click', () => finishClearAll(onDone));
    root.querySelector('#ca-export').addEventListener('click', () => exportThenAskToDelete(onDone));
  }

  async function exportThenAskToDelete(onDone) {
    const setup = State.getSetup();
    const filename = Transfer.backupFilename(setup);
    Utils.downloadTextFile(filename, await Transfer.exportBackup(setup));
    // A download can fail silently or be cancelled on a tablet, and the page
    // can't detect that, so the person confirms before anything is deleted.
    const root = showModal(`
      <h2>Did the backup file save?</h2>
      <p>Check your Downloads for <strong>${Utils.escapeHtml(filename)}</strong> before deleting.</p>
      <div class="btn-stack">
        <button id="ca-yes" class="btn danger">Yes, Delete Now</button>
        <button id="ca-retry" class="btn secondary">Export Again</button>
        <button id="ca-no" class="btn secondary">No, Don't Delete</button>
      </div>`);
    root.querySelector('#ca-yes').addEventListener('click', () => finishClearAll(onDone));
    root.querySelector('#ca-retry').addEventListener('click', () => exportThenAskToDelete(onDone));
    root.querySelector('#ca-no').addEventListener('click', () => (root.innerHTML = ''));
  }

  async function finishClearAll(onDone) {
    await Transfer.clearAllScoutingData();
    document.getElementById('modal-root').innerHTML = '';
    App.toast('All scouting data cleared.');
    onDone('saved');
  }

  return { render, renderChangeModal };
})();
