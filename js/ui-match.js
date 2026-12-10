// Match Scouting: one entry = one robot in one match. Large tap targets,
// counters stay visible through TeleOp, Save & Start Next Match resets fast.
window.UiMatch = (function () {
  let draft = null;
  let saving = false;
  let container = null;

  const YN = [['yes', 'Yes', 'yes'], ['no', 'No', 'no'], ['?', "Can't tell", 'unk']];

  // For questions where "Yes" is bad (e.g. Major Downtime), the colours flip:
  // Yes shows red and No shows green. The saved value is still yes/no.
  function toggleColorClass(value, yesIsBad) {
    if (value === 'yes') return yesIsBad ? 'no' : 'yes';
    if (value === 'no') return yesIsBad ? 'yes' : 'no';
    return 'unk';
  }

  function toggleGroupHtml(field, value, yesIsBad) {
    return `<div class="toggle-group" data-field="${field}"${yesIsBad ? ' data-yes-is-bad="1"' : ''}>${YN.map(
      ([v, label]) =>
        `<button type="button" data-value="${v}" class="${value === v ? 'selected ' + toggleColorClass(v, yesIsBad) : ''}">${label}</button>`
    ).join('')}</div>`;
  }

  function counterHtml(field, label, value, unclearField) {
    const isUnk = value === '?';
    return `
      <div class="counter" data-counter="${field}">
        <div class="counter-label">${label}</div>
        <div class="counter-value">${isUnk ? '?' : value}</div>
        <div class="counter-btns">
          <button type="button" class="minus" data-action="minus" data-field="${field}" aria-label="minus">&minus;</button>
          <button type="button" class="plus" data-action="plus" data-field="${field}" aria-label="plus">+</button>
          <button type="button" class="unk-btn" data-action="unk" data-field="${field}" aria-label="can't tell">?</button>
        </div>
      </div>
      ${unclearField ? `<label class="chip-row" style="margin-top:6px;"><span class="chip ${draft[unclearField] ? 'selected' : ''}" data-chip="${unclearField}">Shared / unclear who tipped it</span></label>` : ''}`;
  }

  function chipRow(items) {
    return `<div class="chip-row">${items
      .map(([field, label]) => `<span class="chip ${draft[field] ? 'selected' : ''}" data-chip="${field}">${label}</span>`)
      .join('')}</div>`;
  }

  function quickChipRow(field, options) {
    return `<div class="toggle-group neutral" data-quick="${field}">${options
      .map((o) => `<button type="button" class="${draft[field] === o ? 'selected' : ''}" data-val="${Utils.escapeHtml(o)}">${o}</button>`)
      .join('')}</div>`;
  }

  async function pendingCount(setup) {
    const rows = await Db.getAllByIndex('matches', 'scoutId', setup.scoutId);
    return rows.filter(Transfer.isPending).length;
  }

  async function recentMatches(setup) {
    const rows = await Db.getAllByIndex('matches', 'scoutId', setup.scoutId);
    return rows.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).slice(0, 8);
  }

  function fullTemplate(setup, pending) {
    const d = draft;
    return `
    <div class="card">
      <div class="btn-row" style="margin-bottom:10px;">
        <span class="badge gray">Our Team ${Utils.escapeHtml(setup.teamNumber)}</span>
        <span class="badge amber">${pending} Unsynced Match${pending === 1 ? '' : 'es'} Ready</span>
      </div>
      <h3>Pre-Match</h3>
      <div class="field">
        <label for="mf-match">Match Number</label>
        <input id="mf-match" type="text" inputmode="numeric" value="${Utils.escapeHtml(d.match)}" placeholder="e.g. 12" />
      </div>
      <div class="field">
        <label for="mf-robot">Robot I'm Scouting (team number)</label>
        <input id="mf-robot" type="text" inputmode="numeric" value="${Utils.escapeHtml(d.scoutedRobot)}" placeholder="e.g. 5678" />
      </div>
      <div class="field">
        <label>Alliance</label>
        <div class="toggle-group alliance">
          <button type="button" data-alliance="red" class="${d.allianceColor === 'red' ? 'selected' : ''}">RED</button>
          <button type="button" data-alliance="blue" class="${d.allianceColor === 'blue' ? 'selected' : ''}">BLUE</button>
        </div>
      </div>
      <div class="field">
        <label for="mf-startspot">Start Spot (optional)</label>
        ${quickChipRow('startSpot', ['Up Tip', 'Down Tip', 'Side'])}
        <input id="mf-startspot" type="text" value="${Utils.escapeHtml(d.startSpot)}" placeholder="or type a short note" style="margin-top:6px;" />
      </div>
      <div class="field mb-0">
        <label for="mf-autopath">Auto Path (optional)</label>
        <input id="mf-autopath" type="text" value="${Utils.escapeHtml(d.autoPath)}" placeholder="short note — does it cross our path?" />
      </div>
    </div>

    <div class="card">
      <h2>Autonomous</h2>
      <div class="field">
        <label>LEAVE — off the perimeter wall when Auto ends?</label>
        ${toggleGroupHtml('leave', d.leave)}
      </div>
      <div class="field">
        <label>Auto PARK — at least partly in the LOADING ZONE when Auto ends?</label>
        ${toggleGroupHtml('autoPark', d.autoPark)}
      </div>
      <div class="field mb-0">
        ${counterHtml('autoHiveTips', 'Auto HIVE Tips', d.autoHiveTips, 'autoHiveSharedUnclear')}
      </div>
    </div>

    <div class="card">
      <h2>TeleOp <span class="muted" style="font-weight:400;">(keep visible through the final 60s)</span></h2>
      <div class="field">${counterHtml('pollenMade', 'POLLEN Made', d.pollenMade)}</div>
      <div class="field">${counterHtml('nectarMade', 'NECTAR Made', d.nectarMade)}</div>
      <div class="field mb-0">${counterHtml('teleopHiveTips', 'TeleOp HIVE Tips', d.teleopHiveTips, 'teleopHiveSharedUnclear')}</div>
    </div>

    <div class="card">
      <h2>Endgame <span class="muted" style="font-weight:400;">(final 60 seconds)</span></h2>
      <div class="field">${counterHtml('nectarPlacedFlowers', 'NECTAR Placed in FLOWERS', d.nectarPlacedFlowers)}</div>
      <div class="field mb-0">
        <label>Final PARK — at least partly in the LOADING ZONE at match end?</label>
        ${toggleGroupHtml('finalPark', d.finalPark)}
      </div>
    </div>

    <div class="card">
      <h2>Quick Post-Match Recap</h2>
      <div class="field">
        <label>Major Downtime (~15s+ unable to play)</label>
        ${toggleGroupHtml('majorDowntime', d.majorDowntime, true)}
      </div>
      <div class="field">
        <label>Quick tags</label>
        ${chipRow([
          ['noShow', 'No-show'],
          ['disabled', 'Disabled'],
          ['tippedOver', 'Tipped Over'],
          ['stalled', 'Stalled'],
          ['effectiveDefense', 'Effective Defense'],
          ['steadyDriving', 'Steady Driving'],
          ['humanPlayerNectarEntry', 'Human Player NECTAR Entry'],
        ])}
      </div>
      <div class="field chip-row">
        <span class="chip ${d.unobserved ? 'selected' : ''}" data-chip="unobserved">I couldn't see this whole match (mark Unobserved)</span>
      </div>
      <div class="field">
        <label for="mf-notes">Notes</label>
        <textarea id="mf-notes" placeholder="anything worth remembering">${Utils.escapeHtml(d.notes)}</textarea>
      </div>
      <h3>Alliance Results (optional, scoreboard)</h3>
      <div class="field">
        <label for="mf-flowers">Alliance FLOWERS Owned at Finish</label>
        <input id="mf-flowers" type="text" value="${Utils.escapeHtml(d.allianceFlowersOwned)}" placeholder="e.g. 2" />
      </div>
      <div class="field">
        <label for="mf-tips">Alliance Scoreboard Tip Total</label>
        <input id="mf-tips" type="text" value="${Utils.escapeHtml(d.allianceScoreboardTips)}" />
      </div>
      <div class="field">
        <label for="mf-rp">Ranking Points Earned</label>
        <input id="mf-rp" type="text" value="${Utils.escapeHtml(d.allianceRankingPoints)}" />
      </div>
      <div class="field">
        <label for="mf-fouls">Suspected Fouls (factual note)</label>
        <input id="mf-fouls" type="text" value="${Utils.escapeHtml(d.suspectedFouls)}" />
      </div>
      <div class="field mb-0 chip-row">
        <span class="chip ${d.foulsConfirmed ? 'selected' : ''}" data-chip="foulsConfirmed">Confirmed by officials</span>
      </div>
    </div>

    <div id="mf-error" class="muted" style="color:#c62828;"></div>
    <div id="mf-recent"></div>
    <div style="height: 70px;"></div>
    <div class="save-bar">
      <button id="mf-save" class="btn">Save &amp; Start Next Match</button>
    </div>`;
  }

  function wireToggleGroups() {
    container.querySelectorAll('.toggle-group[data-field]').forEach((group) => {
      group.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          const field = group.dataset.field;
          const val = btn.dataset.value;
          draft[field] = draft[field] === val ? null : val;
          saveDraft();
          group.querySelectorAll('button').forEach((b) => {
            const sel = draft[field] === b.dataset.value;
            b.className = sel ? 'selected ' + toggleColorClass(b.dataset.value, group.dataset.yesIsBad === '1') : '';
          });
        });
      });
    });
  }

  function wireAlliance() {
    container.querySelectorAll('[data-alliance]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.allianceColor = draft.allianceColor === btn.dataset.alliance ? '' : btn.dataset.alliance;
        saveDraft();
        container.querySelectorAll('[data-alliance]').forEach((b) => {
          b.classList.toggle('selected', draft.allianceColor === b.dataset.alliance);
        });
      });
    });
  }

  function wireCounters() {
    container.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const field = btn.dataset.field;
        const action = btn.dataset.action;
        let v = draft[field];
        if (action === 'plus') v = (v === '?' ? 0 : Number(v || 0)) + 1;
        else if (action === 'minus') v = Math.max(0, (v === '?' ? 0 : Number(v || 0)) - 1);
        else if (action === 'unk') v = v === '?' ? 0 : '?';
        draft[field] = v;
        saveDraft();
        const wrap = container.querySelector(`[data-counter="${field}"]`);
        wrap.querySelector('.counter-value').textContent = v === '?' ? '?' : v;
      });
    });
  }

  function wireChips() {
    container.querySelectorAll('[data-chip]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const field = chip.dataset.chip;
        draft[field] = !draft[field];
        chip.classList.toggle('selected', draft[field]);
        saveDraft();
      });
    });
  }

  function wireQuickChips() {
    container.querySelectorAll('[data-quick]').forEach((group) => {
      const field = group.dataset.quick;
      group.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.val;
          draft[field] = draft[field] === val ? '' : val;
          const input = container.querySelector(`#mf-${field.toLowerCase()}`);
          if (input) input.value = draft[field];
          group.querySelectorAll('button').forEach((b) => b.classList.toggle('selected', b.dataset.val === draft[field]));
        });
      });
    });
  }

  function wireTextInputs() {
    const map = {
      'mf-match': 'match', 'mf-robot': 'scoutedRobot', 'mf-startspot': 'startSpot', 'mf-autopath': 'autoPath',
      'mf-notes': 'notes', 'mf-flowers': 'allianceFlowersOwned', 'mf-tips': 'allianceScoreboardTips',
      'mf-rp': 'allianceRankingPoints', 'mf-fouls': 'suspectedFouls',
    };
    Object.entries(map).forEach(([id, field]) => {
      const el = container.querySelector('#' + id);
      if (!el) return;
      el.addEventListener('input', () => {
        draft[field] = el.value;
        saveDraft();
      });
    });
  }

  const saveDraft = Utils.debounce(() => State.saveDraft(draft, 'match'), 250);

  async function renderRecent(setup) {
    const rows = await recentMatches(setup);
    const el = container.querySelector('#mf-recent');
    if (!rows.length) {
      el.innerHTML = '';
      return;
    }
    el.innerHTML = `<div class="card"><h3>Recent Matches (tap to fix)</h3>${rows
      .map((r) => {
        const pending = Transfer.isPending(r);
        return `<div class="team-row" data-edit="${r.recordId}">
          <span>Match ${Utils.escapeHtml(r.match)} · Robot ${Utils.escapeHtml(r.scoutedRobot)} <span class="badge ${r.allianceColor === 'red' ? 'red' : 'gray'}">${(r.allianceColor||'').toUpperCase()}</span></span>
          <span class="badge ${pending ? 'amber' : 'green'}">${pending ? 'Pending' : 'Synced'}</span>
        </div>`;
      })
      .join('')}</div>`;
    el.querySelectorAll('[data-edit]').forEach((row) => {
      row.addEventListener('click', async () => {
        const rec = await Db.get('matches', row.dataset.edit);
        draft = rec;
        State.saveDraft(draft, 'match');
        await renderForm();
      });
    });
  }

  function validateDraft() {
    const errors = [];
    if (!draft.match || !/^\d+$/.test(String(draft.match))) errors.push('Enter the match number.');
    if (!draft.scoutedRobot || !/^\d+$/.test(String(draft.scoutedRobot))) errors.push('Enter the robot (team) number you are scouting.');
    if (!draft.allianceColor) errors.push('Confirm the alliance color (Red or Blue).');
    return errors;
  }

  async function renderForm() {
    const setup = State.getSetup();
    const pending = await pendingCount(setup);
    const banner = await App.sampleBannerHtml();
    container.innerHTML = banner + fullTemplate(setup, pending);
    App.wireSampleBanner(container, renderForm);
    wireToggleGroups();
    wireAlliance();
    wireCounters();
    wireChips();
    wireQuickChips();
    wireTextInputs();
    await renderRecent(setup);
    container.querySelector('#mf-save').addEventListener('click', onSave);
  }

  async function onSave() {
    if (saving) return;
    const errors = validateDraft();
    const errEl = container.querySelector('#mf-error');
    if (errors.length) {
      errEl.innerHTML = errors.map((e) => `• ${Utils.escapeHtml(e)}`).join('<br/>');
      return;
    }
    errEl.textContent = '';
    saving = true;
    const btn = container.querySelector('#mf-save');
    btn.disabled = true;
    try {
      const setup = State.getSetup();
      const isNew = !draft.recordId;
      if (isNew) {
        draft.recordId = Utils.uuid();
      } else {
        draft.version = (draft.version || 1) + 1;
      }
      draft.dupKey = Model.dupKey(draft.eventCode, draft.division, draft.match, draft.scoutedRobot);
      draft.updatedAt = Utils.nowIso();
      await Db.put('matches', draft);
      const savedRecordId = draft.recordId;
      const savedForUndo = { ...draft };
      const pendingNow = await pendingCount(setup);
      App.toastWithAction(
        `Match Q${draft.match} — Team ${draft.scoutedRobot} Saved! · ${pendingNow} Unsynced Match${pendingNow === 1 ? '' : 'es'}`,
        'Undo',
        async () => {
          await Db.del('matches', savedRecordId);
          draft = { ...savedForUndo };
          delete draft.recordId;
          draft.version = 1;
          State.saveDraft(draft, 'match');
          App.toast('Match removed — fix it and save again.');
          await renderForm();
        },
        6000
      );
      const next = Model.newMatchDraft(setup, draft.match);
      draft = next;
      State.saveDraft(draft, 'match');
      await renderForm();
    } catch (e) {
      errEl.textContent = 'Could not save — nothing was lost. Tap Save & Start Next Match to try again.';
      btn.disabled = false;
    } finally {
      saving = false;
    }
  }

  async function render(el) {
    container = el;
    const setup = App.requireSetup();
    if (!setup) return;
    const existingDraft = State.getDraft('match');
    draft = existingDraft && existingDraft.eventCode === setup.eventCode ? existingDraft : Model.newMatchDraft(setup);
    if (!draft.scoutId) draft.scoutId = setup.scoutId;
    await renderForm();
  }

  return { render };
})();
