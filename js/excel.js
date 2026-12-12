/* ============================================================================
   DAINAM GAMES 2026 — LIÊN QUÂN MOBILE — OFFLINE EXCEL (.XLSX / .CSV) ENGINE
   Zero-dependency Browser .xlsx Unzipper + Smart Header-Aware Roster Parser
   Supports exact 28-column format of data/data.xlsx (Captain + 4 Main + Subs)
   ============================================================================ */

let PENDING_IMPORT_TEAMS = [];
let PENDING_IMPORT_SOURCE = '';

/* ==================== 1. TEXT & INGAME-UID CLEANERS ==================== */
function cleanCellText(val) {
  let txt = String(val == null ? '' : val)
    .replace(/[\u2800\u200B-\u200D\uFEFF\u00A0]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (/^\d+(\.\d+)?[Ee]\+?\d+$/.test(txt)) {
    const num = Number(txt);
    if (Number.isFinite(num)) txt = num.toFixed(0);
  }
  return txt;
}

function splitIngameAndUid(raw) {
  const txt = cleanCellText(raw);
  if (!txt) return { ign: '', uid: '' };
  // Match trailing separator (-, –, —, |, /) followed by 7..20 digit AoV UID
  const m = txt.match(/^(.*?)[\s]*[-–—|\/][\s]*(\d{7,20})$/);
  if (m) {
    return { ign: cleanCellText(m[1]), uid: m[2] };
  }
  // Fallback: trailing whitespace + 10..20 digit UID
  const m2 = txt.match(/^(.*?)\s+(\d{10,20})$/);
  if (m2) {
    return { ign: cleanCellText(m2[1]), uid: m2[2] };
  }
  return { ign: txt, uid: '' };
}

function generateAutoTeamTag(teamName, fallbackIdx = 1) {
  const clean = normalizeVN(teamName || '').toUpperCase().replace(/[^A-Z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return 'D' + String(fallbackIdx).padStart(2, '0');
  const spaced = clean.replace(/^([A-Z]+)(\d+)$/, '$1 $2');
  if (spaced.length <= 8) return spaced;
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const numTail = /^\d+$/.test(words[words.length - 1]) ? words.pop() : '';
    const letters = words.map(w => w[0]).join('');
    const tag = numTail ? `${letters} ${numTail}` : letters;
    if (tag.length >= 2 && tag.length <= 8) return tag;
  }
  return clean.replace(/\s+/g, '').slice(0, 6);
}

function colLettersToIndex(letters) {
  let idx = 0;
  const up = String(letters || '').toUpperCase();
  for (let i = 0; i < up.length; i++) {
    idx = idx * 26 + (up.charCodeAt(i) - 64);
  }
  return idx - 1;
}

/* ==================== 2. ZERO-DEPENDENCY BROWSER .XLSX READER ==================== */
async function inflateRawBytes(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Trình duyệt không hỗ trợ giải nén .xlsx trực tiếp. Hãy copy-paste từ Excel hoặc lưu file sang .CSV UTF-8.');
  }
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return await new Response(stream).text();
}

async function readXlsxZipEntries(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  const bytes = new Uint8Array(arrayBuffer);
  const len = bytes.length;

  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  const minPos = Math.max(0, len - 65557);
  for (let i = len - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('File .xlsx không hợp lệ (không tìm thấy cấu trúc ZIP).');

  const cdCount = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');
  const entries = {};

  let ptr = cdOffset;
  for (let i = 0; i < cdCount; i++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);
    const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    // Only extract XML files needed for reading spreadsheet data
    if (name === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/i.test(name)) {
      const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const compBytes = bytes.subarray(dataStart, dataStart + compSize);
      if (method === 0) {
        entries[name] = decoder.decode(compBytes);
      } else if (method === 8) {
        entries[name] = await inflateRawBytes(compBytes);
      }
    }
  }
  return entries;
}

async function parseXlsxBufferToMatrix(arrayBuffer) {
  const entries = await readXlsxZipEntries(arrayBuffer);
  const parser = new DOMParser();

  // 1. Parse Shared Strings Table
  const sharedStrings = [];
  if (entries['xl/sharedStrings.xml']) {
    const sstDoc = parser.parseFromString(entries['xl/sharedStrings.xml'], 'application/xml');
    const siNodes = sstDoc.getElementsByTagName('si');
    for (let i = 0; i < siNodes.length; i++) {
      sharedStrings.push(siNodes[i].textContent || '');
    }
  }

  // 2. Parse every worksheet and pick the sheet containing full member/ingame roster columns if multiple exist
  const sheetKeys = Object.keys(entries)
    .filter(k => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (!sheetKeys.length) throw new Error('Không tìm thấy trang tính (sheet) trong file .xlsx.');

  const parseSheetToMatrix = xmlText => {
    const sheetDoc = parser.parseFromString(xmlText, 'application/xml');
    const rowNodes = sheetDoc.getElementsByTagName('row');
    const mtx = [];
    for (let r = 0; r < rowNodes.length; r++) {
      const rowEl = rowNodes[r];
      const cNodes = rowEl.getElementsByTagName('c');
      const rowArr = [];
      for (let c = 0; c < cNodes.length; c++) {
        const cell = cNodes[c];
        const ref = cell.getAttribute('r') || '';
        const colMatch = ref.match(/^([A-Z]+)/i);
        const colIdx = colMatch ? colLettersToIndex(colMatch[1]) : c;
        const type = cell.getAttribute('t') || '';
        let val = '';
        if (type === 's') {
          const vEl = cell.getElementsByTagName('v')[0];
          const sIdx = vEl ? Number(vEl.textContent) : -1;
          val = (sIdx >= 0 && sIdx < sharedStrings.length) ? sharedStrings[sIdx] : '';
        } else if (type === 'inlineStr') {
          const isEl = cell.getElementsByTagName('is')[0];
          val = isEl ? (isEl.textContent || '') : '';
        } else {
          const vEl = cell.getElementsByTagName('v')[0];
          val = vEl ? (vEl.textContent || '') : '';
        }
        rowArr[colIdx] = cleanCellText(val);
      }
      if (rowArr.some(v => v)) mtx.push(rowArr);
    }
    return mtx;
  };

  let bestMatrix = [];
  let bestScore = -1;
  for (const sk of sheetKeys) {
    const mtx = parseSheetToMatrix(entries[sk]);
    const headText = mtx.slice(0, 4).map(row => row.map(c => normalizeVN(c)).join(' ')).join(' ');
    const maxCols = mtx.reduce((mx, row) => Math.max(mx, row.length), 0);
    let score = maxCols;
    if (headText.includes('thanh vien') || headText.includes('ingame')) score += 200;
    if (headText.includes('doi truong')) score += 50;
    if (score > bestScore) {
      bestScore = score;
      bestMatrix = mtx;
    }
  }
  return bestMatrix;
}

/* ==================== 3. CSV & EXCEL TAB-PASTE PARSERS ==================== */
function parseCsvTextToMatrix(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(cleanCellText(field)); field = ''; }
      else if (ch === '\r') continue;
      else if (ch === '\n') {
        row.push(cleanCellText(field));
        if (row.some(v => v)) rows.push(row);
        row = []; field = '';
      } else field += ch;
    }
  }
  row.push(cleanCellText(field));
  if (row.some(v => v)) rows.push(row);
  return rows;
}

