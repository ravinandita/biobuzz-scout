// Device setup (team number, PIN, scout name, event, role) lives in
// localStorage — small, synchronous, survives reload, not shared between devices.
window.State = (function () {
  const SETUP_KEY = 'biobuzz.setup';
  const NAV_KEY = 'biobuzz.lastTab';
  const draftKey = (type) => `biobuzz.draft.${type || 'match'}`;

  function getSetup() {
    try {
      const raw = localStorage.getItem(SETUP_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveSetup(setup) {
    localStorage.setItem(SETUP_KEY, JSON.stringify(setup));
  }

  function isSetupComplete() {
    const s = getSetup();
    return !!(s && s.teamNumber && s.teamPin && s.scoutName && s.eventCode && s.role);
  }

  function updateSetup(patch) {
    const s = getSetup() || {};
    const next = Object.assign({}, s, patch);
    saveSetup(next);
    return next;
  }

  function getDivision() {
    const s = getSetup();
    return (s && s.division) || 'none';
  }

  function setDivision(division) {
    updateSetup({ division });
  }

  function saveDraft(draft, type) {
    localStorage.setItem(draftKey(type), JSON.stringify(draft));
  }

  function getDraft(type) {
    try {
      const raw = localStorage.getItem(draftKey(type));
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function clearDraft(type) {
    localStorage.removeItem(draftKey(type));
  }

  function setLastTab(tab) {
    localStorage.setItem(NAV_KEY, tab);
  }

  function getLastTab() {
    return localStorage.getItem(NAV_KEY) || 'match';
  }

  function resetDevice() {
    localStorage.removeItem(SETUP_KEY);
    localStorage.removeItem(draftKey('match'));
    localStorage.removeItem(draftKey('pit'));
    localStorage.removeItem(NAV_KEY);
  }

  return {
    getSetup,
    saveSetup,
    isSetupComplete,
    updateSetup,
    getDivision,
    setDivision,
    saveDraft,
    getDraft,
    clearDraft,
    setLastTab,
    getLastTab,
    resetDevice,
  };
})();
