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
    const midRes = { width: { ideal: 1280 }, height: { ideal: 720 } };
    try {
      const constraints = deviceId
        ? { video: Object.assign({ deviceId: { exact: deviceId } }, midRes) }
        : { video: Object.assign({ facingMode: { ideal: 'environment' } }, midRes) };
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

    // Some cameras accept a resolution request but then never deliver real
    // frames (videoWidth stays 0). If that happens, drop the request and
    // retry with whatever the camera's own default is.
    await new Promise((r) => setTimeout(r, 800));
    if (videoEl.videoWidth === 0) {
      stream.getTracks().forEach((t) => t.stop());
      try {
        stream = await navigator.mediaDevices.getUserMedia(
          deviceId ? { video: { deviceId: { exact: deviceId } } } : { video: true }
        );
        videoEl.srcObject = stream;
        await videoEl.play();
      } catch (e2) {
        onError(e2);
        return { stop: () => {} };
      }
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