function parsePastedTextToMatrix(text) {
  const lines = String(text || '').split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return [];
  const hasTab = lines.some(l => l.includes('\t'));
  const hasPipe = !hasTab && lines.some(l => l.includes('|'));
  if (!hasTab && !hasPipe && lines.some(l => l.includes(','))) {
    return parseCsvTextToMatrix(text);
  }
  const sep = hasTab ? '\t' : '|';
  return lines.map(l => l.split(sep).map(c => cleanCellText(c)));
}

/* ==================== 4. SMART HEADER-AWARE ROSTER EXTRACTOR ==================== */
function extractTeamsFromMatrix(matrix) {
  if (!Array.isArray(matrix) || !matrix.length) return [];

  // Locate header row (contains "ten doi", "doi truong", or "doi" + "khoa")
  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(8, matrix.length); i++) {
    const norms = (matrix[i] || []).map(c => normalizeVN(c));
    if (norms.some(h => h.includes('ten doi')) || norms.some(h => h.includes('doi truong')) || (norms.includes('doi') && norms.includes('khoa'))) {
      headerRowIdx = i;
      break;
    }
  }

  // MODE A: Full Excel Roster Template (matches data/data.xlsx 28/36 columns & any variations)
  if (headerRowIdx >= 0) {
    const headers = (matrix[headerRowIdx] || []).map(c => normalizeVN(c));
    const maxCols = headers.length;

    let colStt = -1, colTeamName = -1, colTag = -1, colFaculty = -1, colLeader = -1, colLeaderPhone = -1, colPhone = -1;
    const memberBlocks = []; // [{ startCol, endCol, isSub, label }]

    for (let c = 0; c < maxCols; c++) {
      const h = headers[c] || '';
      if (!h) continue;
      if (colStt < 0 && (h === 'stt' || h === 'tt' || h === 'seed')) colStt = c;
      else if (colFaculty < 0 && (h === 'khoa' || h === 'don vi')) colFaculty = c;
      else if (colTeamName < 0 && (h === 'ten doi' || h === 'ten doi tuyen' || h === 'doi tuyen' || h === 'doi')) colTeamName = c;
      else if (colTag < 0 && (h === 'tag' || h === 'ma doi')) colTag = c;
      else if (colLeader < 0 && h === 'lanh doi') colLeader = c;
      else if (colLeaderPhone < 0 && h.includes('lanh doi') && (h.includes('sdt') || h.includes('zalo'))) colLeaderPhone = c;
      else if ((h === 'doi truong' || h === 'ten doi truong') && !h.includes('sdt') && !h.includes('msv')) {
        memberBlocks.push({ startCol: c, isSub: false, label: 'Đội trưởng (TV1)' });
      } else if (h.includes('thanh vien') || h.includes('du bi')) {
        const isSub = h.includes('du bi');
        const subCount = memberBlocks.filter(b => b.isSub).length;
        const mainCount = memberBlocks.filter(b => !b.isSub).length;
        memberBlocks.push({
          startCol: c,
          isSub,
          label: isSub ? `Dự bị ${subCount + 1}` : `Thành viên ${mainCount + 1}`
        });
      }
      if ((h.includes('sdt') || h.includes('zalo') || h.includes('dien thoai')) && !h.includes('lanh doi')) {
        if (colPhone < 0 || h.includes('doi truong')) colPhone = c;
      }
    }

    // Assign endCol for each member block & map sub-columns dynamically!
    memberBlocks.forEach((blk, idx) => {
      blk.endCol = idx + 1 < memberBlocks.length ? memberBlocks[idx + 1].startCol - 1 : maxCols - 1;
      blk.colName = blk.startCol;
      blk.colMsv = -1;
      blk.colClass = -1;
      blk.colLop = -1;
      blk.colKhoa = -1;
      blk.colIgn = -1;
      blk.colUid = -1;
      for (let c = blk.startCol + 1; c <= blk.endCol; c++) {
        const h = headers[c] || '';
        if (h.includes('ma sinh vien') || h === 'msv' || h.startsWith('msv ') || h.includes('ma sv')) blk.colMsv = c;
        else if (h === 'uid') blk.colUid = c;
        else if (h.includes('ingame') || h.includes('uid')) blk.colIgn = c;
        else if (h.includes('lop') && h.includes('khoa')) blk.colClass = c;
        else if (h === 'lop' || h.startsWith('lop ')) blk.colLop = c;
        else if (h === 'khoa' || h.startsWith('khoa ')) blk.colKhoa = c;
      }
    });

    const parsedTeams = [];
    for (let r = headerRowIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const teamName = cleanCellText(colTeamName >= 0 ? row[colTeamName] : '');
      const capName = memberBlocks[0] ? cleanCellText(row[memberBlocks[0].colName]) : '';
      // Skip blank template rows
      if (!teamName && !capName) continue;

      const sttRaw = colStt >= 0 ? parseInt(row[colStt], 10) : NaN;
      const phone = colPhone >= 0 ? cleanCellText(row[colPhone]) : '';
      const leaderName = colLeader >= 0 ? cleanCellText(row[colLeader]) : '';
      const leaderPhone = colLeaderPhone >= 0 ? cleanCellText(row[colLeaderPhone]) : '';
      const tagRaw = colTag >= 0 ? cleanCellText(row[colTag]).toUpperCase() : '';

      // Extract Team faculty from explicit KHOA column or Captain's faculty
      let teamFaculty = colFaculty >= 0 ? cleanCellText(row[colFaculty]) : '';
      if (!teamFaculty && memberBlocks[0]) {
        const b0 = memberBlocks[0];
        if (b0.colKhoa >= 0 && row[b0.colKhoa]) teamFaculty = cleanCellText(row[b0.colKhoa]);
        else if (b0.colClass >= 0 && row[b0.colClass]) {
          const parts = cleanCellText(row[b0.colClass]).split(/\s*-\s*/);
          teamFaculty = parts.length > 1 ? parts.slice(1).join(' - ') : parts[0];
        }
      }

      const members = [];
      memberBlocks.forEach((blk, bIdx) => {
        const name = cleanCellText(row[blk.colName]);
        let msv = blk.colMsv >= 0 ? cleanCellText(row[blk.colMsv]) : '';
        const ignRaw = blk.colIgn >= 0 ? cleanCellText(row[blk.colIgn]) : '';
        let ign = '', uid = '';
        if (blk.colUid >= 0) {
          ign = ignRaw;
          uid = cleanCellText(row[blk.colUid]);
        } else {
          const splitRes = splitIngameAndUid(ignRaw);
          ign = splitRes.ign;
          uid = splitRes.uid;
        }
        let lop = '', khoa = '', cls = '';
        if (blk.colClass >= 0 && row[blk.colClass]) {
          cls = cleanCellText(row[blk.colClass]);
          const sp = splitClassAndFaculty(cls, teamFaculty);
          lop = sp.lop;
          khoa = sp.khoa;
        } else {
          lop = blk.colLop >= 0 ? cleanCellText(row[blk.colLop]) : '';
          khoa = blk.colKhoa >= 0 ? cleanCellText(row[blk.colKhoa]) : teamFaculty;
        }
        // Auto-fix reversed MSV and LOP cells (e.g. class code entered in MSV column)
        if (msv && !/^\d{8,12}$/.test(msv) && /^\d{8,12}$/.test(lop) && !/^0/.test(lop)) {
          const tmp = msv; msv = lop; lop = tmp;
        } else if (msv && !/^\d{8,12}$/.test(msv) && /^0\d{8,10}$/.test(lop)) {
          lop = msv; msv = '';
        }
        cls = [lop, khoa].filter(Boolean).join(' - ');
        // Always include members with any data (so 5 stays 5, 6 stays 6, 7 stays 7!)
        if (bIdx < 5 || name || msv || lop || khoa || ign || uid) {
          members.push({
            slot: members.length + 1,
            isSub: bIdx >= 5,
            name,
            ign,
            uid,
            studentId: msv,
            lop,
            khoa,
            className: cls,
            status: 'pending'
          });
        }
      });

      const seq = parsedTeams.length + 1;
      parsedTeams.push({
        stt: Number.isFinite(sttRaw) ? sttRaw : seq,
        name: teamName || `Đội ${String(seq).padStart(2, '0')}`,
        tag: tagRaw || generateAutoTeamTag(teamName, seq),
        faculty: teamFaculty,
        leaderName,
        leaderPhone,
        captainName: capName,
        captainPhone: phone,
        members
      });
    }
    return parsedTeams;
  }

  // MODE B: Simple legacy paste (Tên đội | Tag | Khoa | SĐT Đội trưởng)
  const simpleTeams = [];
  matrix.forEach((row, idx) => {
    const name = cleanCellText(row[0]);
    if (!name) return;
    const seq = simpleTeams.length + 1;
    simpleTeams.push({
      stt: seq,
      name,
      tag: cleanCellText(row[1]).toUpperCase() || generateAutoTeamTag(name, seq),
      faculty: cleanCellText(row[2]),
      captainName: '',
      captainPhone: cleanCellText(row[3]),
      members: null // preserve existing members when using 4-column simple paste
    });
  });
  return simpleTeams;
}

