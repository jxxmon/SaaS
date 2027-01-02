(() => {
  'use strict';

  const core = globalThis.Smartstore;
  const byId = (id) => document.getElementById(id);
  const state = {
    photos: [], workbook: null, workbookName: '', sheet: null, plan: null,
    thumbnails: new Map(), filter: 'all', busy: false, downloadUrl: null,
  };
  const template = '\uFEFFSKU,사진 파일명\r\nCUP-001,mug-blue.jpg\r\nBAG-002,BAG-002_front.jpg\r\n';
  const busyControls = [
    ...['load-example', 'choose-photos', 'choose-workbook', 'clear-photos', 'clear-workbook', 'sheet-select', 'sku-select', 'photo-column-select'].map(byId),
    ...document.querySelectorAll('input[name="fit"]'),
  ];

  function saveFile(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function showError(message = '') {
    byId('file-error').textContent = message;
    byId('file-error').hidden = !message;
  }

  function showStatus(message = '', error = false) {
    byId('export-status').hidden = !message;
    byId('export-status').classList.toggle('error', error);
    byId('status-message').textContent = message;
  }

  function setBusy(busy) {
    state.busy = busy;
    busyControls.forEach((element) => { element.disabled = busy; });
    document.querySelector('.results').setAttribute('aria-busy', String(busy));
    const ready = state.plan?.ready.length ?? 0;
    const prepareButton = byId('prepare-zip');
    prepareButton.hidden = Boolean(state.downloadUrl);
    prepareButton.disabled = busy || !ready;
    byId('download-zip').hidden = !state.downloadUrl;
    byId('prepare-label').textContent = busy && !byId('export-progress').hidden ? 'ZIP 준비 중…' : (ready ? `ZIP 만들기 (${ready}장)` : 'ZIP 만들기');
  }

  function clearDownload() {
    if (!state.downloadUrl) return;
    const link = byId('download-zip');
    link.hidden = true;
    link.removeAttribute('href');
    URL.revokeObjectURL(state.downloadUrl);
    state.downloadUrl = null;
  }

  function currentFit() {
    return document.querySelector('input[name="fit"]:checked').value;
  }

  function refreshInputs() {
    const photos = state.photos.length;
    const workbook = state.workbookName;
    byId('photos-zone').classList.toggle('has-file', photos > 0);
    byId('workbook-zone').classList.toggle('has-file', Boolean(workbook));
    byId('photos-summary').textContent = photos ? `사진 ${photos}장 선택됨` : 'JPG, PNG, WebP · 여러 장 가능';
    byId('workbook-summary').textContent = workbook || 'XLSX, XLS, CSV · 첫 행은 열 제목';
    byId('workbook-summary').title = workbook;
    byId('photos-action').textContent = photos ? '사진 추가' : '사진 선택';
    byId('workbook-action').textContent = workbook ? '엑셀 교체' : '엑셀 선택';
    byId('clear-photos').hidden = !photos;
    byId('clear-workbook').hidden = !workbook;
    byId('column-controls').hidden = !workbook;
    byId('file-tip').hidden = Boolean(workbook);
  }

  function setSelect(select, options) {
    select.replaceChildren(...options.map(([value, label]) => new Option(label, value)));
  }

  function refreshSheet() {
    const workbook = state.workbook;
    if (!workbook) return;
    state.sheet = null;
    showError();
    try {
      state.sheet = core.readSheet(workbook, byId('sheet-select').value);
    } catch (error) {
      showError(error.message);
    }
    const columns = (state.sheet?.columns ?? []).map(({ index, title, letter }) => [index, `${title} (${letter}열)`]);
    setSelect(byId('sku-select'), [[-1, 'SKU 열 선택'], ...columns]);
    setSelect(byId('photo-column-select'), [[-1, '사진 이름에서 SKU 찾기'], ...columns]);
    byId('sku-select').value = String(state.sheet?.skuColumn ?? -1);
    byId('photo-column-select').value = String(state.sheet?.photoColumn ?? -1);
  }

  async function loadWorkbook(file) {
    if (!file || state.busy) return;
    if (!core.validWorkbook.test(file.name) || !file.size || file.size > 10 * 1024 * 1024) {
      showError('10 MB 이하의 XLSX, XLS 또는 CSV 파일을 선택해 주세요.');
      return;
    }
    setBusy(true);
    try {
      const workbook = core.readWorkbook(await file.arrayBuffer(), file.name);
      if (!workbook.SheetNames.length) throw Error('워크시트 없음');
      state.workbook = workbook;
      state.workbookName = file.name;
      setSelect(byId('sheet-select'), workbook.SheetNames.map((name) => [name, name]));
      byId('sheet-control').hidden = workbook.SheetNames.length < 2;
      refreshInputs();
      refreshSheet();
      rebuildPlan();
    } catch {
      showError(`엑셀 파일을 읽을 수 없습니다. ${file.name}의 형식과 열기 암호 설정을 확인해 주세요.`);
    } finally {
      setBusy(false);
    }
  }

  function clearThumbnails() {
    state.thumbnails.forEach((url) => URL.revokeObjectURL(url));
    state.thumbnails.clear();
  }

  function addPhotos(files) {
    if (state.busy || !files.length) return;
    const identity = (file) => JSON.stringify([file.name, file.size, file.lastModified, file.webkitRelativePath]);
    const existing = new Set(state.photos.map(identity));
    let excess = 0;
    for (const file of files) {
      const id = identity(file);
      if (existing.has(id)) continue;
      if (state.photos.length >= core.maxPhotos) {
        excess++;
        continue;
      }
      existing.add(id);
      state.photos.push(file);
    }
    showError(excess ? `한 번에 사진 ${core.maxPhotos}장까지 처리할 수 있어 ${excess}장은 추가되지 않았습니다.` : '');
    refreshInputs();
    rebuildPlan();
  }

  function rebuildPlan() {
    const sku = Number(byId('sku-select').value || -1);
    const photo = Number(byId('photo-column-select').value || -1);
    state.plan = null;
    state.filter = 'all';
    clearDownload();
    showStatus();

    if (state.sheet && state.photos.length && sku >= 0 && sku !== photo) {
      state.plan = core.createPlan(state.sheet, sku, photo, state.photos);
    }
    updateResults();
  }

  function getThumbnail(file) {
    if (!state.thumbnails.has(file)) state.thumbnails.set(file, URL.createObjectURL(file));
    return state.thumbnails.get(file);
  }

  function makeRow(item) {
    const row = document.createElement('tr');
    const original = row.insertCell();
    const name = item.file?.name ?? item.subject ?? '—';
    const title = document.createElement('span');
    title.textContent = name;
    const fileCell = document.createElement('div');
    fileCell.className = 'file-cell';
    original.append(fileCell);
    if (item.file && !item.reason) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'thumb';
      button.setAttribute('aria-label', `${name} 미리보기`);
      const image = document.createElement('img');
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.src = getThumbnail(item.file);
      button.addEventListener('click', () => {
        const preview = byId('preview-image');
        preview.alt = name;
        preview.src = image.src;
        preview.classList.toggle('cover', currentFit() === 'cover');
        byId('preview-caption').textContent = item.name;
        byId('photo-preview').showModal();
      });
      button.append(image);
      fileCell.append(button);
    }
    fileCell.append(title);
    row.insertCell().textContent = item.sku ?? '—';
    const output = document.createElement('code');
    output.textContent = item.name ?? '—';
    row.insertCell().append(output);
    const status = row.insertCell();
    const badge = document.createElement('span');
    badge.className = item.reason ? 'status-pill issue' : 'status-pill';
    badge.textContent = item.reason ? '확인 필요' : '준비 완료';
    status.append(badge);
    if (item.reason) {
      const reason = document.createElement('span');
      reason.className = 'row-note';
      reason.textContent = item.reason;
      status.append(reason);
    }
    return row;
  }

  function updateResults() {
    const ready = state.plan?.ready ?? [];
    const issues = state.plan?.issues ?? [];
    const total = ready.length + issues.length;
    const items = state.filter === 'ready' ? ready : (state.filter === 'issue' ? issues : [...ready, ...issues]);
    const sku = byId('sku-select').value;
    const photo = byId('photo-column-select').value;
    let caption = '사진과 엑셀을 추가하면 여기에서 확인할 수 있어요.';
    let empty = '아직 매칭할 파일이 없어요';

    if (state.plan) {
      caption = `준비된 사진 ${ready.length}장${issues.length ? ` · 확인 필요 ${issues.length}건은 ZIP에서 제외` : ''}`;
      empty = total ? '이 상태에 해당하는 결과가 없어요' : '엑셀에서 SKU가 들어 있는 데이터 행을 확인해 주세요';
    } else if (state.sheet && sku === '-1') {
      empty = '엑셀의 SKU 열을 선택해 주세요';
    } else if (state.sheet && sku === photo) {
      empty = 'SKU 열과 사진 파일명 열을 다르게 선택해 주세요';
    } else if (state.photos.length && !state.workbook) {
      empty = 'SKU가 담긴 엑셀을 추가해 주세요';
    } else if (state.sheet && !state.photos.length) {
      empty = '변환할 상품 사진을 추가해 주세요';
    }

    byId('results-caption').textContent = caption;
    byId('empty-copy').textContent = empty;
    byId('empty-state').hidden = items.length > 0;
    byId('result-filters').hidden = !total;
    byId('table-wrap').hidden = !items.length;
    byId('count-all').textContent = total;
    byId('count-ready').textContent = ready.length;
    byId('count-issue').textContent = issues.length;
    byId('result-rows').replaceChildren(...items.map(makeRow));
    document.querySelectorAll('.result-filter').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.filter === state.filter));
    });
    setBusy(state.busy);
  }

  async function prepareZip() {
    if (state.busy || !state.plan?.ready.length) return;
    const plan = state.plan;
    const fit = currentFit();
    const failures = [];
    const entries = Object.create(null);
    const progress = byId('export-progress');
    const downloadLink = byId('download-zip');
    const focusDownload = document.activeElement === byId('prepare-zip');
    progress.hidden = false;
    progress.max = plan.ready.length;
    progress.value = 0;
    setBusy(true);

    try {
      for (const item of plan.ready) {
        showStatus(`사진 변환 중 (${progress.value + 1}/${progress.max})`);
        try {
          entries[item.name] = await core.renderJpeg(item.file, fit);
        } catch (error) {
          failures.push({ ...item, name: undefined, reason: error.message });
        }
        progress.value++;
      }

      if (failures.length) {
        const failedFiles = new Set(failures.map(({ file }) => file));
        state.plan = { ready: plan.ready.filter(({ file }) => !failedFiles.has(file)), issues: [...plan.issues, ...failures] };
        updateResults();
      }

      const count = Object.keys(entries).length;
      if (!count) {
        showStatus('변환된 이미지가 없습니다. 확인 필요 항목을 확인해 주세요.', true);
        return;
      }

      const zip = fflate.zipSync(entries, { level: 0 });
      const date = new Intl.DateTimeFormat('sv-SE').format(new Date());
      // Keep the link available so saving starts from a fresh user click after conversion.
      state.downloadUrl = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
      downloadLink.href = state.downloadUrl;
      downloadLink.download = `smartstore-images-${date}.zip`;
      byId('download-label').textContent = `ZIP 다운로드 (${count}장)`;
      showStatus(`${count}장 ZIP을 만들었어요. ZIP 다운로드를 눌러 저장하세요.${failures.length ? ` 변환에 실패한 ${failures.length}장은 제외했습니다.` : ''}`);
    } catch {
      showStatus('ZIP을 만들 수 없습니다. 사진을 나누어 다시 시도해 주세요.', true);
    } finally {
      progress.hidden = true;
      setBusy(false);
      if (focusDownload && state.downloadUrl) downloadLink.focus();
    }
  }

  function connectPicker(type, accept) {
    const input = byId(`${type}-input`);
    const zone = byId(`${type}-zone`);
    byId(`choose-${type}`).addEventListener('click', () => input.click());
    input.addEventListener('change', () => {
      const files = [...input.files];
      input.value = '';
      if (files.length) accept(files);
    });
    zone.addEventListener('dragover', (event) => {
      event.preventDefault();
      if (!state.busy) zone.classList.add('is-dragover');
    });
    zone.addEventListener('dragleave', (event) => {
      if (!zone.contains(event.relatedTarget)) zone.classList.remove('is-dragover');
    });
    zone.addEventListener('drop', (event) => {
      event.preventDefault();
      zone.classList.remove('is-dragover');
      const files = [...event.dataTransfer.files];
      if (!state.busy && files.length) accept(files);
    });
  }

  connectPicker('photos', addPhotos);
  connectPicker('workbook', (files) => {
    if (files.length === 1) loadWorkbook(files[0]);
    else showError('SKU 엑셀은 한 번에 파일 한 개를 선택해 주세요.');
  });
  byId('clear-photos').addEventListener('click', () => {
    state.photos = [];
    clearThumbnails();
    showError();
    refreshInputs();
    rebuildPlan();
    byId('choose-photos').focus();
  });
  byId('clear-workbook').addEventListener('click', () => {
    state.workbook = state.sheet = null;
    state.workbookName = '';
    showError();
    refreshInputs();
    rebuildPlan();
    byId('choose-workbook').focus();
  });
  byId('sheet-select').addEventListener('change', () => { refreshSheet(); rebuildPlan(); });
  byId('sku-select').addEventListener('change', rebuildPlan);
  byId('photo-column-select').addEventListener('change', rebuildPlan);
  byId('open-guide').addEventListener('click', () => byId('guide').showModal());
  byId('download-template').addEventListener('click', () => saveFile(new Blob([template], { type: 'text/csv;charset=utf-8' }), 'smartstore-sku-template.csv'));
  byId('prepare-zip').addEventListener('click', prepareZip);
  document.querySelectorAll('input[name="fit"]').forEach((input) => {
    input.addEventListener('change', () => {
      byId('fit-tip').textContent = currentFit() === 'contain' ? '상품이 잘리지 않도록 흰색 여백을 넣습니다.' : '가운데를 기준으로 잘라 정사각형을 채웁니다.';
      clearDownload();
      showStatus();
      setBusy(state.busy);
    });
  });
  document.querySelectorAll('.result-filter').forEach((button) => {
    button.addEventListener('click', () => { state.filter = button.dataset.filter; updateResults(); });
  });

  byId('load-example').addEventListener('click', () => {
    if (!globalThis.smartstoreDemoImage) {
      showError('예제 사진을 찾을 수 없습니다. 상품 사진과 엑셀을 직접 선택해 주세요.');
      return;
    }
    const bytes = Uint8Array.from(atob(globalThis.smartstoreDemoImage), (char) => char.charCodeAt(0));
    state.photos = [];
    clearThumbnails();
    addPhotos([new File([bytes], 'mug-blue.jpg', { type: 'image/jpeg' })]);
    loadWorkbook(new File([template], '예제-SKU.csv', { type: 'text/csv' }));
  });
})();
