// Strategy Dashboard: Team Analysis (what a robot does) and the Alliance
// Pick List (who to choose). Both read-only over the same approved data.
window.UiDashboard = (function () {
  async function loadWeights() {
    return Db.getMeta('weights', Scoring.DEFAULT_WEIGHTS);
  }
  async function saveWeights(w) {
    await Db.setMeta('weights', w);
  }
  async function loadGap() {
    return Db.getMeta('pickGap', 10);
  }
  async function loadPickList() {
    return Db.getMeta('pickList', { order: [], statuses: {} });
  }
  async function savePickList(pl) {
    await Db.setMeta('pickList', pl);
  }

  async function resolveApprovedMatches(allMatches) {
    const byDupKey = {};
    allMatches.forEach((m) => {
      (byDupKey[m.dupKey] = byDupKey[m.dupKey] || []).push(m);
    });
    const approved = [];
    for (const [dupKey, group] of Object.entries(byDupKey)) {
      if (group.length === 1) {
        approved.push(group[0]);
        continue;
      }
      const review = await Db.get('dupReviews', dupKey);
      const pick = review ? group.find((g) => g.recordId === review.approvedRecordId) : null;
      approved.push(pick || group.slice().sort((a, b) => (a.updatedAt || '').localeCompare(b.updatedAt || ''))[0]);
    }
    return approved;
  }

  async function loadTeamData() {
    const matches = await Db.getAll('matches');
    const pit = await Db.getAll('pit');
    const approved = await resolveApprovedMatches(matches);
    const matchesByTeam = {};
    approved.forEach((m) => {
      (matchesByTeam[m.scoutedRobot] = matchesByTeam[m.scoutedRobot] || []).push(m);
    });
    const pitByTeam = {};
    pit.forEach((p) => {
      (pitByTeam[p.teamNumber] = pitByTeam[p.teamNumber] || []).push(p);
    });
    const teamNumbers = Array.from(new Set([...Object.keys(matchesByTeam), ...Object.keys(pitByTeam)])).filter(Boolean);
    return { teamNumbers, matchesByTeam, pitByTeam };
  }

  function fmt(n, digits) {
    if (n === null || n === undefined || Number.isNaN(n)) return '—';
    return n.toFixed(digits == null ? 1 : digits);
  }

  function statLine(stat) {
    return stat.n ? `${fmt(stat.avg)} <span class="muted">(${stat.n})</span>` : '<span class="muted">—</span>';
  }

  // ---------- Team Analysis ----------

  async function renderAnalysis(container) {
    const setup = App.requireSetup();
    if (!setup) return;
    const weights = await loadWeights();
    const { teamNumbers, matchesByTeam, pitByTeam } = await loadTeamData();
    const stats = teamNumbers
      .map((tn) => Scoring.computeTeamStats(tn, matchesByTeam[tn] || [], pitByTeam[tn] || [], weights))
      .sort((a, b) => (b.weightedScore == null ? -1 : b.weightedScore) - (a.weightedScore == null ? -1 : a.weightedScore));

    container.innerHTML = `
      <div class="card">
        <h2>Team Analysis</h2>
        <p class="muted">${teamNumbers.length} team(s) scouted (including pit-only teams).</p>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Team</th><th>Matches</th><th>Auto</th><th>TeleOp</th><th>Endgame</th><th>POLLEN</th><th>NECTAR</th><th>Tips</th><th>Flowers</th><th>Final PARK</th><th>Reliability</th><th>Weighted</th></tr></thead>
            <tbody>
              ${stats
                .map(
                  (s) => `<tr data-team="${s.teamNumber}" style="cursor:pointer;">
                    <td><strong>${Utils.escapeHtml(s.teamNumber)}</strong>${s.teamNumber === setup.teamNumber ? ' <span class="badge gray">Us</span>' : ''}${s.earlyRead ? ' <span class=\"badge amber\">Early read</span>' : ''}</td>
                    <td>${s.matchCount}</td>
                    <td>${statLine(s.auto)}</td>
                    <td>${statLine(s.teleop)}</td>
                    <td>${statLine(s.endgame)}</td>
                    <td>${statLine(s.pollen)}</td>
                    <td>${statLine(s.nectar)}</td>
                    <td>${statLine(s.autoTips)} / ${statLine(s.teleopTips)}</td>
                    <td>${statLine(s.flowerPlacements)}</td>
                    <td>${s.finalParkRate.n != null && s.finalParkRate.total ? Math.round(s.finalParkRate.rate * 100) + '% (' + s.finalParkRate.total + ')' : '—'}</td>
                    <td>${s.reliability.total ? s.reliability.n + ' of ' + s.reliability.total : '—'}</td>
                    <td><strong>${s.missingPhase ? 'More scouting needed' : fmt(s.weightedScore)}</strong></td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
      <div id="team-detail"></div>`;

    container.querySelectorAll('[data-team]').forEach((row) => {
      row.addEventListener('click', () => renderTeamDetail(container, row.dataset.team, matchesByTeam[row.dataset.team] || [], pitByTeam[row.dataset.team] || []));
    });
  }

  function renderTeamDetail(container, teamNumber, matches, pits) {
    const el = container.querySelector('#team-detail');
    const sortedMatches = matches.slice().sort((a, b) => Number(a.match) - Number(b.match));
    el.innerHTML = `
      <div class="card">
        <h2>Team ${Utils.escapeHtml(teamNumber)} — Matches</h2>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Match</th><th>Alliance</th><th>Leave</th><th>Park</th><th>Auto Tips</th><th>Pollen</th><th>Nectar</th><th>TeleOp Tips</th><th>Flowers</th><th>Final Park</th><th>Notes</th></tr></thead>
            <tbody>
              ${sortedMatches
                .map(
                  (m) => `<tr>
                    <td>${Utils.escapeHtml(m.match)}</td>
                    <td>${Utils.escapeHtml((m.allianceColor || '').toUpperCase())}</td>
                    <td>${Utils.escapeHtml(m.leave ?? '—')}</td>
                    <td>${Utils.escapeHtml(m.autoPark ?? '—')}</td>
                    <td>${m.autoHiveTips}${m.autoHiveSharedUnclear ? '*' : ''}</td>
                    <td>${m.pollenMade}</td>
                    <td>${m.nectarMade}</td>
                    <td>${m.teleopHiveTips}${m.teleopHiveSharedUnclear ? '*' : ''}</td>
                    <td>${m.nectarPlacedFlowers}</td>
                    <td>${Utils.escapeHtml(m.finalPark ?? '—')}</td>
                    <td>${Utils.escapeHtml(m.notes || '')}${m.noShow ? ' <span class="badge red">No-show</span>' : ''}${m.unobserved ? ' <span class="badge gray">Unobserved</span>' : ''}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
        <p class="muted">* shared or unclear tip, no individual credit given.</p>
      </div>
      <div class="card">
        <h2>Team ${Utils.escapeHtml(teamNumber)} — Pit Reports</h2>
        ${
          pits.length
            ? pits
                .map(
                  (p) => `<div class="notes-box" style="margin-bottom:8px;">
                    <strong>By ${Utils.escapeHtml(p.scoutName)}</strong> (Team Reported)<br/>
                    Launches: ${p.launchesPollen ? 'POLLEN ' : ''}${p.launchesNectar ? 'NECTAR' : ''} from ${Utils.escapeHtml(p.launchPositions)}<br/>
                    Auto: ${Utils.escapeHtml(p.autoStartSpot)} start, ${Utils.escapeHtml(p.autoPath)}, LEAVE ${Utils.escapeHtml(p.autoLeaveTypical)}, PARK ${Utils.escapeHtml(p.autoParkTypical)}, tips ${Utils.escapeHtml(p.autoHiveTipsTypical)}<br/>
                    TeleOp tips typical: ${Utils.escapeHtml(p.teleopHiveTipsTypical)}<br/>
                    Endgame: ${Utils.escapeHtml(p.endgamePlan)} ${p.placementMechanismSeen ? '<span class="badge green">Seen in pit</span>' : ''}<br/>
                    Strongest role: ${Utils.escapeHtml(p.strongestRole)}<br/>
                    Known problems: ${Utils.escapeHtml(p.knownProblems)}<br/>
                    Wants in a partner: ${Utils.escapeHtml(p.allianceWantPrefs)}<br/>
                    Notes: ${Utils.escapeHtml(p.notes)}
                  </div>`
                )
                .join('')
            : '<p class="muted">No pit report yet.</p>'
        }
      </div>`;
    el.scrollIntoView({ behavior: 'smooth' });
  }

  // ---------- Alliance Pick List ----------

  async function renderPickList(container) {
    const setup = App.requireSetup();
    if (!setup) return;
    const weights = await loadWeights();
    const gap = await loadGap();
    const pickList = await loadPickList();
    const { teamNumbers, matchesByTeam, pitByTeam } = await loadTeamData();

    const candidates = teamNumbers.filter((tn) => tn !== setup.teamNumber);
    let stats = candidates.map((tn) => Scoring.computeTeamStats(tn, matchesByTeam[tn] || [], pitByTeam[tn] || [], weights));
    stats.forEach((s) => {
      const st = pickList.statuses[s.teamNumber] || { status: 'Review', reason: '' };
      s.pickStatus = st.status;
      s.pickReason = st.reason;
    });

    const defaultSorted = stats.slice().sort((a, b) => (b.weightedScore == null ? -Infinity : b.weightedScore) - (a.weightedScore == null ? -Infinity : a.weightedScore));
    let ordered;
    if (pickList.order && pickList.order.length) {
      const byTeam = {};
      stats.forEach((s) => (byTeam[s.teamNumber] = s));
      ordered = pickList.order.filter((tn) => byTeam[tn]).map((tn) => byTeam[tn]);
      defaultSorted.forEach((s) => {
        if (!ordered.includes(s)) ordered.push(s);
      });
    } else {
      ordered = defaultSorted;
    }

    const groups = Scoring.groupTeams(defaultSorted, gap);
    const groupOf = {};
    groups.forEach((g, i) => g.forEach((t) => (groupOf[t.teamNumber] = i + 1)));

    container.innerHTML = `
      <div class="card">
        <h2>Ranking Weights</h2>
        ${['auto', 'teleop', 'endgame']
          .map(
            (p) => `<div class="weight-slider">
              <label><span>${p === 'auto' ? 'Auto' : p === 'teleop' ? 'TeleOp' : 'Endgame'}</span><span id="w-${p}-val">${Math.round(weights[p] * 100)}%</span></label>
              <input type="range" min="0" max="100" value="${Math.round(weights[p] * 100)}" data-weight="${p}" />
            </div>`
          )
          .join('')}
        <div class="field">
          <label for="gap-input">Grouping gap (scouting points)</label>
          <input id="gap-input" type="text" inputmode="numeric" value="${gap}" style="width:90px;" />
        </div>
      </div>

      <div class="card">
        <h2>Alliance Pick List</h2>
        <p class="muted">Sorted by weighted score. Dashed lines mark a new group (more than the gap behind the group's top score). Drag order with &uarr;/&darr;; it survives weight changes.</p>
        <div id="pick-rows"></div>
      </div>`;

    renderPickRows(container, ordered, groupOf, pickList);

    container.querySelectorAll('[data-weight]').forEach((slider) => {
      slider.addEventListener('input', async () => {
        const raw = {
          auto: Number(container.querySelector('[data-weight="auto"]').value),
          teleop: Number(container.querySelector('[data-weight="teleop"]').value),
          endgame: Number(container.querySelector('[data-weight="endgame"]').value),
        };
        const sum = raw.auto + raw.teleop + raw.endgame;
        if (sum === 0) {
          App.toast('Raise at least one weight above zero.');
          return;
        }
        const normalized = { auto: raw.auto / sum, teleop: raw.teleop / sum, endgame: raw.endgame / sum };
        await saveWeights(normalized);
        await renderPickList(container);
      });
    });
    container.querySelector('#gap-input').addEventListener('change', async (e) => {
      const g = Number(e.target.value) || 10;
      await Db.setMeta('pickGap', g);
      await renderPickList(container);
    });
  }

  function renderPickRows(container, ordered, groupOf, pickList) {
    const rowsEl = container.querySelector('#pick-rows');
    let lastGroup = null;
    rowsEl.innerHTML = ordered
      .map((s, i) => {
        const g = groupOf[s.teamNumber];
        const divider = g !== lastGroup ? `<div class="group-divider">Group ${g}${s.weightedScore == null ? ' — more scouting needed' : ''}</div>` : '';
        lastGroup = g;
        const statusClass = `status-${(s.pickStatus || 'review').toLowerCase()}`;
        return `${divider}
        <div class="team-row">
          <span class="team-num">${Utils.escapeHtml(s.teamNumber)}</span>
          <span class="team-score ${statusClass}">${s.missingPhase ? 'More scouting needed' : fmt(s.weightedScore)}</span>
          <span class="muted">Typical ${fmt(s.typicalMatch)} · Low ${fmt(s.lowMatch)} · Rel. ${s.reliability.total ? s.reliability.n + '/' + s.reliability.total : '—'}</span>
          <select data-status="${s.teamNumber}">
            ${['Preferred', 'Backup', 'Review', 'Unavailable'].map((opt) => `<option value="${opt}" ${s.pickStatus === opt ? 'selected' : ''}>${opt}</option>`).join('')}
          </select>
          <input type="text" data-reason="${s.teamNumber}" placeholder="reason" value="${Utils.escapeHtml(s.pickReason || '')}" style="width:120px;" />
          <button class="btn secondary small" data-move="up" data-team="${s.teamNumber}" ${i === 0 ? 'disabled' : ''}>&uarr;</button>
          <button class="btn secondary small" data-move="down" data-team="${s.teamNumber}" ${i === ordered.length - 1 ? 'disabled' : ''}>&darr;</button>
        </div>`;
      })
      .join('');

    rowsEl.querySelectorAll('[data-status]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const pl = await loadPickList();
        pl.statuses[sel.dataset.status] = pl.statuses[sel.dataset.status] || {};
        pl.statuses[sel.dataset.status].status = sel.value;
        await savePickList(pl);
      });
    });
    rowsEl.querySelectorAll('[data-reason]').forEach((input) => {
      input.addEventListener(
        'change',
        Utils.debounce(async () => {
          const pl = await loadPickList();
          pl.statuses[input.dataset.reason] = pl.statuses[input.dataset.reason] || {};
          pl.statuses[input.dataset.reason].reason = input.value;
          await savePickList(pl);
        }, 200)
      );
    });
    rowsEl.querySelectorAll('[data-move]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pl = await loadPickList();
        const order = ordered.map((s) => s.teamNumber);
        const idx = order.indexOf(btn.dataset.team);
        const swapWith = btn.dataset.move === 'up' ? idx - 1 : idx + 1;
        if (swapWith < 0 || swapWith >= order.length) return;
        [order[idx], order[swapWith]] = [order[swapWith], order[idx]];
        pl.order = order;
        await savePickList(pl);
        await renderPickList(container);
      });
    });
  }

  return { renderAnalysis, renderPickList };
})();