/* ==================== 5. IMPORT MODAL WORKFLOW & PREVIEW ==================== */
async function handleRosterFileSelect(file) {
  if (!file) return;
  const errEl = document.getElementById('bulkImportStatus');
  try {
    if (errEl) errEl.innerHTML = `<span style="color:var(--accent);">Đang đọc file <strong>${escHtml(file.name)}</strong>...</span>`;
    let matrix = [];
    if (/\.xlsx$/i.test(file.name)) {
      const buf = await file.arrayBuffer();
      matrix = await parseXlsxBufferToMatrix(buf);
    } else {
      const txt = await file.text();
      matrix = parseCsvTextToMatrix(txt);
    }
    PENDING_IMPORT_TEAMS = extractTeamsFromMatrix(matrix);
    PENDING_IMPORT_SOURCE = file.name;
    renderRosterImportPreview();
  } catch (err) {
    PENDING_IMPORT_TEAMS = [];
    if (errEl) errEl.innerHTML = `<span style="color:var(--red);">Lỗi đọc file: ${escHtml(err.message)}</span>`;
    showToast('Lỗi đọc file Excel: ' + err.message, 'error');
  }
}

function previewPastedRosterText() {
  const txt = document.getElementById('bulkTeamsTextarea')?.value || '';
  const matrix = parsePastedTextToMatrix(txt);
  PENDING_IMPORT_TEAMS = extractTeamsFromMatrix(matrix);
  PENDING_IMPORT_SOURCE = 'Dữ liệu dán trực tiếp';
  renderRosterImportPreview();
}

