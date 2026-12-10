// Shared helpers used across every screen.
window.Utils = (function () {
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Short PIN-check value: proves two devices share the same PIN without ever
  // putting the PIN itself in a QR code or transfer text.
  async function pinCheckValue(teamNumber, eventCode, pin, salt) {
    const full = await sha256Hex(`${teamNumber}|${eventCode}|${pin}|${salt}`);
    return full.slice(0, 12);
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function median(sortedAscendingNumbers) {
    const n = sortedAscendingNumbers.length;
    if (n === 0) return null;
    const mid = Math.floor(n / 2);
    if (n % 2 === 0) return (sortedAscendingNumbers[mid - 1] + sortedAscendingNumbers[mid]) / 2;
    return sortedAscendingNumbers[mid];
  }

  function debounce(fn, ms) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Opens the phone's Share menu (Gmail, Drive, etc.) with the file attached.
  // Returns 'shared', 'cancelled', 'unsupported' or 'failed' so the caller can
  // fall back to the saved Downloads copy.
  async function shareTextFile(filename, text, message) {
    const file = new File([text], filename, { type: 'text/plain' });
    if (!navigator.canShare || !navigator.canShare({ files: [file] })) return 'unsupported';
    try {
      await navigator.share({ files: [file], title: filename, text: message });
      return 'shared';
    } catch (e) {
      return e && e.name === 'AbortError' ? 'cancelled' : 'failed';
    }
  }

  function downloadTextFile(filename, text, mimeType) {
    const blob = new Blob([text], { type: mimeType || 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsText(file);
    });
  }

  return {
    uuid,
    sha256Hex,
    pinCheckValue,
    nowIso,
    clamp,
    median,
    debounce,
    escapeHtml,
    downloadTextFile,
    shareTextFile,
    readFileAsText,
  };
})();
