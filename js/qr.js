// QR generation (vendor/qrcode.js) and camera scanning (vendor/jsQR.js).
// Both vendored libraries run fully offline, no network calls.
window.QR = (function () {
  function renderTo(containerEl, text, cellSize) {
    containerEl.innerHTML = '';
    const qr = qrcode(0, 'L');
    qr.addData(text, 'Byte');
    qr.make();
    containerEl.innerHTML = qr.createSvgTag({ cellSize: cellSize || 6, margin: 4 });
    const svg = containerEl.querySelector('svg');
    if (svg) {
      svg.style.width = '100%';
      svg.style.height = 'auto';
      svg.style.display = 'block';
      svg.style.background = '#fff';
    }
  }

  async function listCameras() {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'videoinput');
  }

  function pickDefaultDeviceId(cameras) {
    const back = cameras.find((c) => /back|rear|environment/i.test(c.label));
    return (back || cameras[0] || {}).deviceId;
  }

  // Returns { stop } once the stream is live; calls onResult(text) for every
  // decoded frame and onError(err) if the camera can't be opened.
  async function startScanner(videoEl, canvasEl, deviceId, onResult, onError) {
    let stream;
    const hiRes = { width: { ideal: 1920 }, height: { ideal: 1080 } };
    try {
      const constraints = deviceId
        ? { video: Object.assign({ deviceId: { exact: deviceId } }, hiRes) }
        : { video: Object.assign({ facingMode: { ideal: 'environment' } }, hiRes) };
      stream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch (e) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      } catch (e2) {
        onError(e2);
        return { stop: () => {} };
      }
    }
    videoEl.srcObject = stream;
    await videoEl.play();
    try {
      const track = stream.getVideoTracks()[0];
      const caps = track.getCapabilities ? track.getCapabilities() : {};
      if (caps.focusMode && caps.focusMode.includes('continuous')) {
        await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
      }
    } catch (e) {
      // Not all cameras/browsers support manual focus control — ignore.
    }
    const ctx = canvasEl.getContext('2d', { willReadFrequently: true });
    let running = true;

    function tick() {
      if (!running) return;
      if (videoEl.readyState === videoEl.HAVE_ENOUGH_DATA) {
        canvasEl.width = videoEl.videoWidth;
        canvasEl.height = videoEl.videoHeight;
        ctx.drawImage(videoEl, 0, 0, canvasEl.width, canvasEl.height);
        const imageData = ctx.getImageData(0, 0, canvasEl.width, canvasEl.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (code && code.data) {
          onResult(code.data);
        }
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    return {
      stop: () => {
        running = false;
        stream.getTracks().forEach((t) => t.stop());
      },
    };
  }

  return { renderTo, listCameras, pickDefaultDeviceId, startScanner };
})();