function renderRosterImportPreview() {
  const statusEl = document.getElementById('bulkImportStatus');
  const prevEl = document.getElementById('bulkImportPreview');
  if (!statusEl || !prevEl) return;

  if (!PENDING_IMPORT_TEAMS.length) {
    statusEl.innerHTML = `<span style="color:var(--amber);">Chưa nhận diện được đội nào. Hãy chọn file <code>.xlsx</code> / <code>.csv</code> hoặc dán dữ liệu từ Excel rồi bấm "Xem trước".</span>`;
    prevEl.innerHTML = '';
    return;
  }

  let totalMembers = 0;
  PENDING_IMPORT_TEAMS.forEach(t => {
    if (t.members) totalMembers += t.members.filter(m => m.name || m.ign).length;
  });

  statusEl.innerHTML = `
    <div class="alert-banner alert-info" style="margin:0;">
      Đã đọc thành công <strong>${PENDING_IMPORT_TEAMS.length} đội</strong>${totalMembers ? ` (${totalMembers} thành viên kèm MSV, Lớp &amp; Khoa)` : ''} từ <strong>${escHtml(PENDING_IMPORT_SOURCE)}</strong>.
    </div>
  `;

  const rowsHtml = PENDING_IMPORT_TEAMS.slice(0, 15).map((t, idx) => {
    const totalCnt = t.members ? t.members.filter(m => m.name || m.studentId).length : 0;
    const sampleMems = t.members
      ? t.members.filter(m => m.name).map(m => `${m.name}${m.studentId ? ' (' + m.studentId + ')' : ''}`).join(', ')
      : 'Giữ nguyên đội hình cũ';
    return `
      <tr>
        <td class="rank-cell">#${t.stt || idx + 1}</td>
        <td class="text-left"><strong>[${escHtml(t.tag)}] ${escHtml(t.name)}</strong><div style="font-size:11px;color:var(--text-muted);">${escHtml(t.faculty || '-')}</div></td>
        <td class="text-left">${escHtml(t.captainName || '-')}<div style="font-family:var(--font-mono);font-size:11px;color:var(--accent);">${escHtml(t.captainPhone || '-')}</div></td>
        <td>${t.members ? `<span class="badge badge-pass">${totalCnt} thành viên</span>` : '<span class="badge badge-neutral">4 cột</span>'}</td>
        <td class="text-left" style="font-size:11px;color:var(--text-secondary);max-width:340px;">${escHtml(sampleMems)}</td>
      </tr>
    `;
  }).join('');

  prevEl.innerHTML = `
    <div class="table-wrap" style="max-height:220px;overflow-y:auto;margin-top:8px;">
      <table class="esports-table" style="font-size:12px;">
        <thead><tr><th>STT</th><th class="text-left">Đội &amp; Khoa</th><th class="text-left">Đội trưởng &amp; Zalo</th><th>Quân số</th><th class="text-left">Danh sách thành viên</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
    ${PENDING_IMPORT_TEAMS.length > 15 ? `<div style="font-size:11px;color:var(--text-muted);margin-top:4px;">Đang hiển thị 15 / ${PENDING_IMPORT_TEAMS.length} đội đầu tiên...</div>` : ''}
  `;
}

