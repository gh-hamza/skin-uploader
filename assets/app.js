(function () {
  'use strict';

  const API_URL = 'https://api.mineskin.org/generate/upload';
  const KEY_STORAGE = 'skinUploader.apiKey';
  const HISTORY_STORAGE = 'skinUploader.history';
  const HISTORY_MAX = 15;

  const $ = (id) => document.getElementById(id);
  const dropzone = $('dropzone');
  const fileInput = $('fileInput');
  const previews = $('previews');
  const preview = $('preview');
  const render = $('render');
  const dropTitle = $('dropTitle');
  const dropSub = $('dropSub');
  const autoVariant = $('autoVariant');
  const skinName = $('skinName');
  const apiKey = $('apiKey');
  const uploadBtn = $('uploadBtn');
  const status = $('status');
  const result = $('result');
  const textureValue = $('textureValue');
  const signatureValue = $('signatureValue');
  const yamlSnippet = $('yamlSnippet');
  const mineskinLink = $('mineskinLink');
  const historySection = $('historySection');
  const historyList = $('historyList');

  let selectedFile = null;
  let selectedImage = null;

  // ---------- Helpers ----------
  function setStatus(text, kind) {
    status.textContent = text;
    status.className = kind || '';
  }

  function yamlFor(value, signature) {
    return '    skin:\n      texture: "' + value + '"\n      signature: "' + signature + '"';
  }

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Bild konnte nicht gelesen werden.'));
      img.src = URL.createObjectURL(file);
    });
  }

  function pixelData(img) {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return ctx.getImageData(0, 0, img.width, img.height);
  }

  // Slim skins leave the outer column of the right arm (x 54-55, y 20-31) transparent.
  function detectSlim(img) {
    if (img.height !== 64) return false;
    const data = pixelData(img).data;
    for (let y = 20; y < 32; y++) {
      for (let x = 54; x < 56; x++) {
        if (data[(y * 64 + x) * 4 + 3] !== 0) return false;
      }
    }
    return true;
  }

  // ---------- Front-view render ----------
  function drawPart(ctx, img, sx, sy, w, h, dx, dy, mirror) {
    if (mirror) {
      ctx.save();
      ctx.translate(dx + w, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(img, sx, sy, w, h, 0, 0, w, h);
      ctx.restore();
    } else {
      ctx.drawImage(img, sx, sy, w, h, dx, dy, w, h);
    }
  }

  function renderFront(img, slim) {
    const ctx = render.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 16, 32);
    const modern = img.height === 64;
    const aw = slim ? 3 : 4;
    const ax = 4 - aw;

    // Base layer
    drawPart(ctx, img, 8, 8, 8, 8, 4, 0);                       // head
    drawPart(ctx, img, 20, 20, 8, 12, 4, 8);                    // body
    drawPart(ctx, img, 44, 20, aw, 12, ax, 8);                  // right arm
    drawPart(ctx, img, 4, 20, 4, 12, 4, 20);                    // right leg
    if (modern) {
      drawPart(ctx, img, 36, 52, aw, 12, 12, 8);                // left arm
      drawPart(ctx, img, 20, 52, 4, 12, 8, 20);                 // left leg
    } else {
      drawPart(ctx, img, 44, 20, aw, 12, 12, 8, true);
      drawPart(ctx, img, 4, 20, 4, 12, 8, 20, true);
    }

    // Overlay layer
    drawPart(ctx, img, 40, 8, 8, 8, 4, 0);
    if (modern) {
      drawPart(ctx, img, 20, 36, 8, 12, 4, 8);
      drawPart(ctx, img, 44, 36, aw, 12, ax, 8);
      drawPart(ctx, img, 52, 52, aw, 12, 12, 8);
      drawPart(ctx, img, 4, 36, 4, 12, 4, 20);
      drawPart(ctx, img, 4, 52, 4, 12, 8, 20);
    }
  }

  function headThumb(img) {
    const c = document.createElement('canvas');
    c.width = 8; c.height = 8;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 8, 8);
    ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 8, 8);
    return c.toDataURL('image/png');
  }

  function currentVariant() {
    return document.querySelector('input[name="variant"]:checked').value;
  }

  // ---------- File selection ----------
  async function selectFile(file) {
    if (!file || file.type !== 'image/png') {
      setStatus('Bitte eine PNG-Datei auswählen.', 'err');
      return;
    }
    let img;
    try {
      img = await loadImage(file);
    } catch (e) {
      setStatus(e.message, 'err');
      return;
    }
    if (img.width !== 64 || (img.height !== 64 && img.height !== 32)) {
      setStatus('Ungültige Größe ' + img.width + '×' + img.height + ' – Skins müssen 64×64 oder 64×32 Pixel groß sein.', 'err');
      return;
    }

    selectedFile = file;
    selectedImage = img;
    preview.src = img.src;
    previews.hidden = false;
    dropTitle.textContent = file.name;
    dropSub.textContent = img.width + '×' + img.height + ' · ' + (file.size / 1024).toFixed(1) + ' KB · klicken zum Ändern';

    const slim = detectSlim(img);
    document.querySelector('input[name="variant"][value="' + (slim ? 'slim' : 'classic') + '"]').checked = true;
    autoVariant.textContent = 'automatisch erkannt';
    renderFront(img, slim);

    if (!skinName.value) skinName.value = file.name.replace(/\.png$/i, '').slice(0, 20);

    uploadBtn.disabled = false;
    result.hidden = true;
    setStatus('');
  }

  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
  });
  fileInput.addEventListener('change', (e) => selectFile(e.target.files[0]));

  ['dragenter', 'dragover'].forEach((name) => dropzone.addEventListener(name, (e) => {
    e.preventDefault();
    dropzone.classList.add('drag');
  }));
  ['dragleave', 'drop'].forEach((name) => dropzone.addEventListener(name, (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag');
  }));
  dropzone.addEventListener('drop', (e) => selectFile(e.dataTransfer.files[0]));

  document.addEventListener('paste', (e) => {
    const item = Array.from(e.clipboardData.items).find((i) => i.type === 'image/png');
    if (item) selectFile(item.getAsFile());
  });

  document.querySelectorAll('input[name="variant"]').forEach((r) => r.addEventListener('change', () => {
    autoVariant.textContent = '';
    if (selectedImage) renderFront(selectedImage, currentVariant() === 'slim');
  }));

  // ---------- API key ----------
  apiKey.value = localStorage.getItem(KEY_STORAGE) || '';
  apiKey.addEventListener('change', () => {
    const v = apiKey.value.trim();
    if (v) localStorage.setItem(KEY_STORAGE, v); else localStorage.removeItem(KEY_STORAGE);
  });
  $('clearKey').addEventListener('click', () => {
    apiKey.value = '';
    localStorage.removeItem(KEY_STORAGE);
  });

  // ---------- Upload ----------
  function showResult(value, signature, url) {
    textureValue.value = value;
    signatureValue.value = signature;
    yamlSnippet.value = yamlFor(value, signature);
    mineskinLink.innerHTML = '';
    if (url) {
      const a = document.createElement('a');
      a.href = url; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = 'Auf MineSkin ansehen';
      mineskinLink.appendChild(a);
    }
    result.hidden = false;
  }

  uploadBtn.addEventListener('click', async () => {
    if (!selectedFile) return;
    const variant = currentVariant();
    const visibility = document.querySelector('input[name="visibility"]:checked').value;
    const name = skinName.value.trim();

    uploadBtn.disabled = true;
    result.hidden = true;
    setStatus('Lädt hoch, bitte warten (bei Rate-Limits bis zu ~10 s)…');

    const formData = new FormData();
    formData.append('file', selectedFile, selectedFile.name);
    formData.append('variant', variant);
    formData.append('visibility', visibility);
    if (name) formData.append('name', name);

    const headers = {};
    const key = apiKey.value.trim();
    if (key) headers.Authorization = 'Bearer ' + key;

    try {
      const response = await fetch(API_URL, { method: 'POST', body: formData, headers });
      let json = {};
      try { json = await response.json(); } catch (_) { /* non-JSON error */ }

      if (!response.ok || json.success === false || !json.data) {
        let message = json.error || json.message;
        if (response.status === 429 || json.errorCode === 'rate_limit') {
          const wait = json.nextRequest ? Math.max(0, Math.ceil(json.nextRequest - Date.now() / 1000)) : null;
          message = 'Rate-Limit erreicht' + (wait ? ' – in ' + wait + ' s erneut versuchen.' : ' – kurz warten und erneut versuchen.');
        }
        setStatus('Fehlgeschlagen: ' + (message || 'HTTP ' + response.status), 'err');
        return;
      }

      const texture = json.data.texture;
      const url = json.id ? 'https://mineskin.org/' + json.id : (json.uuid ? 'https://mineskin.org/skins/' + json.uuid : null);
      showResult(texture.value, texture.signature, url);
      addHistory({
        name: name || selectedFile.name,
        variant,
        date: Date.now(),
        value: texture.value,
        signature: texture.signature,
        url,
        thumb: headThumb(selectedImage)
      });
      setStatus('Erfolgreich hochgeladen.', 'ok');
    } catch (err) {
      setStatus('Netzwerkfehler: ' + err.message, 'err');
    } finally {
      uploadBtn.disabled = false;
    }
  });

  // ---------- Copy ----------
  document.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = $(btn.dataset.target);
      try {
        await navigator.clipboard.writeText(target.value);
      } catch (_) {
        target.select();
        document.execCommand('copy');
      }
      const original = btn.textContent;
      btn.textContent = 'Kopiert!';
      setTimeout(() => (btn.textContent = original), 1200);
    });
  });

  // ---------- History ----------
  function readHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_STORAGE)) || []; } catch (_) { return []; }
  }

  function writeHistory(list) {
    localStorage.setItem(HISTORY_STORAGE, JSON.stringify(list.slice(0, HISTORY_MAX)));
  }

  function addHistory(entry) {
    const list = readHistory();
    list.unshift(entry);
    writeHistory(list);
    renderHistory();
  }

  function renderHistory() {
    const list = readHistory();
    historySection.hidden = list.length === 0;
    historyList.innerHTML = '';
    list.forEach((entry, i) => {
      const li = document.createElement('li');
      const img = document.createElement('img');
      img.src = entry.thumb; img.alt = '';
      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent = entry.name;
      const sub = document.createElement('span');
      sub.textContent = new Date(entry.date).toLocaleString('de-DE') + ' · ' + (entry.variant === 'slim' ? 'Slim' : 'Classic');
      meta.appendChild(sub);
      const show = document.createElement('button');
      show.className = 'secondary small-btn';
      show.textContent = 'Anzeigen';
      show.addEventListener('click', () => {
        showResult(entry.value, entry.signature, entry.url);
        setStatus('Aus dem Verlauf geladen: ' + entry.name, 'ok');
        result.scrollIntoView({ behavior: 'smooth' });
      });
      const del = document.createElement('button');
      del.className = 'secondary small-btn';
      del.textContent = '✕';
      del.title = 'Entfernen';
      del.addEventListener('click', () => {
        const l = readHistory();
        l.splice(i, 1);
        writeHistory(l);
        renderHistory();
      });
      li.append(img, meta, show, del);
      historyList.appendChild(li);
    });
  }

  $('clearHistory').addEventListener('click', () => {
    localStorage.removeItem(HISTORY_STORAGE);
    renderHistory();
  });

  renderHistory();
})();
