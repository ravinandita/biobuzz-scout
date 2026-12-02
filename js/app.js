// App shell: decides setup vs main app, builds the tab bar for the current
// role, and routes between screens. Each screen module exposes render(el).
window.App = (function () {
  const mainEl = () => document.getElementById('app-main');
  const navEl = () => document.getElementById('app-nav');
  const headerCtx = () => document.getElementById('header-context');

  const SCOUT_TABS = [
    { id: 'match', label: 'Match', render: UiMatch.render },
    { id: 'pit', label: 'Pit Scouting', render: UiPit.render },
    { id: 'sync', label: 'QR Sync', render: UiSync.renderScout },
  ];
  const MASTER_TABS = [
    { id: 'sync', label: 'QR Sync Hub', render: UiSync.renderMaster },
    { id: 'analysis', label: 'Team Analysis', render: UiDashboard.renderAnalysis },
    { id: 'picklist', label: 'Pick List', render: UiDashboard.renderPickList },
    { id: 'backup', label: 'Backup', render: UiSync.renderBackup },
  ];

  let currentTabs = [];
  let currentTab = null;

  function tabsForRole(role) {
    return role === 'master' ? MASTER_TABS : SCOUT_TABS;
  }

  async function showTab(tabId) {
    const tab = currentTabs.find((t) => t.id === tabId) || currentTabs[0];
    currentTab = tab.id;
    State.setLastTab(tab.id);
    Array.from(navEl().children).forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === tab.id));
    mainEl().innerHTML = '<p class="center muted">Loading…</p>';
    await tab.render(mainEl());
  }

  function buildNav(role) {
    currentTabs = tabsForRole(role);
    const nav = navEl();
    nav.innerHTML = '';
    nav.classList.remove('hidden');
    currentTabs.forEach((t) => {
      const btn = document.createElement('button');
      btn.textContent = t.label;
      btn.dataset.tab = t.id;
      btn.addEventListener('click', () => showTab(t.id));
      nav.appendChild(btn);
    });
  }

  function updateHeader() {
    const setup = State.getSetup();
    if (!setup) {
      headerCtx().textContent = '';
      return;
    }
    const roleLabel = setup.role === 'master' ? 'MASTER' : 'Scout';
    headerCtx().textContent = `Team ${setup.teamNumber} · ${roleLabel} · ${setup.scoutName} · ${setup.eventCode}`;
  }

  async function enterApp() {
    const setup = State.getSetup();
    buildNav(setup.role);
    updateHeader();
    updateOfflineBanner();
    const last = State.getLastTab();
    const valid = currentTabs.some((t) => t.id === last);
    await showTab(valid ? last : currentTabs[0].id);
  }

  async function showSetup() {
    navEl().classList.add('hidden');
    navEl().innerHTML = '';
    updateHeader();
    mainEl().innerHTML = '';
    await UiSetup.render(mainEl(), async () => {
      await Seed.maybeLoad(State.getSetup());
      await enterApp();
    });
  }

  function updateOfflineBanner() {
    document.getElementById('offline-banner').classList.toggle('hidden', navigator.onLine);
  }

  async function sampleBannerHtml() {
    const has = await Seed.hasSampleData();
    if (!has) return '';
    return `<div class="card" style="background:#fff8e1;border-color:#f9a825;">
      <strong>Sample practice data is loaded</strong> so you can try buttons, consecutive saves, QR sync, and the pick list right away.
      <div style="margin-top:8px;"><button id="clear-sample-btn" class="btn amber small">Clear Sample Data</button></div>
    </div>`;
  }

  function wireSampleBanner(container, afterClear) {
    const btn = container.querySelector('#clear-sample-btn');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      await Seed.clear();
      toast('Sample data cleared.');
      await afterClear();
    });
  }

  // Guards every screen against a null/incomplete setup (e.g. if "Start Over
  // on This Device" runs while a stale nav click is still in flight).
  function requireSetup() {
    const setup = State.getSetup();
    if (!setup || !State.isSetupComplete()) {
      showSetup();
      return null;
    }
    return setup;
  }

  function toast(message, ms) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), ms || 2600);
  }

  // Same as toast(), but with an action button (e.g. "Undo") the user can tap
  // before it disappears — guards against an accidental tap on the sticky Save bar.
  function toastWithAction(message, actionLabel, onAction, ms) {
    const el = document.createElement('div');
    el.className = 'toast toast-action';
    const msgSpan = document.createElement('span');
    msgSpan.textContent = message;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-btn';
    btn.textContent = actionLabel;
    el.appendChild(msgSpan);
    el.appendChild(btn);
    document.body.appendChild(el);
    const timer = setTimeout(() => el.remove(), ms || 6000);
    btn.addEventListener('click', () => {
      clearTimeout(timer);
      el.remove();
      onAction();
    });
  }

  async function refreshCurrentTab() {
    if (currentTab) await showTab(currentTab);
  }

  async function openSettings() {
    await UiSetup.renderChangeModal(async (changed) => {
      if (changed === 'reset') {
        await showSetup();
      } else {
        await enterApp();
      }
    });
  }

  async function init() {
    document.getElementById('btn-settings').addEventListener('click', openSettings);
    window.addEventListener('online', updateOfflineBanner);
    window.addEventListener('offline', updateOfflineBanner);
    await Db.open();
    if (State.isSetupComplete()) {
      await enterApp();
    } else {
      await showSetup();
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  return { toast, toastWithAction, refreshCurrentTab, showTab, enterApp, showSetup, sampleBannerHtml, wireSampleBanner, requireSetup };
})();