function applyParsedRosterImport() {
  if (!requirePinUnlocked()) return;
  // If user pasted directly without clicking preview, parse textarea first
  if (!PENDING_IMPORT_TEAMS.length) {
    const txt = document.getElementById('bulkTeamsTextarea')?.value || '';
    if (txt.trim()) {
      PENDING_IMPORT_TEAMS = extractTeamsFromMatrix(parsePastedTextToMatrix(txt));
    }
  }
  if (!PENDING_IMPORT_TEAMS.length) {
    showToast('Chưa có dữ liệu đội hợp lệ để nhập.', 'warn');
    return;
  }

  pushUndoSnapshot();
  const ordered = Object.values(STATE.teams).sort((a, b) => a.seed - b.seed);
  const limit = Math.min(PENDING_IMPORT_TEAMS.length, ordered.length);

  for (let i = 0; i < limit; i++) {
    const src = PENDING_IMPORT_TEAMS[i];
    const dst = ordered[i];
    dst.name = src.name || dst.name;
    dst.tag = src.tag || dst.tag;
    if (src.faculty !== undefined) dst.faculty = src.faculty;
    if (src.leaderName !== undefined) dst.leaderName = src.leaderName;
    if (src.leaderPhone !== undefined) dst.leaderPhone = src.leaderPhone;
    if (src.captainName !== undefined) dst.captainName = src.captainName;
    if (src.captainPhone !== undefined) dst.captainPhone = src.captainPhone;
    if (Array.isArray(src.members)) {
      dst.members = src.members.map((m, mIdx) => ({
        ...m,
        status: dst.members?.[mIdx]?.status || 'pending'
      }));
    }
  }

  addAudit('TEAM', `Nhập từ Excel/Danh sách ${limit} đội tuyển (kèm thành viên, MSV, Lớp-Khoa & Ingame/UID).`);
  PENDING_IMPORT_TEAMS = [];
  saveState();
  closeModal('modalBulkTeams');
  renderAll();
  showToast(`Đã cập nhật thành công ${limit} đội tuyển vào giải đấu!`, 'success');
}

