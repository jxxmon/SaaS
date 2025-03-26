(() => {
  'use strict';

  const imageSize = 1000;
  const maxPhotos = 300;
  const maxRows = 10000;
  const maxPhotoBytes = 30 * 1024 * 1024;
  const validPhoto = /\.(jpe?g|png|webp)$/i;
  const validWorkbook = /\.(xlsx|xls|csv)$/i;
  const filenameOrder = new Intl.Collator('ko', { numeric: true });

  const key = (value) => value.normalize('NFC').trim().toLowerCase();
  const headerKey = (value) => key(value).replace(/[\s_\-()]/g, '');
  const stem = (name) => name.replace(/\.[^.]+$/, '');
  const baseName = (name) => name.trim().split(/[\\/]/).pop();

  function readWorkbook(buffer, filename) {
    const isCsv = /\.csv$/i.test(filename);
    if (!isCsv) return XLSX.read(buffer, { sheetRows: maxRows + 2 });

    let contents;
    try {
      contents = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch {
      contents = new TextDecoder('euc-kr').decode(buffer);
    }
    return XLSX.read(contents, { type: 'string', raw: true, FS: ',', sheetRows: maxRows + 2 });
  }

  function cellText(cell) {
    if (!cell || (cell.t !== 's' && cell.t !== 'n' && cell.t !== 'str')) return '';
    const displayed = cell.t === 'n' ? XLSX.utils.format_cell(cell) : '';
    return (cell.t === 'n' && /^0\d+$/.test(displayed) ? displayed : String(cell.v ?? '')).trim();
  }

  function readSheet(workbook, sheetName) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet?.['!ref']) throw Error('워크시트에 데이터가 없습니다.');
    const range = XLSX.utils.decode_range(sheet['!ref']);
    if (range.e.r - range.s.r > maxRows) throw Error(`워크시트는 제목 아래 ${maxRows.toLocaleString('ko-KR')}행까지 처리할 수 있습니다.`);
    if (range.e.c - range.s.c >= 200) throw Error('워크시트는 200열까지 처리할 수 있습니다.');

    const columns = [];
    for (let index = range.s.c; index <= range.e.c; index++) {
      const letter = XLSX.utils.encode_col(index);
      const title = cellText(sheet[`${letter}${range.s.r + 1}`]);
      if (title) columns.push({ index, title, letter });
    }
    if (!columns.length || range.e.r === range.s.r) throw Error('제목 행과 그 아래에 있는 SKU 데이터를 확인해 주세요.');

    const detectColumn = (names) => columns.find(({ title }) => names.includes(headerKey(title)))?.index ?? -1;
    return {
      sheet, range, columns,
      skuColumn: detectColumn(['sku', 'skucode', 'sku코드', '상품코드', '판매자상품코드', '관리코드', '판매자관리코드', '옵션관리코드', '상품sku']),
      photoColumn: detectColumn(['사진파일명', '사진', '원본파일명', '파일명', '이미지파일명', '이미지', 'imagefilename', 'filename', 'photo', 'image']),
    };
  }

  function readSkuRows(data, skuColumn, photoColumn) {
    const groups = new Map();
    const issues = [];
    if (skuColumn < 0) return { groups, issues };
    const { sheet, range, columns } = data;
    for (let index = range.s.r + 1; index <= range.e.r; index++) {
      const get = (column) => cellText(sheet[XLSX.utils.encode_cell({ r: index, c: column })]);
      const sku = get(skuColumn);
      if (!sku) {
        if (columns.some(({ index: column }) => get(column))) {
          issues.push({ subject: `엑셀 ${index + 1}행`, reason: 'SKU가 비어 있습니다.' });
        }
        continue;
      }
      const code = key(sku);
      if (!groups.has(code)) groups.set(code, { sku, refs: [], files: [] });
      if (photoColumn >= 0) {
        const references = get(photoColumn).split(/[\r\n;]+/).map(baseName).filter(Boolean);
        groups.get(code).refs.push(...references);
      }
    }
    return { groups, issues };
  }

  function addIndex(index, name, file) {
    if (!index.has(name)) index.set(name, []);
    index.get(name).push(file);
  }

  function inferSku(file, groups) {
    const name = key(stem(file.name));
    if (groups.has(name)) return name;
    for (let i = name.length - 1; i > 0; i--) {
      if (/[_.\-\s]/.test(name[i]) && groups.has(name.slice(0, i))) return name.slice(0, i);
    }
    return undefined;
  }

  function safeSku(sku) {
    const sanitized = sku.normalize('NFC').replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_').replace(/^[.\s]+|[.\s]+$/g, '');
    let result = '';
    const encoder = new TextEncoder();
    for (const char of sanitized) {
      if (encoder.encode(result + char).length > 150) break;
      result += char;
    }
    return result || 'SKU';
  }

  function createPlan(data, skuColumn, photoColumn, photos) {
    const { groups, issues } = readSkuRows(data, skuColumn, photoColumn);
    const byName = new Map();
    const byStem = new Map();
    const blocked = new Set();
    const claimed = new Map();

    for (const file of photos) {
      if (!validPhoto.test(file.name) || !file.size || file.size > maxPhotoBytes) {
        const reason = !validPhoto.test(file.name) ? 'JPG, PNG, WebP 형식만 지원합니다.' : '빈 파일이거나 30 MB를 초과합니다.';
        issues.push({ file, reason });
        blocked.add(file);
      }
      addIndex(byName, key(file.name), file);
      addIndex(byStem, key(stem(file.name)), file);
    }
    for (const matches of byName.values()) {
      if (matches.length < 2) continue;
      for (const file of matches) {
        if (!blocked.has(file)) issues.push({ file, reason: '같은 이름의 원본이 있습니다. 사진 이름을 구분해 주세요.' });
        blocked.add(file);
      }
    }

    for (const [code, group] of groups) {
      for (const reference of new Map(group.refs.map((ref) => [key(ref), ref])).values()) {
        const matches = byName.get(key(reference)) ?? (validPhoto.test(reference) ? [] : (byStem.get(key(reference)) ?? []));
        if (matches.length !== 1 || blocked.has(matches[0])) {
          issues.push({ subject: reference, sku: group.sku, reason: matches.length ? '참조한 원본이 중복되었거나 사용할 수 없습니다.' : '엑셀에 지정된 사진을 찾을 수 없습니다.' });
          if (matches.length > 1) matches.forEach((file) => blocked.add(file));
          continue;
        }
        const file = matches[0];
        if (!claimed.has(file)) claimed.set(file, new Set());
        claimed.get(file).add(code);
      }
    }

    for (const [file, codes] of claimed) {
      if (blocked.has(file)) continue;
      if (codes.size > 1) {
        issues.push({ file, reason: '엑셀에서 같은 사진을 여러 SKU에 지정했습니다.' });
        blocked.add(file);
        continue;
      }
      const code = codes.values().next().value;
      groups.get(code).files.push(file);
    }

    const unclaimed = photos.filter((file) => !blocked.has(file) && !claimed.has(file));
    unclaimed.sort((a, b) => filenameOrder.compare(a.name, b.name));
    for (const file of unclaimed) {
      const code = inferSku(file, groups);
      const group = groups.get(code);
      if (!group || group.refs.length) issues.push({ file, reason: '사진과 연결할 SKU를 찾을 수 없습니다.' });
      else group.files.push(file);
    }

    const names = new Map();
    for (const group of groups.values()) {
      if (!group.files.length && !group.refs.length) issues.push({ sku: group.sku, reason: '연결된 사진이 없습니다.' });
      if (group.files.length) addIndex(names, key(safeSku(group.sku)), group);
    }

    const ready = [];
    for (const groupsWithSameName of names.values()) {
      for (const group of groupsWithSameName) {
        if (groupsWithSameName.length > 1) {
          for (const file of group.files) issues.push({ file, sku: group.sku, reason: '결과 파일명이 다른 SKU와 겹칩니다.' });
          continue;
        }
        const filenameSku = safeSku(group.sku);
        group.files.forEach((file, index) => {
          const number = String(index + 1).padStart(2, '0');
          ready.push({ file, sku: group.sku, name: `${filenameSku}_${number}.jpg` });
        });
      }
    }
    return { ready, issues };
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(Error('이미지를 열 수 없습니다. 파일 형식과 손상 여부를 확인해 주세요.'));
      image.src = url;
    });
  }

  async function renderJpeg(file, fit) {
    const url = URL.createObjectURL(file);
    try {
      const image = await loadImage(url);
      if (image.naturalWidth * image.naturalHeight > 64_000_000) throw Error('6400만 화소를 초과합니다. 원본 크기를 줄여 주세요.');
      const scale = Math[fit === 'cover' ? 'max' : 'min'](imageSize / image.naturalWidth, imageSize / image.naturalHeight);
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = imageSize;
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw Error('이 브라우저에서 이미지 변환을 시작할 수 없습니다.');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, imageSize, imageSize);
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, (imageSize - width) / 2, (imageSize - height) / 2, width, height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      if (blob?.type !== 'image/jpeg') throw Error('JPG로 변환할 수 없습니다.');
      canvas.width = canvas.height = 0;
      return new Uint8Array(await blob.arrayBuffer());
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  globalThis.Smartstore = { maxPhotos, validWorkbook, readWorkbook, readSheet, createPlan, renderJpeg };
})();
