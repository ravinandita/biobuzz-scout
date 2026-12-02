// Scouting-score math (section 6 of the spec). Pure functions, no DOM/DB —
// easy to hand-check with a calculator during rehearsal.
window.Scoring = (function () {
  const DEFAULT_WEIGHTS = { auto: 0.15, teleop: 0.55, endgame: 0.3 };

  function isUnknown(v) {
    return v === '?' || v === null || v === undefined;
  }

  function autoUsable(m) {
    return !m.unobserved && !isUnknown(m.leave) && !isUnknown(m.autoPark) && !isUnknown(m.autoHiveTips);
  }
  function autoScore(m) {
    if (m.noShow) return 0;
    return (m.leave === 'yes' ? 3 : 0) + (m.autoPark === 'yes' ? 5 : 0) + 20 * Number(m.autoHiveTips || 0);
  }

  function teleopUsable(m) {
    return !m.unobserved && !isUnknown(m.pollenMade) && !isUnknown(m.nectarMade) && !isUnknown(m.teleopHiveTips);
  }
  function teleopScore(m) {
    if (m.noShow) return 0;
    return Number(m.pollenMade || 0) + Number(m.nectarMade || 0) + 20 * Number(m.teleopHiveTips || 0);
  }

  function endgameUsable(m) {
    return !m.unobserved && !isUnknown(m.nectarPlacedFlowers) && !isUnknown(m.finalPark);
  }
  function endgameScore(m) {
    if (m.noShow) return 0;
    return 5 * Number(m.nectarPlacedFlowers || 0) + (m.finalPark === 'yes' ? 5 : 0);
  }

  function average(nums) {
    if (nums.length === 0) return null;
    return nums.reduce((a, b) => a + b, 0) / nums.length;
  }

  function statAverage(matches, field) {
    const usable = matches.filter((m) => !m.unobserved && !isUnknown(m[field])).map((m) => (m.noShow ? 0 : Number(m[field] || 0)));
    return { avg: average(usable), n: usable.length };
  }

  function reliability(matches) {
    const knownStatus = matches.filter(
      (m) => !m.unobserved && (m.noShow === true || m.majorDowntime === 'yes' || m.majorDowntime === 'no')
    );
    const ok = knownStatus.filter((m) => !m.noShow && m.majorDowntime === 'no');
    return { rate: knownStatus.length ? ok.length / knownStatus.length : null, n: ok.length, total: knownStatus.length };
  }

  function finalParkRate(matches) {
    const known = matches.filter((m) => !m.unobserved && (m.finalPark === 'yes' || m.finalPark === 'no'));
    const yes = known.filter((m) => m.finalPark === 'yes');
    return { rate: known.length ? yes.length / known.length : null, n: yes.length, total: known.length };
  }

  function phaseAverage(matches, usableFn, scoreFn) {
    const usable = matches.filter(usableFn);
    const scores = usable.map(scoreFn);
    return { avg: average(scores), n: scores.length };
  }

  function weightedScoreForMatch(m, weights) {
    let total = 0;
    if (weights.auto > 0) total += autoScore(m) * weights.auto;
    if (weights.teleop > 0) total += teleopScore(m) * weights.teleop;
    if (weights.endgame > 0) total += endgameScore(m) * weights.endgame;
    return total;
  }

  function matchUsableForWeights(m, weights) {
    if (weights.auto > 0 && !autoUsable(m)) return false;
    if (weights.teleop > 0 && !teleopUsable(m)) return false;
    if (weights.endgame > 0 && !endgameUsable(m)) return false;
    return true;
  }

  function computeTeamStats(teamNumber, matches, pitReports, weights) {
    const auto = phaseAverage(matches, autoUsable, autoScore);
    const teleop = phaseAverage(matches, teleopUsable, teleopScore);
    const endgame = phaseAverage(matches, endgameUsable, endgameScore);
    const pollen = statAverage(matches, 'pollenMade');
    const nectar = statAverage(matches, 'nectarMade');
    const autoTips = statAverage(matches, 'autoHiveTips');
    const teleopTips = statAverage(matches, 'teleopHiveTips');
    const flowerPlacements = statAverage(matches, 'nectarPlacedFlowers');
    const rel = reliability(matches);
    const park = finalParkRate(matches);

    const weightsOn = [
      weights.auto > 0 ? 'auto' : null,
      weights.teleop > 0 ? 'teleop' : null,
      weights.endgame > 0 ? 'endgame' : null,
    ].filter(Boolean);
    const missingPhase = weightsOn.some((p) => (p === 'auto' ? auto.n === 0 : p === 'teleop' ? teleop.n === 0 : endgame.n === 0));

    let weightedScore = null;
    if (!missingPhase && weightsOn.length > 0) {
      weightedScore =
        (weights.auto > 0 ? auto.avg * weights.auto : 0) +
        (weights.teleop > 0 ? teleop.avg * weights.teleop : 0) +
        (weights.endgame > 0 ? endgame.avg * weights.endgame : 0);
    }

    const comparable = matches.filter((m) => matchUsableForWeights(m, weights)).map((m) => weightedScoreForMatch(m, weights));
    comparable.sort((a, b) => a - b);
    const typicalMatch = comparable.length ? Utils.median(comparable) : null;
    const lowMatch = comparable.length ? comparable[0] : null;

    const usableCounts = weightsOn.map((p) => (p === 'auto' ? auto.n : p === 'teleop' ? teleop.n : endgame.n));
    const minUsable = usableCounts.length ? Math.min(...usableCounts) : 0;
    const earlyRead = weightsOn.length > 0 && minUsable < 5;

    const downtimeFlags = matches.filter((m) => m.majorDowntime === 'yes' || m.noShow || m.disabled || m.tippedOver || m.stalled).length;
    const confirmedFouls = matches.filter((m) => m.foulsConfirmed).length;

    return {
      teamNumber,
      matchCount: matches.length,
      auto,
      teleop,
      endgame,
      pollen,
      nectar,
      autoTips,
      teleopTips,
      flowerPlacements,
      reliability: rel,
      finalParkRate: park,
      weightedScore,
      missingPhase,
      typicalMatch,
      lowMatch,
      earlyRead,
      earlyReadCount: minUsable,
      downtimeFlags,
      confirmedFouls,
      hasPit: pitReports.length > 0,
      pitReports,
    };
  }

  function groupTeams(sortedDesc, gap) {
    const groups = [];
    let currentGroupLeaderScore = null;
    let currentGroup = null;
    sortedDesc.forEach((team) => {
      const score = team.weightedScore == null ? -Infinity : team.weightedScore;
      if (currentGroup === null || currentGroupLeaderScore - score > gap) {
        currentGroup = [];
        groups.push(currentGroup);
        currentGroupLeaderScore = score;
      }
      currentGroup.push(team);
    });
    return groups;
  }

  return {
    DEFAULT_WEIGHTS,
    isUnknown,
    autoUsable,
    autoScore,
    teleopUsable,
    teleopScore,
    endgameUsable,
    endgameScore,
    reliability,
    finalParkRate,
    computeTeamStats,
    weightedScoreForMatch,
    matchUsableForWeights,
    groupTeams,
  };
})();
