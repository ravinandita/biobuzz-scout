// Single source of truth for what a match/pit record looks like, and how it
// shrinks down to short keys for QR codes (QR capacity is limited, and a
// smaller code scans faster and more reliably under bad lighting).
window.Model = (function () {
  function dupKey(eventCode, division, match, scoutedRobot) {
    return `${eventCode}|${division}|${match}|${scoutedRobot}`;
  }

  function newMatchDraft(setup, previousMatch) {
    return {
      recordId: null,
      version: 1,
      updatedAt: null,
      scoutId: setup.scoutId,
      scoutName: setup.scoutName,
      eventCode: setup.eventCode,
      division: setup.division || 'none',
      ourTeamNumber: setup.teamNumber,
      match: previousMatch ? String(Number(previousMatch) + 1) : '',
      scoutedRobot: '',
      allianceColor: '',
      startSpot: '',
      autoPath: '',
      leave: null,
      autoPark: null,
      autoHiveTips: 0,
      autoHiveSharedUnclear: 0,
      pollenMade: 0,
      nectarMade: 0,
      teleopHiveTips: 0,
      teleopHiveSharedUnclear: 0,
      nectarPlacedFlowers: 0,
      finalPark: null,
      majorDowntime: null,
      noShow: false,
      unobserved: false,
      disabled: false,
      tippedOver: false,
      stalled: false,
      effectiveDefense: false,
      steadyDriving: false,
      humanPlayerNectarEntry: false,
      notes: '',
      allianceScoreboardTips: '',
      allianceRankingPoints: '',
      allianceFlowersOwned: '',
      suspectedFouls: '',
      foulsConfirmed: false,
      syncedVersion: 0,
    };
  }

  function newPitDraft(setup) {
    return {
      recordId: null,
      version: 1,
      updatedAt: null,
      scoutId: setup.scoutId,
      scoutName: setup.scoutName,
      eventCode: setup.eventCode,
      teamNumber: '',
      launchesPollen: false,
      launchesNectar: false,
      launchPositions: '',
      drivetrain: '',
      intake: '',
      autoStartSpot: '',
      autoPath: '',
      autoLeaveTypical: '',
      autoParkTypical: '',
      autoHiveTipsTypical: '',
      partnerStartAdvice: '',
      teleopHiveTipsTypical: '',
      endgamePlan: '',
      placementMechanismSeen: false,
      strongestRole: '',
      knownProblems: '',
      allianceWantPrefs: '',
      notes: '',
      syncedVersion: 0,
    };
  }

  const MATCH_KEYS = [
    ['recordId', 'id'], ['version', 'v'], ['updatedAt', 't'], ['scoutId', 'si'],
    ['scoutName', 'sn'], ['eventCode', 'ec'], ['division', 'dv'], ['ourTeamNumber', 'ot'],
    ['match', 'm'], ['scoutedRobot', 'r'], ['allianceColor', 'ac'], ['startSpot', 'ss'],
    ['autoPath', 'ap'], ['leave', 'le'], ['autoPark', 'apk'], ['autoHiveTips', 'aht'],
    ['autoHiveSharedUnclear', 'ahs'], ['pollenMade', 'pm'], ['nectarMade', 'nm'],
    ['teleopHiveTips', 'tht'], ['teleopHiveSharedUnclear', 'ths'],
    ['nectarPlacedFlowers', 'npf'], ['finalPark', 'fp'], ['majorDowntime', 'md'],
    ['noShow', 'ns'], ['unobserved', 'uo'], ['disabled', 'di'], ['tippedOver', 'tp'],
    ['stalled', 'stl'], ['effectiveDefense', 'ed'], ['steadyDriving', 'sdv'],
    ['humanPlayerNectarEntry', 'hp'], ['notes', 'nt'], ['allianceScoreboardTips', 'ast'],
    ['allianceRankingPoints', 'arp'], ['allianceFlowersOwned', 'afo'],
    ['suspectedFouls', 'suf'], ['foulsConfirmed', 'fc'],
  ];

  const PIT_KEYS = [
    ['recordId', 'id'], ['version', 'v'], ['updatedAt', 't'], ['scoutId', 'si'],
    ['scoutName', 'sn'], ['eventCode', 'ec'], ['teamNumber', 'tn'],
    ['launchesPollen', 'lp'], ['launchesNectar', 'ln'], ['launchPositions', 'lps'],
    ['drivetrain', 'dt'], ['intake', 'ik'], ['autoStartSpot', 'ass'], ['autoPath', 'aap'],
    ['autoLeaveTypical', 'ale'], ['autoParkTypical', 'apt'], ['autoHiveTipsTypical', 'aht'],
    ['partnerStartAdvice', 'psa'], ['teleopHiveTipsTypical', 'tht'], ['endgamePlan', 'egp'],
    ['placementMechanismSeen', 'pms'], ['strongestRole', 'sr'], ['knownProblems', 'kp'],
    ['allianceWantPrefs', 'awp'], ['notes', 'nt'],
  ];

  function pack(record, keyMap) {
    const out = {};
    keyMap.forEach(([long, short]) => {
      const v = record[long];
      if (v === undefined || v === null || v === '' || v === false || v === 0) return;
      out[short] = v;
    });
    return out;
  }

  function unpack(packed, keyMap, blankTemplate) {
    const out = Object.assign({}, blankTemplate);
    keyMap.forEach(([long, short]) => {
      if (Object.prototype.hasOwnProperty.call(packed, short)) {
        out[long] = packed[short];
      }
    });
    return out;
  }

  function packMatch(record) {
    return pack(record, MATCH_KEYS);
  }
  function unpackMatch(packed) {
    const blank = newMatchDraft({ scoutId: '', scoutName: '', eventCode: '', teamNumber: '', division: 'none' });
    const rec = unpack(packed, MATCH_KEYS, blank);
    rec.dupKey = dupKey(rec.eventCode, rec.division, rec.match, rec.scoutedRobot);
    return rec;
  }
  function packPit(record) {
    return pack(record, PIT_KEYS);
  }
  function unpackPit(packed) {
    const blank = newPitDraft({ scoutId: '', scoutName: '', eventCode: '' });
    return unpack(packed, PIT_KEYS, blank);
  }

  return {
    dupKey,
    newMatchDraft,
    newPitDraft,
    packMatch,
    unpackMatch,
    packPit,
    unpackPit,
  };
})();
