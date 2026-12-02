// Pre-loaded practice data so a first-time tester has something to tap
// through immediately (consecutive saves, QR sync, pick list) without
// scouting real matches first. Everything here is flagged isSample:true so
// "Clear Sample Data" can remove it without touching real scouting work.
window.Seed = (function () {
  const FIXED_SCOUT_A = 'sample-scout-aaaa0001';
  const FIXED_SCOUT_B = 'sample-scout-bbbb0002';

  function baseMatch(setup, scoutId, scoutName, overrides) {
    const d = Model.newMatchDraft(Object.assign({}, setup, { scoutId }));
    Object.assign(d, {
      scoutName,
      recordId: Utils.uuid(),
      updatedAt: Utils.nowIso(),
      isSample: true,
    });
    Object.assign(d, overrides);
    d.dupKey = Model.dupKey(d.eventCode, d.division, d.match, d.scoutedRobot);
    return d;
  }

  function basePit(setup, scoutId, scoutName, overrides) {
    const d = Model.newPitDraft(Object.assign({}, setup, { scoutId }));
    Object.assign(d, {
      scoutName,
      recordId: `pit:${setup.eventCode}:${overrides.teamNumber}:${scoutId}`,
      updatedAt: Utils.nowIso(),
      isSample: true,
    });
    Object.assign(d, overrides);
    return d;
  }

  function scoutSeedMatches(setup) {
    const sid = setup.scoutId;
    const sn = setup.scoutName;
    return [
      baseMatch(setup, sid, sn, {
        match: '1', scoutedRobot: '9001', allianceColor: 'red',
        leave: 'yes', autoPark: 'yes', autoHiveTips: 1,
        pollenMade: 4, nectarMade: 2, teleopHiveTips: 1,
        nectarPlacedFlowers: 1, finalPark: 'yes', majorDowntime: 'no',
        notes: 'Sample data — fast cycler, tap Clear Sample Data when ready for real matches.',
      }),
      baseMatch(setup, sid, sn, {
        match: '2', scoutedRobot: '9001', allianceColor: 'red',
        leave: 'yes', autoPark: 'no', autoHiveTips: 0,
        pollenMade: 5, nectarMade: 3, teleopHiveTips: 2,
        nectarPlacedFlowers: 1, finalPark: 'yes', majorDowntime: 'no',
        notes: 'Sample data.',
      }),
      baseMatch(setup, sid, sn, {
        match: '3', scoutedRobot: '9002', allianceColor: 'blue',
        leave: 'no', autoPark: 'yes', autoHiveTips: 0,
        pollenMade: 2, nectarMade: 1, teleopHiveTips: 0,
        nectarPlacedFlowers: 0, finalPark: '?', majorDowntime: 'no',
        notes: 'Sample data — defense bot.',
      }),
    ];
  }

  function scoutSeedPit(setup) {
    return [
      basePit(setup, setup.scoutId, setup.scoutName, {
        teamNumber: '9003', launchesPollen: true, strongestRole: 'Launcher',
        endgamePlan: 'Keep launching', notes: 'Sample pit report — practice data.',
      }),
    ];
  }

  function masterSeedMatches(setup) {
    return [
      baseMatch(setup, FIXED_SCOUT_A, 'Sample Scout A', {
        match: '1', scoutedRobot: '9001', allianceColor: 'red',
        leave: 'yes', autoPark: 'yes', autoHiveTips: 1,
        pollenMade: 5, nectarMade: 3, teleopHiveTips: 1,
        nectarPlacedFlowers: 2, finalPark: 'yes', majorDowntime: 'no',
        notes: 'Sample data.',
      }),
      baseMatch(setup, FIXED_SCOUT_B, 'Sample Scout B', {
        match: '1', scoutedRobot: '9001', allianceColor: 'red',
        leave: 'yes', autoPark: 'yes', autoHiveTips: 1,
        pollenMade: 4, nectarMade: 3, teleopHiveTips: 1,
        nectarPlacedFlowers: 1, finalPark: 'yes', majorDowntime: 'no',
        notes: 'Sample data — a second scout watching the same robot, on purpose, to show you the Needs Review screen.',
      }),
      baseMatch(setup, FIXED_SCOUT_A, 'Sample Scout A', {
        match: '2', scoutedRobot: '9001', allianceColor: 'red',
        leave: 'yes', autoPark: 'no', autoHiveTips: 0,
        pollenMade: 6, nectarMade: 2, teleopHiveTips: 2,
        nectarPlacedFlowers: 1, finalPark: 'yes', majorDowntime: 'no',
        notes: 'Sample data.',
      }),
      baseMatch(setup, FIXED_SCOUT_A, 'Sample Scout A', {
        match: '1', scoutedRobot: '9002', allianceColor: 'blue',
        leave: 'no', autoPark: 'yes', autoHiveTips: 0,
        pollenMade: 2, nectarMade: 1, teleopHiveTips: 0,
        nectarPlacedFlowers: 0, finalPark: 'no', majorDowntime: 'yes', disabled: true,
        notes: 'Sample data — stalled briefly.',
      }),
      baseMatch(setup, FIXED_SCOUT_A, 'Sample Scout A', {
        match: '2', scoutedRobot: '9002', allianceColor: 'blue',
        noShow: true, majorDowntime: 'yes',
        notes: 'Sample data — a no-show, to show how reliability counts it.',
      }),
      baseMatch(setup, FIXED_SCOUT_A, 'Sample Scout A', {
        match: '1', scoutedRobot: '9003', allianceColor: 'red',
        leave: '?', autoPark: '?', autoHiveTips: 0,
        pollenMade: 3, nectarMade: 0, teleopHiveTips: 1,
        nectarPlacedFlowers: '?', finalPark: '?',
        notes: 'Sample data — only one match seen so far ("Early read").',
      }),
      baseMatch(setup, FIXED_SCOUT_A, 'Sample Scout A', {
        match: '1', scoutedRobot: '9004', allianceColor: 'blue',
        leave: 'yes', autoPark: 'yes', autoHiveTips: 2,
        pollenMade: 3, nectarMade: 5, teleopHiveTips: 1,
        nectarPlacedFlowers: 2, finalPark: 'yes', majorDowntime: 'no',
        notes: 'Sample data.',
      }),
    ];
  }

  function masterSeedPit(setup) {
    return [
      basePit(setup, FIXED_SCOUT_A, 'Sample Scout A', {
        teamNumber: '9001', launchesPollen: true, launchesNectar: true,
        strongestRole: 'Flexible partner', endgamePlan: 'Place NECTAR in FLOWERS',
        placementMechanismSeen: true, notes: 'Sample pit report.',
      }),
      basePit(setup, FIXED_SCOUT_A, 'Sample Scout A', {
        teamNumber: '9002', launchesPollen: true, strongestRole: 'Launcher',
        knownProblems: 'Sample data — intake jams sometimes.', notes: 'Sample pit report.',
      }),
    ];
  }

  async function hasSampleData() {
    const matches = await Db.getAll('matches');
    return matches.some((m) => m.isSample);
  }

  async function maybeLoad(setup) {
    const already = await Db.getMeta('sampleDataSeeded', false);
    if (already) return;
    await Db.setMeta('sampleDataSeeded', true);
    const matchSeed = setup.role === 'master' ? masterSeedMatches(setup) : scoutSeedMatches(setup);
    const pitSeed = setup.role === 'master' ? masterSeedPit(setup) : scoutSeedPit(setup);
    for (const m of matchSeed) await Db.put('matches', m);
    for (const p of pitSeed) await Db.put('pit', p);
    for (const m of matchSeed) await Transfer.resolveDupReview(m.dupKey);
  }

  async function clear() {
    const matches = await Db.getAll('matches');
    const pit = await Db.getAll('pit');
    for (const m of matches.filter((r) => r.isSample)) await Db.del('matches', m.recordId);
    for (const p of pit.filter((r) => r.isSample)) await Db.del('pit', p.recordId);
    const dupReviews = await Db.getAll('dupReviews');
    for (const row of dupReviews) {
      const stillExists = await Db.get('matches', row.approvedRecordId);
      if (!stillExists) await Db.del('dupReviews', row.dupKey);
    }
  }

  return { maybeLoad, clear, hasSampleData };
})();
