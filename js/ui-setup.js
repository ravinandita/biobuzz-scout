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
          <p class="muted">Team ${Utils.escapeHtml(setup.teamNumber)} · Event ${Utils.escapeHtml(setup.eventCode)} · Role: ${setup.role}</p>
          <div class="btn-row">
            <button id="cm-save" class="btn">Save</button>
            <button id="cm-cancel" class="btn secondary">Cancel</button>
          </div>
          <h3>Danger zone</h3>
          <button id="cm-clear-sample" class="btn amber small">Clear Sample Data</button>
          <button id="cm-reset" class="btn danger small" style="margin-top:8px;">Start Over on This Device</button>
        </div>
      </div>`;
    document.getElementById('cm-cancel').addEventListener('click', () => {
      root.innerHTML = '';
    });
    document.getElementById('cm-save').addEventListener('click', () => {
      const division = document.getElementById('cm-division').value.trim() || 'none';
      State.updateSetup({ scoutName: document.getElementById('cm-name').value.trim() || setup.scoutName, division });
      root.innerHTML = '';
      onDone('saved');
    });
    document.getElementById('cm-clear-sample').addEventListener('click', async () => {
      await Seed.clear();
      root.innerHTML = '';
      onDone('saved');
    });
    document.getElementById('cm-reset').addEventListener('click', () => {
      if (!confirm('This clears this device\'s setup (not your saved match/pit records). Continue?')) return;
      State.resetDevice();
      root.innerHTML = '';
      onDone('reset');
    });
  }

  return { render, renderChangeModal };
})();
