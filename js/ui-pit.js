// Pit Scouting: interview questions in the order teams expect them, plus a
// "Seen in pit" flag for anything the scout verified rather than just heard.
window.UiPit = (function () {
  let draft = null;
  let container = null;
  let saving = false;

  function quickChips(field, options) {
    return `<div class="toggle-group neutral" data-quick="${field}">${options
      .map((o) => `<button type="button" class="${draft[field] === o ? 'selected' : ''}" data-val="${Utils.escapeHtml(o)}">${o}</button>`)
      .join('')}</div>`;
  }

  // Multi-select answers are saved as one comma-joined string ("Keep launching,
  // PARK") so older reports, transfers and the dashboard keep working unchanged.
  const MULTI_SEPARATOR = ', ';

  function multiValues(field) {
    return (draft[field] || '').split(MULTI_SEPARATOR).filter(Boolean);
  }

  function multiChips(field, options) {
    const chosen = multiValues(field);
    return `<div class="toggle-group neutral" data-multi="${field}">${options
      .map((o) => `<button type="button" class="${chosen.includes(o) ? 'selected' : ''}" data-val="${Utils.escapeHtml(o)}">${o}</button>`)
      .join('')}</div>`;
  }

  function boolChip(field, label) {
    return `<span class="chip ${draft[field] ? 'selected' : ''}" data-chip="${field}">${label}</span>`;
  }

  async function pendingCount(setup) {
    const all = await Db.getAll('pit');
    return all.filter((r) => r.scoutId === setup.scoutId && Transfer.isPending(r)).length;
  }

  async function recentPit(setup) {
    const rows = await Db.getAll('pit');
    return rows
      .filter((r) => r.scoutId === setup.scoutId)
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .slice(0, 8);
  }

  function template(setup, pending) {
    const d = draft;
    return `
    <div class="card">
      <div class="badge amber" style="margin-bottom:10px;">${pending} Pending Pit Report${pending === 1 ? '' : 's'}</div>
      <div class="field">
        <label for="pf-team">Team Number Being Interviewed</label>
        <input id="pf-team" type="text" inputmode="numeric" value="${Utils.escapeHtml(d.teamNumber)}" placeholder="e.g. 5678" />
      </div>
    </div>

    <div class="card">
      <h2>What can you launch, and from where?</h2>
      <div class="chip-row">${boolChip('launchesPollen', 'POLLEN')}${boolChip('launchesNectar', 'NECTAR')}</div>
      <div class="field"><label for="pf-pos">Usual launch position(s)</label><input id="pf-pos" type="text" value="${Utils.escapeHtml(d.launchPositions)}" /></div>
      <div class="field">
        <label for="pf-drive">Drivetrain (how it moves/turns)</label>
        <input id="pf-drive" type="text" value="${Utils.escapeHtml(d.drivetrain)}" placeholder="e.g. tank, mecanum, swerve" />
        <div class="hint">The wheel/motor setup that moves and turns the robot — ask "tank, mecanum, or swerve?" if they don't volunteer it.</div>
      </div>
      <div class="field mb-0"><label for="pf-intake">Intake</label><input id="pf-intake" type="text" value="${Utils.escapeHtml(d.intake)}" /></div>
    </div>

    <div class="card">
      <h2>What's your usual Auto?</h2>
      <div class="field"><label>Preferred start spot</label>${quickChips('autoStartSpot', ['Up Tip', 'Down Tip', 'Side'])}</div>
      <div class="field"><label for="pf-autopath">Path</label><input id="pf-autopath" type="text" value="${Utils.escapeHtml(d.autoPath)}" /></div>
      <div class="field"><label>Typical LEAVE</label>${quickChips('autoLeaveTypical', ['Usually', 'Sometimes', 'Rarely', 'Never'])}</div>
      <div class="field"><label>Typical Auto PARK</label>${quickChips('autoParkTypical', ['Usually', 'Sometimes', 'Rarely', 'Never'])}</div>
      <div class="field"><label for="pf-aht">Usual Auto HIVE tips</label><input id="pf-aht" type="text" value="${Utils.escapeHtml(d.autoHiveTipsTypical)}" placeholder="e.g. 1-2" /></div>
      <div class="field mb-0"><label for="pf-partner">Where should a partner start to avoid crossing your path?</label><textarea id="pf-partner">${Utils.escapeHtml(d.partnerStartAdvice)}</textarea></div>
    </div>

    <div class="card">
      <h2>How many TeleOp HIVE tips do you usually help cause?</h2>
      <div class="field mb-0"><input id="pf-tht" type="text" value="${Utils.escapeHtml(d.teleopHiveTipsTypical)}" placeholder="a typical number or range" /></div>
    </div>

    <div class="card">
      <h2>What do you do in the final 60 seconds?</h2>
      <div class="field"><div class="hint" style="margin-bottom:6px;">Pick all that apply</div>${multiChips('endgamePlan', ['Keep launching', 'Place NECTAR in FLOWERS', 'PARK', 'Other role'])}</div>
      <div class="field mb-0 chip-row">${boolChip('placementMechanismSeen', 'Saw the placement mechanism (Seen in pit)')}</div>
    </div>

    <div class="card">
      <h2>What are your strongest roles?</h2>
      <div class="field mb-0"><div class="hint" style="margin-bottom:6px;">Pick all that apply</div>${multiChips('strongestRole', ['Launcher', 'FLOWER specialist', 'Flexible partner', 'Other'])}</div>
    </div>

    <div class="card">
      <h2>Any known problems or recent repairs?</h2>
      <div class="field mb-0"><textarea id="pf-problems">${Utils.escapeHtml(d.knownProblems)}</textarea></div>
    </div>

    <div class="card">
      <h2>What do you want in an alliance partner?</h2>
      <div class="field mb-0"><textarea id="pf-want">${Utils.escapeHtml(d.allianceWantPrefs)}</textarea></div>
    </div>

    <div class="card">
      <h3>Notes</h3>
      <div class="field mb-0"><textarea id="pf-notes">${Utils.escapeHtml(d.notes)}</textarea></div>
      <p class="muted">All answers above are Team Reported unless marked Seen in pit.</p>
    </div>

    <div id="pf-error" class="muted" style="color:#c62828;"></div>
    <div id="pf-recent"></div>
    <div style="height:70px;"></div>
    <div class="save-bar"><button id="pf-save" class="btn">Save Pit Report</button></div>`;
  }

  function wireQuick() {
    container.querySelectorAll('[data-multi]').forEach((group) => {
      const field = group.dataset.multi;
      const options = Array.from(group.querySelectorAll('button')).map((b) => b.dataset.val);
      group.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          const chosen = new Set(multiValues(field));
          if (chosen.has(btn.dataset.val)) chosen.delete(btn.dataset.val);
          else chosen.add(btn.dataset.val);
          // Keep the on-screen order so the saved text reads the same every time.
          draft[field] = options.filter((o) => chosen.has(o)).join(MULTI_SEPARATOR);
          group.querySelectorAll('button').forEach((b) => b.classList.toggle('selected', chosen.has(b.dataset.val)));
          State.saveDraft(draft, 'pit');
        });
      });
    });

    container.querySelectorAll('[data-quick]').forEach((group) => {
      const field = group.dataset.quick;
      group.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.val;
          draft[field] = draft[field] === val ? '' : val;
          group.querySelectorAll('button').forEach((b) => b.classList.toggle('selected', b.dataset.val === draft[field]));
          State.saveDraft(draft, 'pit');
        });
      });
    });
  }

  function wireBoolChips() {
    container.querySelectorAll('[data-chip]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const field = chip.dataset.chip;
        draft[field] = !draft[field];
        chip.classList.toggle('selected', draft[field]);
        State.saveDraft(draft, 'pit');
      });
    });
  }

  function wireText() {
    const map = {
      'pf-team': 'teamNumber', 'pf-pos': 'launchPositions', 'pf-drive': 'drivetrain', 'pf-intake': 'intake',
      'pf-autopath': 'autoPath', 'pf-aht': 'autoHiveTipsTypical', 'pf-partner': 'partnerStartAdvice',
      'pf-tht': 'teleopHiveTipsTypical', 'pf-problems': 'knownProblems', 'pf-want': 'allianceWantPrefs', 'pf-notes': 'notes',
    };
    Object.entries(map).forEach(([id, field]) => {
      const el = container.querySelector('#' + id);
      if (!el) return;
      el.addEventListener('input', () => {
        draft[field] = el.value;
        State.saveDraft(draft, 'pit');
      });
    });
  }

  async function renderRecent(setup) {
    const rows = await recentPit(setup);
    const el = container.querySelector('#pf-recent');
    if (!rows.length) {
      el.innerHTML = '';
      return;
    }
    el.innerHTML = `<div class="card"><h3>Recent Pit Reports (tap to fix)</h3>${rows
      .map((r) => {
        const pending = Transfer.isPending(r);
        return `<div class="team-row" data-edit="${r.recordId}"><span>Team ${Utils.escapeHtml(r.teamNumber)}</span><span class="badge ${pending ? 'amber' : 'green'}">${pending ? 'Pending' : 'Synced'}</span></div>`;
      })
      .join('')}</div>`;
    el.querySelectorAll('[data-edit]').forEach((row) => {
      row.addEventListener('click', async () => {
        draft = await Db.get('pit', row.dataset.edit);
        State.saveDraft(draft, 'pit');
        await renderForm();
      });
    });
  }

  async function renderForm() {
    const setup = State.getSetup();
    const pending = await pendingCount(setup);
    const banner = await App.sampleBannerHtml();
    container.innerHTML = banner + template(setup, pending);
    App.wireSampleBanner(container, renderForm);
    wireQuick();
    wireBoolChips();
    wireText();
    await renderRecent(setup);
    container.querySelector('#pf-save').addEventListener('click', onSave);
  }

  async function onSave() {
    if (saving) return;
    const errEl = container.querySelector('#pf-error');
    if (!draft.teamNumber || !/^\d+$/.test(String(draft.teamNumber))) {
      errEl.textContent = 'Enter the team number being interviewed.';
      return;
    }
    errEl.textContent = '';
    saving = true;
    const btn = container.querySelector('#pf-save');
    btn.disabled = true;
    try {
      const setup = State.getSetup();
      if (!draft.recordId) {
        draft.recordId = `pit:${setup.eventCode}:${draft.teamNumber}:${setup.scoutId}`;
      } else {
        draft.version = (draft.version || 1) + 1;
      }
      draft.updatedAt = Utils.nowIso();
      await Db.put('pit', draft);
      App.toast(`Pit report for Team ${draft.teamNumber} saved`);
      draft = Model.newPitDraft(setup);
      State.saveDraft(draft, 'pit');
      await renderForm();
    } catch (e) {
      errEl.textContent = 'Could not save — nothing was lost. Tap Save Pit Report to try again.';
      btn.disabled = false;
    } finally {
      saving = false;
    }
  }

  async function render(el) {
    container = el;
    const setup = App.requireSetup();
    if (!setup) return;
    const existingDraft = State.getDraft('pit');
    draft = existingDraft && existingDraft.eventCode === setup.eventCode ? existingDraft : Model.newPitDraft(setup);
    if (!draft.scoutId) draft.scoutId = setup.scoutId;
    await renderForm();
  }

  return { render };
})();