/* ==================== 6. EXPORT 28-COLUMN EXCEL TEMPLATE (.CSV) ==================== */
function exportFullRosterTemplateCsv(blankOnly = false) {
  const header = [
    'Stt', 'Tên đội', 'Tên đội trưởng', 'Sđt zalo', 'Mã sinh viên', 'Lớp', 'Khoa', 'Ingame - uid',
    'Tên thành viên 2', 'Mã sinh viên', 'Lớp - Khoa', 'Ingame - uid',
    'Tên thành viên 3', 'Mã sinh viên', 'Lớp - Khoa', 'Ingame - uid',
    'Tên thành viên 4', 'Lớp - Khoa', 'Mã sinh viên', 'Ingame - uid',
    'Tên thành viên 5', 'Lớp - Khoa', 'Mã sinh viên', 'Ingame - uid',
    'Tên thành viên dự bị (nếu có)', 'Lớp - Khoa', 'Mã sinh viên', 'Ingame - uid'
  ];
  const rows = [header];

  if (blankOnly) {
    rows.push([
      '1', 'CNTT 1', 'Phạm Gia Bảo', '0337191107', '1972010032', 'TKĐH 1901', 'Khoa Mỹ Thuật và Thiết Kế', '帥┇ᴘʙᴀᴏ☻ - 4337474788983921',
      'Nguyễn Đức Duy', '1972010069', 'TKĐH 1901 - Khoa Mỹ Thuật và Thiết Kế', 'heart4Yeong. - 4653449560261745',
      'Đỗ Huy Hải', '1972010078', 'TKĐH 1901 - Khoa Mỹ Thuật và Thiết Kế', '•HàMẩᴜʕ•ᴥ•ʔ• - 4139258491503729',
      'Hoàng Trung Hiếu', 'TKĐH 1901 - Khoa Mỹ Thuật và Thiết Kế', '1972010087', 'KHANG DR@GON - 12816434204050545',
      'Nguyễn Minh Quân', 'TKĐH 1901 - Khoa Mỹ Thuật và Thiết Kế', '1972010175', 'ZT•HelennA - 4991686153667697',
      'Đỗ Văn Mạnh', 'TKĐH 1901 - Khoa Mỹ Thuật và Thiết Kế', '1972010134', 'Teayang - 10482694064768113'
    ]);
  } else {
    const fmtIgnUid = m => [m?.ign, m?.uid].filter(Boolean).join(' - ');
    Object.values(STATE.teams || {}).sort((a, b) => a.seed - b.seed).forEach((t, idx) => {
      const ms = t.members || [];
      const m0 = ms[0] || {};
      const m0Parts = (m0.className || '').split(/\s*-\s*/);
      const m0Lop = m0Parts[0] || '';
      const m0Khoa = t.faculty || (m0Parts.length > 1 ? m0Parts.slice(1).join(' - ') : '');
      rows.push([
        idx + 1, t.name, t.captainName || m0.name || '', t.captainPhone || '', m0.studentId || '', m0Lop, m0Khoa, fmtIgnUid(m0),
        ms[1]?.name || '', ms[1]?.studentId || '', ms[1]?.className || '', fmtIgnUid(ms[1]),
        ms[2]?.name || '', ms[2]?.studentId || '', ms[2]?.className || '', fmtIgnUid(ms[2]),
        ms[3]?.name || '', ms[3]?.className || '', ms[3]?.studentId || '', fmtIgnUid(ms[3]),
        ms[4]?.name || '', ms[4]?.className || '', ms[4]?.studentId || '', fmtIgnUid(ms[4]),
        ms[5]?.name || '', ms[5]?.className || '', ms[5]?.studentId || '', fmtIgnUid(ms[5])
      ]);
    });
  }

  downloadCsvFile(rows, blankOnly ? 'Mau_DanhSachDoi_LienQuan_DAINAM2026.csv' : 'DanhSachDoi_Va_ThanhVien_LienQuan_DAINAM2026.csv');
}
