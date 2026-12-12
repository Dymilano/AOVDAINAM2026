/* ============================================================================
   DAINAM GAMES 2026 — LIÊN QUÂN MOBILE — OPERATIONS FEATURES MODULE
   Admin Login | PIN Lock | 64 Teams / 4 Groups & 5+2 Check-in | 5v5 Station Map |
   AoV Penalties & Deposit | MVP/FMVP & Prizes | Schedule | LED & Export
   ============================================================================ */

/* ==================== 1. MODALS, ADMIN LOGIN & PIN LOCK ==================== */
const ADMIN_AUTH_STORAGE_KEY = 'DAINAM_GAMES_2026_AOV_ADMIN_SESSION_V1';
const ADMIN_ALLOWED_EMAIL = 'dnuesportsclub@gmail.com';
let adminLoginAttempts = 0;
let adminLoginBlockedUntil = 0;
let adminAppBootstrapped = false;

function openModal(id) { document.getElementById(id)?.classList.add('open'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('open'); }
function backdropClose(e, id) { if (e.target && e.target.id === id) closeModal(id); }

function isAdminAuthenticated() {
  try {
    const raw = sessionStorage.getItem(ADMIN_AUTH_STORAGE_KEY) || localStorage.getItem(ADMIN_AUTH_STORAGE_KEY);
    if (!raw) return false;
    const obj = JSON.parse(raw);
    return !!(obj && obj.email === ADMIN_ALLOWED_EMAIL && obj.ok === true);
  } catch (e) { return false; }
}

function showAdminLoginGate() {
  const gate = document.getElementById('adminLoginGate');
  const shell = document.getElementById('adminAppShell');
  const viewRoot = document.getElementById('viewRoot');
  if (shell) shell.style.display = 'none';
  if (viewRoot) viewRoot.innerHTML = '';
  if (gate) gate.style.display = 'flex';
  const passEl = document.getElementById('loginPassInput');
  if (passEl) passEl.value = '';
  setTimeout(() => document.getElementById('loginEmailInput')?.focus(), 50);
}

function bootstrapAdminApp() {
  const gate = document.getElementById('adminLoginGate');
  const shell = document.getElementById('adminAppShell');
  if (gate) gate.style.display = 'none';
  if (shell) shell.style.display = '';
  syncTimerFromState();
  renderAll();
  if (!adminAppBootstrapped) {
    adminAppBootstrapped = true;
    const hasSync = typeof hasCloudSyncConfigured === 'function' ? hasCloudSyncConfigured() : !!getFirebaseEndpoint();
    if (typeof pullCloudState === 'function' && hasSync) {
      const onPull = () => { applyThemeUI(); syncTimerFromState(); renderAll(); };
      pullCloudState(onPull, { seedIfEmpty: true });
      setInterval(() => pullCloudState(onPull), getFirebaseEndpoint() ? 3500 : 10000);
    }
  }
}

function submitAdminLogin() {
  const errEl = document.getElementById('loginErrorMsg');
  const now = Date.now();
  if (adminLoginBlockedUntil > now) {
    const sec = Math.ceil((adminLoginBlockedUntil - now) / 1000);
    if (errEl) errEl.textContent = `Nhập sai quá nhiều lần. Thử lại sau ${sec} giây.`;
    return;
  }
  const email = (document.getElementById('loginEmailInput')?.value || '').trim().toLowerCase();
  const pass = (document.getElementById('loginPassInput')?.value || '').trim();
  const remember = !!document.getElementById('loginRememberChk')?.checked;
  const expectedPin = String(STATE?.settings?.pinCode || 'dnulq2026');

  if (email === ADMIN_ALLOWED_EMAIL && pass === expectedPin) {
    adminLoginAttempts = 0; adminLoginBlockedUntil = 0;
    if (errEl) errEl.textContent = '';
    const sessionPayload = JSON.stringify({ email: ADMIN_ALLOWED_EMAIL, ok: true, ts: now });
    try {
      sessionStorage.setItem(ADMIN_AUTH_STORAGE_KEY, sessionPayload);
      if (remember) localStorage.setItem(ADMIN_AUTH_STORAGE_KEY, sessionPayload);
      else localStorage.removeItem(ADMIN_AUTH_STORAGE_KEY);
    } catch (e) {}
    addAudit('SECURITY', `Đăng nhập quản trị (${ADMIN_ALLOWED_EMAIL}).`);
    saveState();
    bootstrapAdminApp();
    showToast('Đăng nhập quản trị thành công.', 'success');
  } else {
    adminLoginAttempts++;
    if (adminLoginAttempts >= 5) {
      adminLoginBlockedUntil = now + 10000;
      adminLoginAttempts = 0;
      if (errEl) errEl.textContent = 'Nhập sai quá 5 lần. Tạm khóa đăng nhập 10 giây.';
    } else if (errEl) {
      errEl.textContent = 'Gmail quản trị hoặc mật khẩu không chính xác.';
    }
  }
}

function logoutAdmin() {
  if (!confirm('Đăng xuất khỏi trang quản trị Trọng tài?')) return;
  try {
    sessionStorage.removeItem(ADMIN_AUTH_STORAGE_KEY);
    localStorage.removeItem(ADMIN_AUTH_STORAGE_KEY);
  } catch (e) {}
  showAdminLoginGate();
  showToast('Đã đăng xuất khỏi hệ thống quản trị.', 'info');
}

function updatePinButtonUI() {
  const btn = document.getElementById('btnPinToggle');
  if (!btn) return;
  btn.textContent = STATE.settings.pinLocked ? 'Đang khóa PIN' : 'Khóa PIN';
  btn.classList.toggle('btn-red', !!STATE.settings.pinLocked);
}

function requirePinUnlocked() {
  if (!STATE.settings.pinLocked) return true;
  document.getElementById('pinUnlockInput').value = '';
  document.getElementById('pinErrorMsg').textContent = '';
  openModal('modalPin');
  setTimeout(() => document.getElementById('pinUnlockInput')?.focus(), 50);
  return false;
}

function togglePinLock() {
  if (STATE.settings.pinLocked) { requirePinUnlocked(); return; }
  STATE.settings.pinLocked = true;
  saveState();
  updatePinButtonUI();
  showToast('Đã bật khóa PIN Trọng tài.', 'warn');
}

function confirmPinUnlock() {
  const val = (document.getElementById('pinUnlockInput')?.value || '').trim();
  if (val === String(STATE.settings.pinCode || 'dnulq2026')) {
    STATE.settings.pinLocked = false;
    saveState();
    closeModal('modalPin');
    renderAll();
    showToast('Đã mở khóa quyền chỉnh sửa.', 'success');
  } else {
    document.getElementById('pinErrorMsg').textContent = 'Mã PIN không chính xác.';
  }
}

function updatePinCode(newPin) {
  if (!requirePinUnlocked()) return;
  const clean = (newPin || '').trim();
  if (clean.length < 4) { showToast('Mã PIN tối thiểu 4 ký tự.', 'warn'); return; }
  STATE.settings.pinCode = clean;
  saveState();
  showToast('Đã cập nhật mã PIN mới.', 'success');
}

/* ==================== 2. LED & PLAYER PORTAL LAUNCHERS ==================== */
function buildLedPageUrl(mode = null, matchId = null) {
  const m = mode || STATE.ledScene?.mode || 'matchup';
  const mid = matchId || STATE.ledScene?.matchId || 'A-UB1-01';
  const p = new URLSearchParams();
  p.set('scene', m);
  if (m === 'matchup' && mid) p.set('match', mid);
  return getPageUrl('led', p.toString());
}

function openLedDirect(mode, matchId = null) {
  STATE.ledScene = { mode, matchId: matchId || STATE.ledScene?.matchId || 'A-UB1-01' };
  saveState();
  window.open(buildLedPageUrl(mode, matchId), 'DAINAM_GAMES_2026_AOV_LED');
  showToast('Đã gửi tín hiệu sang trang Màn hình LED.', 'success');
}

function openPlayerPortal() {
  window.open(getPageUrl('player'), 'DAINAM_GAMES_2026_AOV_PLAYER');
}

function openRefereePortal(stationId = '') {
  const q = stationId ? `station=${encodeURIComponent(stationId)}` : '';
  window.open(getPageUrl('referee', q), 'DAINAM_GAMES_2026_AOV_REFEREE');
}

function openLedModal() {
  const curMode = STATE.ledScene?.mode || 'matchup';
  const curMatch = STATE.ledScene?.matchId || 'A-UB1-01';
  const matchOpts = Object.values(STATE.matches)
    .filter(m => m.teamAId || m.teamBId || ['GF', 'SF1', 'SF2', 'F3'].includes(m.id))
    .map(m => `<option value="${m.id}" ${m.id === curMatch ? 'selected' : ''}>${m.id} — ${escHtml(getTeamDisplay(m.teamAId))} vs ${escHtml(getTeamDisplay(m.teamBId))}</option>`)
    .join('');

  document.getElementById('ledLinkBody').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div>
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Chọn màn hình trình chiếu LED</label>
        <select id="ledSceneSelect" class="select-inline" style="width:100%;" onchange="onLedModalChange()">
          <option value="matchup" ${curMode === 'matchup' ? 'selected' : ''}>Trận tiêu điểm (Matchup 5v5 + Global Ban/Pick + Tỷ số)</option>
          <option value="seating" ${curMode === 'seating' ? 'selected' : ''}>Sơ đồ Chỗ ngồi Hội trường (HT1-GD2 &amp; HT2-GD2)</option>
          <option value="bracket_ub" ${curMode === 'bracket_ub' ? 'selected' : ''}>Sơ đồ cây Nhánh Thắng — Upper Bracket</option>
          <option value="bracket_lb" ${curMode === 'bracket_lb' ? 'selected' : ''}>Sơ đồ cây Nhánh Thua — Lower Bracket</option>
          <option value="bracket_gf" ${curMode === 'bracket_gf' ? 'selected' : ''}>Sơ đồ Chặng đua Chung Kết (Bán Kết → Chung Kết Tổng)</option>
          <option value="mvp" ${curMode === 'mvp' ? 'selected' : ''}>Bảng xếp hạng MVP &amp; Thống kê giải</option>
          <option value="standings" ${curMode === 'standings' ? 'selected' : ''}>Bảng Xếp Hạng Chung Cuộc &amp; Meta Tướng</option>
          <option value="celebration" ${curMode === 'celebration' ? 'selected' : ''}>Vinh danh Đội Vô Địch &amp; FMVP (Pháo hoa)</option>
        </select>
      </div>
      <div id="ledMatchWrap" style="display:${curMode === 'matchup' ? 'block' : 'none'};">
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Chọn trận đấu trình chiếu</label>
        <select id="ledMatchSelect" class="select-inline" style="width:100%;" onchange="onLedModalChange()">${matchOpts}</select>
      </div>
      <div style="font-size:11.5px;color:var(--text-muted);">
        Mẹo: Mọi thay đổi về tỷ số, Global Ban/Pick, đồng hồ và Thông báo khẩn sẽ tự động đồng bộ sang trang LED.
      </div>
      <div>
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Đường dẫn trực tiếp trang LED</label>
        <div style="display:flex;gap:8px;">
          <input type="text" id="ledDirectUrlInput" class="input-inline" style="flex:1;" value="${escHtml(buildLedPageUrl(curMode, curMatch))}" readonly onclick="this.select()">
          <button class="btn btn-sm btn-cyan" onclick="navigator.clipboard?.writeText(document.getElementById('ledDirectUrlInput').value);showToast('Đã copy link LED.','success');">Sao chép</button>
        </div>
      </div>
    </div>
  `;
  openModal('modalLedLink');
}

function onLedModalChange() {
  const m = document.getElementById('ledSceneSelect')?.value || 'matchup';
  const mid = document.getElementById('ledMatchSelect')?.value || 'UB1-01';
  const w = document.getElementById('ledMatchWrap');
  if (w) w.style.display = m === 'matchup' ? 'block' : 'none';
  STATE.ledScene = { mode: m, matchId: mid };
  saveState();
  const inp = document.getElementById('ledDirectUrlInput');
  if (inp) inp.value = buildLedPageUrl(m, mid);
}

function launchLedPage() {
  onLedModalChange();
  window.open(buildLedPageUrl(), 'DAINAM_GAMES_2026_AOV_LED');
  closeModal('modalLedLink');
}

/* ==================== 3. TEAM ROSTER & MEMBER CHECK-IN ==================== */
let teamSearchQuery = '';
let teamFilterMode = 'ALL'; // 'ALL' | 'READY' | 'NOT_READY' | 'DQ'
let teamGroupFilter = 'ALL'; // 'ALL' | 'A' | 'B' | 'C' | 'D' | 'UNASSIGNED'
let teamViewMode = 'detail'; // 'detail' | 'compact'
let expandedTeamIds = {}; // { T01: true/false }
let teamsDefaultExpanded = true;
let editingTeamId = null;

function isTeamCardExpanded(tid) {
  if (expandedTeamIds[tid] !== undefined) return !!expandedTeamIds[tid];
  return teamsDefaultExpanded;
}

function toggleTeamCardExpand(tid) {
  expandedTeamIds[tid] = !isTeamCardExpanded(tid);
  renderView();
}

function setAllTeamCardsExpanded(open) {
  teamsDefaultExpanded = !!open;
  expandedTeamIds = {};
  renderView();
}

function updateMemberCheckinDirect(tid, memIdx, newStatus) {
  if (!requirePinUnlocked()) { renderView(); return; }
  const t = STATE.teams?.[tid];
  if (!t || !t.members?.[memIdx]) return;
  pushUndoSnapshot();
  t.members[memIdx].status = newStatus;
  addAudit('CHECKIN', `${getTeamDisplay(tid)} — ${t.members[memIdx].name || t.members[memIdx].role}: ${getMemberCheckinMeta(newStatus).label}`);
  saveState();
  renderAll();
}

function copyTextQuick(txt, label = 'UID') {
  if (!txt) return;
  navigator.clipboard?.writeText(String(txt)).then(() => showToast(`Đã copy ${label}: ${txt}`, 'success'));
}

function buildTeamMemberRosterTableHtml(t, editable = true, highlightQuery = '') {
  const members = t.members || [];
  const q = normalizeVN(highlightQuery);
  const rows = members.map((m, slotIdx) => {
    const sp = (m.lop || m.khoa) ? { lop: m.lop || '', khoa: m.khoa || '' } : splitClassAndFaculty(m.className, t.faculty);
    const searchStr = editable
      ? `${m.name} ${m.ign || ''} ${m.uid || ''} ${m.studentId} ${sp.lop} ${sp.khoa} ${m.className || ''}`
      : `${m.name} ${m.studentId} ${sp.lop} ${sp.khoa} ${m.className || ''}`;
    const isHit = q && normalizeVN(searchStr).includes(q);

    if (!editable) {
      const ckMeta = getMemberCheckinMeta(m.status);
      return `
        <tr class="${isHit ? 'tr-mem-hit' : ''}">
          <td class="text-left" style="font-weight:700;">${escHtml(m.name || '—')}</td>
          <td style="font-family:var(--font-mono);font-size:12px;">${escHtml(m.studentId || '—')}</td>
          <td class="text-left" style="font-size:12px;">${escHtml(sp.lop || '—')}</td>
          <td class="text-left" style="font-size:12px;color:var(--text-secondary);">${escHtml(sp.khoa || '—')}</td>
          <td><span class="badge ${ckMeta.badgeCls}">${ckMeta.label}</span></td>
        </tr>
      `;
    }

    const rolePill = slotIdx === 0
      ? '<span class="tr-role-pill role-cap">Đội trưởng</span>'
      : (slotIdx < 5 && !m.isSub
        ? '<span class="tr-role-pill role-main">Chính</span>'
        : '<span class="tr-role-pill role-sub">Dự bị</span>');
    const safeUidArg = escHtml(String(m.uid || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
    const uidCell = m.uid
      ? `<span class="uid-copy-pill" title="Bấm để sao chép UID" onclick="copyTextQuick('${safeUidArg}','UID')">${escHtml(m.uid)}</span>`
      : '<span style="color:var(--text-muted);">—</span>';
    const ckCell = `<select class="select-inline tr-ck-sel st-${m.status || 'pending'}" onchange="updateMemberCheckinDirect('${t.id}',${slotIdx},this.value)">
        <option value="pending" ${m.status === 'pending' ? 'selected' : ''}>Chưa check-in</option>
        <option value="checked_in" ${m.status === 'checked_in' ? 'selected' : ''}>Đã check-in</option>
        <option value="late" ${m.status === 'late' ? 'selected' : ''}>Đến muộn</option>
        <option value="absent" ${m.status === 'absent' ? 'selected' : ''}>Vắng</option>
      </select>`;

    return `
      <tr class="${isHit ? 'tr-mem-hit' : ''}">
        <td class="rank-cell">${slotIdx + 1}</td>
        <td>${rolePill}</td>
        <td class="text-left" style="font-weight:700;">${escHtml(m.name || '—')}</td>
        <td class="text-left" style="font-size:12px;color:var(--accent);font-weight:600;">${escHtml(m.ign || '—')}</td>
        <td>${uidCell}</td>
        <td style="font-family:var(--font-mono);font-size:12px;">${escHtml(m.studentId || '—')}</td>
        <td class="text-left" style="font-size:12px;">${escHtml(sp.lop || '—')}</td>
        <td class="text-left" style="font-size:12px;color:var(--text-secondary);">${escHtml(sp.khoa || '—')}</td>
        <td>${ckCell}</td>
      </tr>
    `;
  }).join('');

  if (!editable) {
    return `
      <div class="table-wrap tr-member-wrap">
        <table class="esports-table tr-member-table tr-member-player">
          <colgroup>
            <col style="width:27%;">
            <col style="width:16%;">
            <col style="width:19%;">
            <col style="width:24%;">
            <col style="width:14%;">
          </colgroup>
          <thead>
            <tr>
              <th class="text-left">Họ và tên</th>
              <th>Mã SV</th>
              <th class="text-left">Lớp</th>
              <th class="text-left">Khoa</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>${rows || '<tr><td colspan="5" style="padding:12px;color:var(--text-muted);text-align:center;">Chưa có thành viên.</td></tr>'}</tbody>
        </table>
      </div>
    `;
  }

  return `
    <div class="table-wrap tr-member-wrap">
      <table class="esports-table tr-member-table">
        <thead>
          <tr>
            <th>STT</th>
            <th>Vai trò</th>
            <th class="text-left">Họ và tên</th>
            <th class="text-left">Ingame</th>
            <th>UID</th>
            <th>Mã SV</th>
            <th class="text-left">Lớp</th>
            <th class="text-left">Khoa</th>
            <th>Check-in</th>
          </tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="9" style="padding:12px;color:var(--text-muted);">Chưa có thành viên.</td></tr>'}</tbody>
      </table>
    </div>
  `;
}

const GROUP_OPTIONS = ['A', 'B', 'C', 'D'];

function getGroupSlotLabel(groupCode, pos) {
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const cap = sizes[groupCode] || 16;
  const pairs = typeof GROUP_PAIRS_16 !== 'undefined' ? GROUP_PAIRS_16 : [[1,16],[8,9],[4,13],[5,12],[2,15],[7,10],[3,14],[6,11]];
  const idx = pairs.findIndex(p => p[0] === pos || p[1] === pos);
  if (idx < 0) return `VT ${pos}`;
  const [a, b] = pairs[idx];
  const opp = pos === a ? b : a;
  if (opp > cap) return `VT ${pos} (BYE→UB2-${String(Math.ceil((idx + 1) / 2)).padStart(2, '0')})`;
  return `VT ${pos} (UB1-${String(idx + 1).padStart(2, '0')})`;
}

function assignTeamGroupAndPos(teamId, group, desiredPos = 0) {
  const t = STATE.teams?.[teamId];
  if (!t) return;
  const g = GROUP_OPTIONS.includes(group) ? group : '';
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const oldGroup = t.group;
  const oldPos = Number(t.groupPos) || 0;
  t.group = g;
  if (!g) {
    t.groupPos = 0;
    return;
  }
  const cap = sizes[g] || 16;
  const usedByOther = pos => Object.values(STATE.teams || {}).find(x => x.id !== teamId && x.group === g && Number(x.groupPos) === pos);

  if (desiredPos >= 1 && desiredPos <= cap) {
    const clash = usedByOther(desiredPos);
    if (clash) {
      if (oldGroup === g && oldPos >= 1 && oldPos <= cap) {
        clash.groupPos = oldPos;
      } else {
        // Move displaced team to first free slot in g
        let freeP = 0;
        for (let p = 1; p <= cap; p++) {
          if (p !== desiredPos && !Object.values(STATE.teams || {}).some(x => x.id !== clash.id && x.id !== teamId && x.group === g && Number(x.groupPos) === p)) {
            freeP = p; break;
          }
        }
        clash.groupPos = freeP;
      }
    }
    t.groupPos = desiredPos;
    return;
  }

  // Auto-pick lowest open slot in g if moving into a new group or missing slot
  if (oldGroup !== g || oldPos < 1 || oldPos > cap || usedByOther(oldPos)) {
    let nextP = 0;
    for (let p = 1; p <= cap; p++) {
      if (!usedByOther(p)) { nextP = p; break; }
    }
    t.groupPos = nextP;
  }
}

function isGroupsLocked() {
  return STATE?.settings?.groupsLocked !== false;
}

function toggleGroupsLock() {
  if (!requirePinUnlocked()) return;
  if (isGroupsLocked()) {
    if (!confirm('Dữ liệu Bảng đấu & Vị trí hiện đang CHỐT CỨNG.\nBạn có chắc chắn muốn MỞ KHÓA để chỉnh sửa bảng/vị trí không?')) return;
    STATE.settings.groupsLocked = false;
    addAudit('CONFIG', 'Mở khóa chỉnh sửa Bảng đấu & Vị trí.');
    showToast('Đã mở khóa chỉnh sửa Bảng đấu & Vị trí.', 'warn');
  } else {
    STATE.settings.groupsLocked = true;
    addAudit('CONFIG', 'Đã chốt cứng lại Bảng đấu & Vị trí.');
    showToast('Đã chốt cứng Bảng đấu & Vị trí.', 'success');
  }
  saveState();
  renderView();
}

async function syncRealtimeNow(auditActionText) {
  STATE.settings = STATE.settings || {};
  STATE.settings.groupsLocked = true;
  STATE.seededGroups = { A: true, B: true, C: true, D: true };
  STATE._cloudUpdatedAt = Date.now();
  if (typeof cloudLastUpdatedAt !== 'undefined') cloudLastUpdatedAt = Math.max(cloudLastUpdatedAt, STATE._cloudUpdatedAt);
  if (auditActionText) addAudit('BRACKET', auditActionText);
  saveState(true);
  if (typeof renderAll === 'function') renderAll();
  const cloudRes = typeof pushCloudStateNow === 'function'
    ? await pushCloudStateNow()
    : { ok: false, cloudSynced: false, error: 'Chưa nạp module đồng bộ Cloud.' };
  const targets = [];
  if (cloudRes.firebaseSynced) targets.push('Firebase Realtime');
  if (cloudRes.driveSynced) targets.push('Google Drive Cloud');
  if (targets.length) {
    const warnExtra = cloudRes.error ? ` (Lưu ý: ${cloudRes.error})` : '';
    showToast(`Đã lưu, chốt cứng bảng đấu & đồng bộ thành công lên ${targets.join(' + ')}!${warnExtra}`, 'success', 5500);
  } else {
    showToast(`Đã lưu trên máy này, NHƯNG đồng bộ cho máy khác đang LỖI (${cloudRes.error || 'Chưa cấu hình Firebase/Drive'})!`, 'error', 7500);
  }
  return cloudRes;
}

async function saveAndLockGroupsRealtime() {
  if (!requirePinUnlocked()) return false;
  await syncRealtimeNow('Lưu & chốt cứng Bảng đấu & Vị trí (Realtime).');
  return true;
}

function setTeamGroup(teamId, group) {
  if (isGroupsLocked()) { showToast('Bảng đấu & Vị trí đang được chốt cứng. Bấm "Mở khóa" nếu cần thay đổi.', 'warn'); renderView(); return; }
  if (!requirePinUnlocked()) { renderView(); return; }
  const t = STATE.teams?.[teamId];
  if (!t) return;
  const g = GROUP_OPTIONS.includes(group) ? group : '';
  if (t.group !== g) {
    t.group = g;
    t.groupPos = 0; // Do not auto-assign slot until organizer picks position or runs Stage 2 draw
  }
  saveState();
  renderView();
}

function setTeamGroupPos(teamId, pos) {
  if (isGroupsLocked()) { showToast('Bảng đấu & Vị trí đang được chốt cứng. Bấm "Mở khóa" nếu cần thay đổi.', 'warn'); renderView(); return; }
  if (!requirePinUnlocked()) { renderView(); return; }
  const t = STATE.teams?.[teamId];
  if (!t || !GROUP_OPTIONS.includes(t.group)) return;
  const p = Number(pos) || 0;
  if (p <= 0) t.groupPos = 0;
  else assignTeamGroupAndPos(teamId, t.group, p);
  saveState();
  renderView();
}

function clearAllTeamGroups() {
  if (isGroupsLocked()) { showToast('Bảng đấu & Vị trí đang được chốt cứng. Bấm "Mở khóa" nếu muốn gỡ bảng.', 'warn'); return; }
  if (!requirePinUnlocked()) return;
  if (!confirm('Gỡ toàn bộ đội khỏi các Bảng A/B/C/D và sơ đồ nhánh đấu để chỉnh sửa lại từ đầu?')) return;
  pushUndoSnapshot();
  Object.values(STATE.teams || {}).forEach(t => { t.group = ''; t.groupPos = 0; });
  STATE.seededGroups = { A: true, B: true, C: true, D: true };
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  if (typeof generate4GroupDoubleElim === 'function') {
    STATE.matches = generate4GroupDoubleElim({ A: [], B: [], C: [], D: [] }, sizes);
  }
  (STATE.stations || []).forEach(s => { s.matchId = null; });
  addAudit('TEAM', 'Gỡ toàn bộ đội khỏi Bảng A/B/C/D và sơ đồ nhánh đấu.');
  saveState();
  renderAll();
  showToast('Đã gỡ toàn bộ đội khỏi các bảng & nhánh đấu.', 'info');
}

function renderGroupAssignSelect(t) {
  const locked = isGroupsLocked();
  return `
    <select class="select-inline" style="font-size:11px;padding:2px 4px;${locked ? 'opacity:0.75;' : ''}" ${locked ? 'disabled' : ''} title="${locked ? 'Đã chốt cứng Bảng đấu' : 'Gán đội vào bảng A/B/C/D'}"
      onchange="setTeamGroup('${t.id}',this.value)">
      <option value="" ${!t.group ? 'selected' : ''}>— Bảng? —</option>
      ${GROUP_OPTIONS.map(g => `<option value="${g}" ${t.group === g ? 'selected' : ''}>Bảng ${g}</option>`).join('')}
    </select>
  `;
}

function renderGroupPosSelect(t) {
  const locked = isGroupsLocked();
  if (!GROUP_OPTIONS.includes(t.group)) {
    return `<select class="select-inline" style="font-size:11px;padding:2px 4px;opacity:0.5;" disabled title="Chọn Bảng trước khi chọn Vị trí"><option>— VT? —</option></select>`;
  }
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const cap = sizes[t.group] || 16;
  const curPos = Number(t.groupPos) || 0;
  const opts = [`<option value="0" ${!curPos ? 'selected' : ''}>— VT? —</option>`];
  for (let p = 1; p <= cap; p++) {
    opts.push(`<option value="${p}" ${curPos === p ? 'selected' : ''}>${escHtml(getGroupSlotLabel(t.group, p))}</option>`);
  }
  return `
    <select class="select-inline" style="font-size:11px;padding:2px 4px;max-width:142px;${locked ? 'opacity:0.75;' : ''}" ${locked ? 'disabled' : ''} title="${locked ? 'Đã chốt cứng Vị trí' : `Vị trí trong Bảng ${t.group} (chọn trùng sẽ tự hoán đổi)`}"
      onchange="setTeamGroupPos('${t.id}',Number(this.value))">
      ${opts.join('')}
    </select>
  `;
}

function buildAdminTeamsListHtml(allTeams = null) {
  const q = normalizeVN(teamSearchQuery);
  const list = allTeams || Object.values(STATE.teams || {}).sort((a, b) => (a.seed || 99) - (b.seed || 99));
  const filtered = list.filter(t => {
    const ck = getTeamCheckinCounts(t.id);
    if (teamFilterMode === 'READY' && !ck.ready) return false;
    if (teamFilterMode === 'NOT_READY' && ck.ready) return false;
    if (teamFilterMode === 'DQ' && t.status !== 'dq') return false;
    if (teamGroupFilter === 'UNASSIGNED' && GROUP_OPTIONS.includes(t.group)) return false;
    if (GROUP_OPTIONS.includes(teamGroupFilter) && t.group !== teamGroupFilter) return false;
    if (!q) return true;
    const membersHay = (t.members || []).map(m => `${m.name} ${m.ign || ''} ${m.uid || ''} ${m.studentId} ${m.lop || ''} ${m.khoa || ''} ${m.className || ''}`).join(' ');
    return normalizeVN(`${t.id} ${t.name} ${t.tag} ${t.faculty} ${t.captainName || ''} ${t.captainPhone || ''} ${t.leaderName || ''} ${t.leaderPhone || ''} ${membersHay}`).includes(q);
  });

  if (teamViewMode === 'detail') {
    return filtered.length ? `
      <div class="team-roster-list">
        ${filtered.map(t => {
          const ck = getTeamCheckinCounts(t.id);
          const vSum = getTeamViolationSummary(t.id);
          const curM = findTeamActiveMatch(t.id);
          const expanded = q ? true : isTeamCardExpanded(t.id);
          const totalMembers = (t.members || []).length;
          const capDisplay = t.captainName || (t.members?.[0]?.name && !/^Thành viên 1 \(T\d+\)$/.test(t.members[0].name) ? t.members[0].name : 'Chưa cập nhật');
          const ckBadge = t.status === 'dq'
            ? '<span class="badge badge-elim">BỊ LOẠI (DQ)</span>'
            : (ck.ready
              ? `<span class="badge badge-pass">Đủ Check-in ${ck.checkedIn}/5</span>`
              : `<span class="badge badge-pending">Check-in ${ck.checkedIn}/5</span>`);
          return `
            <div class="team-roster-card ${t.status === 'dq' ? 'is-dq' : (ck.ready ? 'is-ready' : '')}">
              <div class="tr-card-head" onclick="toggleTeamCardExpand('${t.id}')">
                <div class="tr-card-left">
                  <span class="tr-expand-icon">${expanded ? '▾' : '▸'}</span>
                  <span class="tr-seed-pill">#${String(t.seed).padStart(2, '0')}</span>
                  <span onclick="event.stopPropagation()" style="display:inline-flex;gap:4px;align-items:center;flex-wrap:wrap;">${renderGroupAssignSelect(t)}${renderGroupPosSelect(t)}</span>
                  <div>
                    <div class="tr-team-title">
                      <span class="team-tag">[${escHtml(t.tag || t.id)}]</span>
                      <strong>${escHtml(t.name)}</strong>
                      <span class="badge badge-neutral" style="font-size:10px;">${totalMembers} thành viên</span>
                      ${ckBadge}
                    </div>
                    <div class="tr-team-meta">
                      <span><strong>Đội trưởng:</strong> ${escHtml(capDisplay)}</span>
                      <span><strong>Zalo ĐT:</strong> <span style="font-family:var(--font-mono);color:var(--accent);">${escHtml(t.captainPhone || '—')}</span></span>
                      ${(t.leaderName || t.leaderPhone) ? `<span><strong>Lãnh đội:</strong> ${escHtml(t.leaderName || '—')}${t.leaderPhone ? ` (<span style="font-family:var(--font-mono);color:var(--cyan);">${escHtml(t.leaderPhone)}</span>)` : ''}</span>` : ''}
                      ${t.faculty ? `<span><strong>Khoa:</strong> ${escHtml(t.faculty)}</span>` : ''}
                      <span><strong>Cọc còn:</strong> <strong style="font-family:var(--font-mono);color:${vSum.totalFine ? 'var(--red)' : 'var(--emerald)'};">${formatVnd(vSum.depositRemaining)}</strong></span>
                    </div>
                  </div>
                </div>
                <div class="tr-card-actions" onclick="event.stopPropagation()">
                  ${curM ? `<button class="btn btn-xs btn-cyan" onclick="openMatchModal('${curM.id}')">Trận ${escHtml(curM.id)}</button>` : ''}
                  <button class="btn btn-xs btn-emerald" onclick="quickCheckinFullTeam('${t.id}')">Đủ 5/5</button>
                  <button class="btn btn-xs btn-gold" onclick="openTeamEditModal('${t.id}')">Sửa đội</button>
                  <button class="btn btn-xs btn-red" onclick="openViolationModal('${t.id}')">Phạt</button>
                </div>
              </div>
              ${expanded ? `<div class="tr-card-body">${buildTeamMemberRosterTableHtml(t, true, teamSearchQuery)}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    ` : `<div style="padding:28px;text-align:center;color:var(--text-muted);">Không có đội tuyển nào khớp bộ lọc.</div>`;
  }

  const rowsHtml = filtered.map(t => {
    const ck = getTeamCheckinCounts(t.id);
    const vSum = getTeamViolationSummary(t.id);
    const curM = findTeamActiveMatch(t.id);
    const expanded = !!expandedTeamIds[t.id];
    const totalMembers = (t.members || []).length;
    const capDisplay = t.captainName || (t.members?.[0]?.name && !/^Thành viên 1 \(T\d+\)$/.test(t.members[0].name) ? t.members[0].name : '');
    const ckBadge = t.status === 'dq'
      ? '<span class="badge badge-elim">BỊ LOẠI (DQ)</span>'
      : (ck.ready
        ? `<span class="badge badge-pass">Đủ ${ck.checkedIn}/5</span>`
        : `<span class="badge badge-pending">Thiếu (${ck.checkedIn}/5)</span>`);
    return `
      <tr class="${t.status === 'dq' ? 'row-elim' : ''}">
        <td class="rank-cell">#${t.seed}</td>
        <td class="text-left">
          <strong style="color:var(--accent);font-family:var(--font-mono);margin-right:6px;">[${escHtml(t.tag || t.id)}]</strong>
          <strong>${escHtml(t.name)}</strong>
          <span class="badge badge-neutral" style="margin-left:6px;font-size:10px;">${totalMembers} TV</span>
          ${t.faculty ? `<div style="font-size:11px;color:var(--text-muted);">${escHtml(t.faculty)}</div>` : ''}
        </td>
        <td style="text-align:center;">
          <div style="display:inline-flex;gap:4px;align-items:center;flex-wrap:wrap;justify-content:center;">
            ${renderGroupAssignSelect(t)}
            ${renderGroupPosSelect(t)}
          </div>
        </td>
        <td class="text-left" style="font-size:12px;">
          ${capDisplay ? `<div style="font-weight:700;">${escHtml(capDisplay)}</div>` : ''}
          <div style="font-family:var(--font-mono);color:var(--accent);">${escHtml(t.captainPhone || '-')}</div>
          ${(t.leaderName || t.leaderPhone) ? `<div style="font-size:10.5px;color:var(--text-muted);margin-top:2px;">LĐ: ${escHtml(t.leaderName || '—')}${t.leaderPhone ? ` (${escHtml(t.leaderPhone)})` : ''}</div>` : ''}
        </td>
        <td>${ckBadge}</td>
        <td>${curM ? `<button class="btn btn-xs btn-cyan" onclick="openMatchModal('${curM.id}')">${escHtml(curM.id)}</button>` : '-'}</td>
        <td style="font-family:var(--font-mono);font-weight:700;color:${vSum.totalFine ? 'var(--red)' : 'var(--emerald)'};">${formatVnd(vSum.depositRemaining)}</td>
        <td>
          <div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap;">
            <button class="btn btn-xs" onclick="toggleTeamCardExpand('${t.id}')">${expanded ? 'Ẩn TV' : 'Xem TV'}</button>
            <button class="btn btn-xs btn-emerald" onclick="quickCheckinFullTeam('${t.id}')">Đủ 5/5</button>
            <button class="btn btn-xs btn-gold" onclick="openTeamEditModal('${t.id}')">Sửa</button>
            <button class="btn btn-xs btn-red" onclick="openViolationModal('${t.id}')">Phạt</button>
          </div>
        </td>
      </tr>
      ${expanded ? `<tr class="tr-inline-expand-row"><td colspan="8" style="padding:10px 12px;background:var(--bg-surface);">${buildTeamMemberRosterTableHtml(t, true, teamSearchQuery)}</td></tr>` : ''}
    `;
  }).join('');

  return `
    <div class="table-wrap">
      <table class="esports-table">
        <thead>
          <tr>
            <th>Seed</th>
            <th class="text-left">Đội tuyển &amp; Khoa</th>
            <th>Bảng &amp; Vị trí</th>
            <th class="text-left">Đội trưởng / Zalo</th>
            <th>Check-in (5 chính)</th>
            <th>Trận hiện tại</th>
            <th>Cọc còn lại</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>${rowsHtml || '<tr><td colspan="8" style="padding:20px;color:var(--text-muted);">Không có đội khớp bộ lọc.</td></tr>'}</tbody>
      </table>
    </div>
  `;
}

function onAdminTeamSearchInput(val) {
  teamSearchQuery = val || '';
  const host = document.getElementById('adminTeamsListHost');
  if (host) {
    host.innerHTML = buildAdminTeamsListHtml();
  } else {
    renderView();
  }
}

function renderTeamsManagerView(root) {
  const allTeams = Object.values(STATE.teams || {}).sort((a, b) => (a.seed || 99) - (b.seed || 99));
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const groupCounts = { A: 0, B: 0, C: 0, D: 0, '': 0 };
  allTeams.forEach(t => { groupCounts[GROUP_OPTIONS.includes(t.group) ? t.group : '']++; });
  const locked = isGroupsLocked();
  const listBodyHtml = buildAdminTeamsListHtml(allTeams);

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">DANH SÁCH ${allTeams.length} ĐỘI TUYỂN &amp; CHI TIẾT THÀNH VIÊN</h2>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-sm btn-red" onclick="resetAndReloadDefaultTeams()">Xóa sạch &amp; Nạp lại DS (59 đội)</button>
          <button class="btn btn-sm btn-gold" onclick="openBulkImportTeamsModal()">Nhập từ Excel (.xlsx / .csv)</button>
          <button class="btn btn-sm btn-cyan" onclick="exportFullRosterTemplateCsv(false)">Xuất danh sách 28 cột</button>
          <button class="btn btn-sm btn-emerald" onclick="quickCheckinAllTeams()">Check-in tất cả</button>
          <button class="btn btn-sm" onclick="resetAllTeamsCheckin()">Đặt lại Chưa check-in</button>
        </div>
      </div>
      <div class="card-body">
        <div class="chip-bar">
          <strong style="font-size:11.5px;color:var(--gold);text-transform:uppercase;">Lọc theo Bảng:</strong>
          ${GROUP_OPTIONS.map(g => {
            const cnt = groupCounts[g];
            const cap = sizes[g];
            const clr = cnt > cap ? 'color:var(--red);border-color:var(--red);' : (cnt === cap ? 'color:var(--emerald);border-color:var(--emerald);' : '');
            return `<button type="button" class="subtab-chip ${teamGroupFilter === g ? 'active' : ''}" style="${teamGroupFilter === g ? '' : clr}" onclick="teamGroupFilter=teamGroupFilter==='${g}'?'ALL':'${g}';renderView();">Bảng ${g}: <strong>${cnt}/${cap}</strong></button>`;
          }).join('')}
          <button type="button" class="subtab-chip ${teamGroupFilter === 'UNASSIGNED' ? 'active' : ''}" onclick="teamGroupFilter=teamGroupFilter==='UNASSIGNED'?'ALL':'UNASSIGNED';renderView();">Chưa vào bảng: <strong>${groupCounts['']}</strong></button>
          <span class="badge ${locked ? 'badge-pass' : 'badge-gold'}" style="font-size:11px;">${locked ? 'Đã chốt cứng Bảng & Vị trí' : 'Đang mở khóa sửa bảng'}</span>
          <button type="button" class="btn btn-xs btn-gold" onclick="openEditGroupTeamsModal(GROUP_OPTIONS.includes(teamGroupFilter)?teamGroupFilter:'A')">Sửa bảng đấu</button>
          <button type="button" class="btn btn-xs btn-emerald" onclick="saveAndLockGroupsRealtime()">Lưu &amp; Chốt bảng đấu (Realtime)</button>
          <button type="button" class="btn btn-xs" onclick="toggleGroupsLock()">${locked ? 'Mở khóa sửa bảng' : 'Khóa nhanh'}</button>
          ${!locked ? `<button class="btn btn-xs" onclick="clearAllTeamGroups()">Gỡ hết khỏi bảng</button>` : ''}
        </div>
        <div class="chip-bar">
          <input type="text" id="adminTeamSearchInput" class="input-inline" style="flex:1;min-width:240px;"
            placeholder="Tìm theo Tên đội, Tag, Khoa, Lớp, Họ tên, Mã SV hoặc SĐT Zalo..."
            value="${escHtml(teamSearchQuery)}" oninput="onAdminTeamSearchInput(this.value);">
          <select class="select-inline" onchange="teamGroupFilter=this.value;renderView();">
            <option value="ALL" ${teamGroupFilter === 'ALL' ? 'selected' : ''}>Tất cả bảng</option>
            ${GROUP_OPTIONS.map(g => `<option value="${g}" ${teamGroupFilter === g ? 'selected' : ''}>Chỉ Bảng ${g} (${groupCounts[g]}/${sizes[g]})</option>`).join('')}
            <option value="UNASSIGNED" ${teamGroupFilter === 'UNASSIGNED' ? 'selected' : ''}>Chưa gán bảng (${groupCounts['']})</option>
          </select>
          <select class="select-inline" onchange="teamFilterMode=this.value;renderView();">
            <option value="ALL" ${teamFilterMode === 'ALL' ? 'selected' : ''}>Tất cả (${allTeams.length} đội)</option>
            <option value="READY" ${teamFilterMode === 'READY' ? 'selected' : ''}>Đã đủ Check-in (5/5)</option>
            <option value="NOT_READY" ${teamFilterMode === 'NOT_READY' ? 'selected' : ''}>Chưa đủ 5/5</option>
            <option value="DQ" ${teamFilterMode === 'DQ' ? 'selected' : ''}>Bị loại (DQ)</option>
          </select>
          <div class="bt-seg">
            <button class="btn btn-xs ${teamViewMode === 'detail' ? 'btn-gold' : ''}" onclick="teamViewMode='detail';renderView();">Chi tiết thành viên</button>
            <button class="btn btn-xs ${teamViewMode === 'compact' ? 'btn-gold' : ''}" onclick="teamViewMode='compact';renderView();">Bảng gọn</button>
          </div>
          ${teamViewMode === 'detail' ? `
            <button class="btn btn-xs" onclick="setAllTeamCardsExpanded(true)">Mở tất cả</button>
            <button class="btn btn-xs" onclick="setAllTeamCardsExpanded(false)">Thu gọn tất cả</button>
          ` : ''}
        </div>
        <div id="adminTeamsListHost">${listBodyHtml}</div>
      </div>
    </div>
  `;
}

function quickCheckinFullTeam(tid) {
  if (!requirePinUnlocked()) return;
  const t = STATE.teams[tid];
  if (!t) return;
  pushUndoSnapshot();
  t.members.slice(0, 5).forEach(m => { m.status = 'checked_in'; });
  addAudit('CHECKIN', `Check-in đủ 5 thành viên chính cho ${getTeamDisplay(tid)}`);
  saveState();
  renderAll();
  showToast(`Đã check-in đủ 5/5 cho ${t.name}.`, 'success');
}

function quickCheckinAllTeams() {
  if (!requirePinUnlocked()) return;
  if (!confirm('Đánh dấu ĐÃ CHECK-IN đủ 5 thành viên chính cho TẤT CẢ các đội chưa bị loại?')) return;
  pushUndoSnapshot();
  Object.values(STATE.teams).forEach(t => {
    if (t.status !== 'dq') t.members.slice(0, 5).forEach(m => { m.status = 'checked_in'; });
  });
  addAudit('CHECKIN', 'Check-in nhanh toàn bộ các đội đang hoạt động.');
  saveState();
  renderAll();
  showToast('Đã check-in đủ 5/5 cho toàn bộ đội.', 'success');
}

function resetAllTeamsCheckin() {
  if (!requirePinUnlocked()) return;
  const totalT = Object.keys(STATE.teams || {}).length;
  if (!confirm(`Đặt lại trạng thái Check-in của toàn bộ thành viên ${totalT} đội về "Chưa check-in"?`)) return;
  pushUndoSnapshot();
  Object.values(STATE.teams).forEach(t => {
    (t.members || []).forEach(m => { m.status = 'pending'; });
  });
  saveState();
  renderAll();
  showToast('Đã đặt lại check-in tất cả đội về Chưa check-in.', 'info');
}

let editingTeamMembersDraft = [];

function renderTeamEditMembersTable() {
  const host = document.getElementById('teamEditMembersHost');
  if (!host) return;
  const rows = editingTeamMembersDraft.map((m, idx) => {
    const rolePill = idx === 0
      ? '<span class="tr-role-pill role-cap">Đội trưởng</span>'
      : (idx < 5
        ? '<span class="tr-role-pill role-main">Chính</span>'
        : '<span class="tr-role-pill role-sub">Dự bị</span>');
    return `
      <tr>
        <td class="rank-cell">${idx + 1}</td>
        <td>${rolePill}</td>
        <td><input type="text" class="input-inline" style="width:100%;min-width:135px;" value="${escHtml(m.name || '')}" placeholder="Họ và tên..." oninput="editingTeamMembersDraft[${idx}].name=this.value"></td>
        <td><input type="text" class="input-inline" style="width:100%;min-width:115px;" value="${escHtml(m.ign || '')}" placeholder="Ingame..." oninput="editingTeamMembersDraft[${idx}].ign=this.value"></td>
        <td><input type="text" class="input-inline" style="width:100%;min-width:135px;font-family:var(--font-mono);" value="${escHtml(m.uid || '')}" placeholder="UID..." oninput="editingTeamMembersDraft[${idx}].uid=this.value"></td>
        <td><input type="text" class="input-inline" style="width:100%;min-width:105px;" value="${escHtml(m.studentId || '')}" placeholder="Mã SV..." oninput="editingTeamMembersDraft[${idx}].studentId=this.value"></td>
        <td><input type="text" class="input-inline" style="width:100%;min-width:105px;" value="${escHtml(m.lop || '')}" placeholder="Lớp..." oninput="editingTeamMembersDraft[${idx}].lop=this.value"></td>
        <td><input type="text" class="input-inline" style="width:100%;min-width:140px;" value="${escHtml(m.khoa || '')}" placeholder="Khoa..." oninput="editingTeamMembersDraft[${idx}].khoa=this.value"></td>
        <td>
          <select class="select-inline" onchange="editingTeamMembersDraft[${idx}].status=this.value">
            <option value="pending" ${m.status === 'pending' ? 'selected' : ''}>Chưa check-in</option>
            <option value="checked_in" ${m.status === 'checked_in' ? 'selected' : ''}>Đã check-in</option>
            <option value="late" ${m.status === 'late' ? 'selected' : ''}>Đến muộn</option>
            <option value="absent" ${m.status === 'absent' ? 'selected' : ''}>Vắng</option>
          </select>
        </td>
        <td>
          <button type="button" class="btn btn-xs btn-red" onclick="removeMemberRowInTeamModal(${idx})" ${editingTeamMembersDraft.length <= 1 ? 'disabled' : ''}>Xóa</button>
        </td>
      </tr>
    `;
  }).join('');

  host.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
      <strong style="font-size:12px;color:var(--accent);text-transform:uppercase;">Danh sách thành viên (${editingTeamMembersDraft.length} thành viên — Đầy đủ thông tin)</strong>
      <button type="button" class="btn btn-xs btn-emerald" onclick="addMemberRowInTeamModal()">+ Thêm thành viên</button>
    </div>
    <div class="table-wrap">
      <table class="esports-table">
        <thead><tr><th>STT</th><th>Vai trò</th><th class="text-left">Họ và tên</th><th class="text-left">Ingame</th><th>UID</th><th>Mã SV</th><th class="text-left">Lớp</th><th class="text-left">Khoa</th><th>Check-in</th><th>Xóa</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function addMemberRowInTeamModal() {
  const t = STATE.teams[editingTeamId];
  editingTeamMembersDraft.push({
    slot: editingTeamMembersDraft.length + 1,
    isSub: editingTeamMembersDraft.length >= 5,
    name: '',
    ign: '',
    uid: '',
    studentId: '',
    lop: '',
    khoa: t?.faculty || '',
    className: '',
    status: 'pending'
  });
  renderTeamEditMembersTable();
}

function removeMemberRowInTeamModal(idx) {
  if (editingTeamMembersDraft.length <= 1) return;
  editingTeamMembersDraft.splice(idx, 1);
  renderTeamEditMembersTable();
}

function openTeamEditModal(tid) {
  const t = STATE.teams[tid];
  if (!t) return;
  editingTeamId = tid;
  editingTeamMembersDraft = (t.members || []).map((m, idx) => {
    const sp = (m.lop || m.khoa) ? { lop: m.lop || '', khoa: m.khoa || '' } : splitClassAndFaculty(m.className, t.faculty);
    return { ...deepClone(m), slot: idx + 1, lop: sp.lop, khoa: sp.khoa };
  });

  const historyMatches = getTeamMatchHistory(tid);
  const histHtml = historyMatches.length ? `
    <div style="margin-top:14px;">
      <div style="font-size:11.5px;font-weight:800;color:var(--gold);text-transform:uppercase;margin-bottom:6px;">Lịch sử &amp; Lịch thi đấu của đội (${historyMatches.length} trận)</div>
      <div class="table-wrap">
        <table class="esports-table">
          <thead><tr><th>Mã trận</th><th>Vòng</th><th class="text-left">Đối thủ</th><th>Tỷ số</th><th>Trạng thái</th></tr></thead>
          <tbody>
            ${historyMatches.map(hm => {
              const isA = hm.teamAId === tid;
              const opp = isA ? hm.teamBId : hm.teamAId;
              const myS = isA ? hm.scoreA : hm.scoreB;
              const opS = isA ? hm.scoreB : hm.scoreA;
              const resTag = hm.status === 'completed'
                ? (hm.winnerId === tid ? '<span class="badge badge-pass">THẮNG</span>' : '<span class="badge badge-elim">THUA</span>')
                : (hm.status === 'live' ? '<span class="badge badge-gold">LIVE</span>' : '<span class="badge badge-neutral">CHƯA ĐẤU</span>');
              return `<tr style="cursor:pointer;" onclick="closeModal('modalTeamEdit');openMatchModal('${hm.id}')">
                <td class="rank-cell">${escHtml(hm.id)}</td>
                <td>${escHtml(hm.roundName)}</td>
                <td class="text-left">${escHtml(getTeamDisplay(opp, 'Chờ xác định'))}</td>
                <td style="font-family:var(--font-mono);font-weight:800;">${myS} - ${opS}</td>
                <td>${resTag}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  ` : '';

  document.getElementById('teamModalTitle').textContent = `HỒ SƠ ĐỘI TUYỂN — ${getTeamDisplay(tid)} (Seed #${t.seed})`;
  document.getElementById('teamModalBody').innerHTML = `
    <div style="display:grid;grid-template-columns:2fr 0.9fr 1.4fr 1fr;gap:8px;margin-bottom:8px;">
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Tên đội tuyển</label>
        <input type="text" id="edTeamName" class="input-inline" style="width:100%;" value="${escHtml(t.name)}">
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Tag viết tắt</label>
        <input type="text" id="edTeamTag" class="input-inline" style="width:100%;" maxlength="8" value="${escHtml(t.tag)}">
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Khoa / Đơn vị</label>
        <input type="text" id="edTeamFaculty" class="input-inline" style="width:100%;" value="${escHtml(t.faculty || '')}">
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Cọc riêng (VNĐ)</label>
        <input type="number" id="edTeamDeposit" class="input-inline" style="width:100%;" step="50000" placeholder="${STATE.settings.defaultDeposit}" value="${t.deposit !== null && t.deposit !== undefined ? t.deposit : ''}">
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1.2fr 1fr 1.2fr 1fr;gap:8px;margin-bottom:14px;">
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Đội trưởng</label>
        <input type="text" id="edTeamCaptainName" class="input-inline" style="width:100%;" value="${escHtml(t.captainName || '')}" placeholder="Họ tên đội trưởng...">
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">SĐT Đội trưởng</label>
        <input type="text" id="edTeamPhone" class="input-inline" style="width:100%;" value="${escHtml(t.captainPhone || '')}">
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Lãnh đội / Liên hệ 2</label>
        <input type="text" id="edTeamLeaderName" class="input-inline" style="width:100%;" value="${escHtml(t.leaderName || '')}" placeholder="Họ tên lãnh đội...">
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">SĐT Lãnh đội</label>
        <input type="text" id="edTeamLeaderPhone" class="input-inline" style="width:100%;" value="${escHtml(t.leaderPhone || '')}">
      </div>
    </div>
    <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin-bottom:12px;padding:8px 10px;background:var(--bg-surface);border:1px solid var(--border);border-radius:5px;font-size:12px;">
      <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
        <input type="checkbox" id="edTeamDepositPaid" ${t.depositPaid !== false ? 'checked' : ''}>
        <span>Đã đóng tiền cọc</span>
      </label>
      <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
        <input type="checkbox" id="edTeamDepositRefunded" ${t.depositRefunded ? 'checked' : ''}>
        <span>Đã hoàn cọc sau giải</span>
      </label>
      <div style="margin-left:auto;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <span style="color:var(--text-muted);">Bảng:</span>
        <select id="edTeamGroup" class="select-inline" style="padding:3px 6px;font-size:11.5px;" onchange="refreshTeamModalPosOptions()">
          <option value="" ${!t.group ? 'selected' : ''}>— Chưa gán —</option>
          ${GROUP_OPTIONS.map(g => `<option value="${g}" ${t.group === g ? 'selected' : ''}>Bảng ${g}</option>`).join('')}
        </select>
        <span style="color:var(--text-muted);">Vị trí:</span>
        <select id="edTeamGroupPos" class="select-inline" style="padding:3px 6px;font-size:11.5px;"></select>
        <span style="color:var(--text-muted);">Trạng thái:</span>
        <select id="edTeamStatus" class="select-inline" style="padding:3px 8px;font-size:11.5px;">
          <option value="active" ${t.status !== 'dq' ? 'selected' : ''}>Đang thi đấu (Active)</option>
          <option value="dq" ${t.status === 'dq' ? 'selected' : ''}>Bị loại (DQ)</option>
        </select>
      </div>
    </div>
    <div id="teamEditMembersHost"></div>
    ${histHtml}
  `;
  refreshTeamModalPosOptions(Number(t.groupPos) || 0);
  renderTeamEditMembersTable();
  openModal('modalTeamEdit');
}

function refreshTeamModalPosOptions(preferredPos = null) {
  const gSel = document.getElementById('edTeamGroup');
  const pSel = document.getElementById('edTeamGroupPos');
  if (!gSel || !pSel) return;
  const g = gSel.value;
  if (!GROUP_OPTIONS.includes(g)) {
    pSel.innerHTML = '<option value="0">— Chọn bảng trước —</option>';
    pSel.disabled = true;
    return;
  }
  pSel.disabled = false;
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const cap = sizes[g] || 16;
  const curVal = preferredPos !== null ? preferredPos : (Number(pSel.value) || Number(STATE.teams?.[editingTeamId]?.groupPos) || 0);
  const opts = ['<option value="0">— Tự động —</option>'];
  for (let p = 1; p <= cap; p++) {
    opts.push(`<option value="${p}" ${curVal === p ? 'selected' : ''}>${escHtml(getGroupSlotLabel(g, p))}</option>`);
  }
  pSel.innerHTML = opts.join('');
}

function saveTeamEditModal() {
  if (!requirePinUnlocked()) return;
  const t = STATE.teams[editingTeamId];
  if (!t) return;
  pushUndoSnapshot();
  t.name = (document.getElementById('edTeamName')?.value || '').trim() || t.name;
  t.tag = (document.getElementById('edTeamTag')?.value || '').trim().toUpperCase() || t.tag;
  t.faculty = (document.getElementById('edTeamFaculty')?.value || '').trim();
  const edCap = (document.getElementById('edTeamCaptainName')?.value || '').trim();
  if (edCap) t.captainName = edCap;
  t.captainPhone = (document.getElementById('edTeamPhone')?.value || '').trim();
  t.leaderName = (document.getElementById('edTeamLeaderName')?.value || '').trim();
  t.leaderPhone = (document.getElementById('edTeamLeaderPhone')?.value || '').trim();
  const depRaw = (document.getElementById('edTeamDeposit')?.value || '').trim();
  t.deposit = depRaw === '' ? null : Math.max(0, Number(depRaw) || 0);
  t.depositPaid = !!document.getElementById('edTeamDepositPaid')?.checked;
  t.depositRefunded = !!document.getElementById('edTeamDepositRefunded')?.checked;
  t.status = document.getElementById('edTeamStatus')?.value || 'active';
  const edG = document.getElementById('edTeamGroup')?.value || '';
  const edPos = Number(document.getElementById('edTeamGroupPos')?.value || 0);
  assignTeamGroupAndPos(t.id, edG, edPos);
  t.members = editingTeamMembersDraft.map((m, idx) => {
    const lop = (m.lop || '').trim();
    const khoa = (m.khoa || '').trim();
    return {
      ...m,
      slot: idx + 1,
      isSub: idx >= 5,
      name: (m.name || '').trim(),
      ign: (m.ign || '').trim(),
      uid: (m.uid || '').trim(),
      studentId: (m.studentId || '').trim(),
      lop,
      khoa,
      className: [lop, khoa].filter(Boolean).join(' - '),
      status: m.status || 'pending'
    };
  });
  if (!edCap && t.members[0]?.name) t.captainName = t.members[0].name;
  addAudit('TEAM', `Cập nhật đội hình ${getTeamDisplay(t.id)} (${t.members.length} thành viên)`);
  saveState();
  closeModal('modalTeamEdit');
  renderAll();
  showToast(`Đã lưu đội hình ${t.name} (${t.members.length} thành viên).`, 'success');
}

function openBulkImportTeamsModal() {
  if (!requirePinUnlocked()) return;
  if (typeof PENDING_IMPORT_TEAMS !== 'undefined') PENDING_IMPORT_TEAMS = [];
  const statusEl = document.getElementById('bulkImportStatus');
  const prevEl = document.getElementById('bulkImportPreview');
  if (statusEl) statusEl.innerHTML = '';
  if (prevEl) prevEl.innerHTML = '';
  const ta = document.getElementById('bulkTeamsTextarea');
  if (ta) ta.value = '';
  openModal('modalBulkTeams');
}

function applyBulkImportTeams() {
  if (!requirePinUnlocked()) return;
  const lines = (document.getElementById('bulkTeamsTextarea')?.value || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  if (!lines.length) return;
  pushUndoSnapshot();
  const ordered = Object.values(STATE.teams).sort((a, b) => a.seed - b.seed);
  lines.slice(0, ordered.length).forEach((line, idx) => {
    const parts = line.split(/\t|\|/).map(s => s.trim());
    const t = ordered[idx];
    if (parts[0]) t.name = parts[0];
    if (parts[1]) t.tag = parts[1].toUpperCase();
    if (parts[2] !== undefined) t.faculty = parts[2];
    if (parts[3] !== undefined) t.captainPhone = parts[3];
  });
  addAudit('TEAM', `Nhập hàng loạt thông tin ${Math.min(lines.length, ordered.length)} đội tuyển.`);
  saveState();
  closeModal('modalBulkTeams');
  renderAll();
  showToast(`Đã cập nhật ${Math.min(lines.length, ordered.length)} đội tuyển.`, 'success');
}

/* ==================== 4. 5v5 STATION HALL SEATING MAP ==================== */
function renderStationsView(root, editable = true) {
  const readyMatches = Object.values(STATE.matches || {}).filter(m => m.status !== 'completed' && (m.teamAId || m.teamBId));
  const finishedStationCount = (STATE.stations || []).filter(st => st.matchId && STATE.matches?.[st.matchId]?.status === 'completed').length;

  const cardsHtml = (STATE.stations || []).map(st => {
    const m = st.matchId ? STATE.matches[st.matchId] : null;
    const isLive = m && m.status === 'live';
    const isDone = m && m.status === 'completed';
    const cardCls = isLive ? 'st-live' : (m ? 'st-ready' : '');
    const stBadge = isLive
      ? '<span class="badge badge-gold">ĐANG THI ĐẤU</span>'
      : (isDone
        ? '<span class="badge badge-pass">ĐÃ XONG (CHỜ TRẢ BÀN)</span>'
        : (m ? '<span class="badge badge-playing">ĐÃ XẾP TRẬN</span>' : '<span class="badge badge-neutral">BÀN TRỐNG</span>'));

    const buildSeatDots = (teamId, side) => {
      const mems = (STATE.teams?.[teamId]?.members || []).slice(0, 5);
      return [0, 1, 2, 3, 4].map(idx => {
        const mem = mems[idx];
        const ckCls = mem?.status === 'checked_in' ? 'ck-ok' : (mem?.status === 'late' ? 'ck-late' : (mem?.status === 'absent' ? 'ck-abs' : ''));
        const tip = mem ? `${mem.name || 'Thành viên ' + (idx + 1)} (${getMemberCheckinMeta(mem.status).label})` : `Ghế ${idx + 1}`;
        return `<span class="seat-dot ${side} ${ckCls}" title="${escHtml(tip)}">${idx + 1}</span>`;
      }).join('');
    };

    const selectHtml = editable ? `
      <select class="select-inline" style="width:100%;font-size:11.5px;" onchange="assignStationDirect('${st.id}',this.value)">
        <option value="">-- Trống / Chọn trận xếp vào bàn này --</option>
        ${m && m.status === 'completed' ? `<option value="${m.id}" selected>${m.id} (ĐÃ XONG): ${escHtml(getTeamDisplay(m.teamAId))} ${m.scoreA}-${m.scoreB} ${escHtml(getTeamDisplay(m.teamBId))}</option>` : ''}
        ${readyMatches.map(rm => `<option value="${rm.id}" ${st.matchId === rm.id ? 'selected' : ''}>${rm.id} (${rm.roundName}): ${escHtml(getTeamDisplay(rm.teamAId))} vs ${escHtml(getTeamDisplay(rm.teamBId))}</option>`).join('')}
      </select>
    ` : '';

    const refSelectHtml = editable ? `
      <select class="select-inline" style="font-size:11px;padding:3px 6px;" title="Trọng tài phụ trách bàn" onchange="assignStationReferee('${st.id}',this.value)">
        <option value="">-- Trọng tài bàn --</option>
        ${(STATE.referees || []).map(r => `<option value="${escHtml(r.name)}" ${st.refereeName === r.name ? 'selected' : ''}>${escHtml(r.name)}</option>`).join('')}
      </select>
    ` : (st.refereeName ? `<span style="font-size:11px;color:var(--text-muted);">TT: ${escHtml(st.refereeName)}</span>` : '');

    return `
      <div class="station-card ${cardCls}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
          <div>
            <strong style="font-size:14px;">${escHtml(st.name)}</strong>
            <span style="font-size:11px;color:var(--text-muted);margin-left:6px;">${escHtml(st.zone)}</span>
          </div>
          ${stBadge}
        </div>
        ${m ? `
          <div style="font-family:var(--font-mono);font-size:11.5px;color:var(--gold);display:flex;justify-content:space-between;margin-bottom:6px;">
            <span>${escHtml(m.id)} · ${escHtml(m.roundName)} (BO${m.bo})</span>
            <strong>${m.scoreA} - ${m.scoreB}</strong>
          </div>
        ` : `<div style="font-size:11.5px;color:var(--text-dim);margin-bottom:6px;">Chưa phân bổ cặp đấu</div>`}

        <div class="station-seats-row">
          <div class="station-side blue">
            <div style="font-size:10px;font-weight:800;color:#60a5fa;text-transform:uppercase;">Đội Xanh (5 ghế)</div>
            <div style="font-weight:700;font-size:12px;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              ${m ? escHtml(getTeamDisplay(m.teamAId)) : 'Trống'}
            </div>
            <div class="seat-dots">${buildSeatDots(m?.teamAId, 'blue')}</div>
          </div>
          <div style="font-family:var(--font-mono);font-weight:900;color:var(--text-muted);font-size:11px;">VS</div>
          <div class="station-side red">
            <div style="font-size:10px;font-weight:800;color:#f87171;text-transform:uppercase;">Đội Đỏ (5 ghế)</div>
            <div style="font-weight:700;font-size:12px;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              ${m ? escHtml(getTeamDisplay(m.teamBId)) : 'Trống'}
            </div>
            <div class="seat-dots">${buildSeatDots(m?.teamBId, 'red')}</div>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:8px;">
          ${refSelectHtml}
          <div style="display:flex;gap:4px;">
            ${editable ? `<button class="btn btn-xs btn-emerald" title="Mở giao diện Trọng tài bàn cho điện thoại" onclick="openRefereePortal('${escHtml(st.id)}')">ĐT Bàn</button>` : ''}
            ${editable && m ? `<button class="btn btn-xs btn-gold" onclick="openMatchModal('${m.id}')">Mở trận</button>` : ''}
          </div>
        </div>

        ${editable ? `<div style="margin-top:6px;">${selectHtml}</div>` : ''}
      </div>
    `;
  }).join('');

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">SƠ ĐỒ KHU VỰC BÀN THI ĐẤU 5v5 (${(STATE.stations || []).length} BÀN)</h2>
        </div>
        ${editable ? `
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-sm btn-emerald" onclick="autoAssignReadyMatchesToStations()">Tự động xếp trận vào bàn trống</button>
            ${finishedStationCount ? `<button class="btn btn-sm btn-red" onclick="releaseCompletedStations()">Giải phóng ${finishedStationCount} bàn đã xong</button>` : ''}
            <button class="btn btn-sm btn-cyan" onclick="addStationSlot()">Thêm Bàn đấu</button>
            <button class="btn btn-sm btn-gold" onclick="openLedDirect('stations')">Chiếu Bàn đấu lên LED</button>
          </div>
        ` : '<span class="badge badge-playing">Mỗi bàn gồm Đội Xanh (5 ghế) đối diện Đội Đỏ (5 ghế)</span>'}
      </div>
      <div class="card-body">
        <div class="station-grid">${cardsHtml}</div>
      </div>
    </div>
  `;
}

function assignStationReferee(stationId, refName) {
  if (!requirePinUnlocked()) return;
  const st = STATE.stations.find(s => s.id === stationId);
  if (!st) return;
  st.refereeName = refName || '';
  if (st.matchId && STATE.matches[st.matchId] && !STATE.matches[st.matchId].refereeName) {
    STATE.matches[st.matchId].refereeName = refName || '';
  }
  saveState();
  renderAll();
}

function releaseCompletedStations() {
  if (!requirePinUnlocked()) return;
  pushUndoSnapshot();
  let cnt = 0;
  (STATE.stations || []).forEach(st => {
    if (st.matchId && STATE.matches?.[st.matchId]?.status === 'completed') {
      st.matchId = null;
      cnt++;
    }
  });
  addAudit('STATION', `Giải phóng ${cnt} bàn thi đấu đã kết thúc.`);
  saveState();
  renderAll();
  showToast(`Đã giải phóng ${cnt} bàn thi đấu.`, 'success');
}

function autoAssignReadyMatchesToStations() {
  if (!requirePinUnlocked()) return;
  const freeStations = (STATE.stations || []).filter(s => !s.matchId);
  if (!freeStations.length) { showToast('Tất cả bàn thi đấu hiện đều đang có trận.', 'warn'); return; }
  const queued = Object.values(STATE.matches || {})
    .filter(m => m.status !== 'completed' && m.teamAId && m.teamBId && !m.stationId)
    .sort((a, b) => {
      const ob = { upper: 1, lower: 2, group_final: 3, grand_final: 4 };
      return (ob[a.bracket] ?? 9) - (ob[b.bracket] ?? 9) || a.roundIndex - b.roundIndex || a.order - b.order;
    });
  if (!queued.length) { showToast('Không có trận sẵn sàng nào chưa được xếp bàn.', 'info'); return; }

  pushUndoSnapshot();
  let assigned = 0;
  for (let i = 0; i < Math.min(freeStations.length, queued.length); i++) {
    freeStations[i].matchId = queued[i].id;
    queued[i].stationId = freeStations[i].id;
    if (freeStations[i].refereeName && !queued[i].refereeName) queued[i].refereeName = freeStations[i].refereeName;
    assigned++;
  }
  addAudit('STATION', `Tự động phân bổ ${assigned} trận sẵn sàng vào các bàn thi đấu trống.`);
  saveState();
  renderAll();
  showToast(`Đã tự động xếp ${assigned} trận vào bàn trống.`, 'success');
}

function assignStationDirect(stationId, matchId) {
  if (!requirePinUnlocked()) { renderView(); return; }
  pushUndoSnapshot();
  const st = STATE.stations.find(s => s.id === stationId);
  if (!st) return;
  if (st.matchId && STATE.matches[st.matchId]) STATE.matches[st.matchId].stationId = '';
  if (matchId) {
    STATE.stations.forEach(s => { if (s.matchId === matchId) s.matchId = null; });
    st.matchId = matchId;
    if (STATE.matches[matchId]) STATE.matches[matchId].stationId = stationId;
  } else {
    st.matchId = null;
  }
  saveState();
  renderAll();
}

function addStationSlot() {
  if (!requirePinUnlocked()) return;
  const n = (STATE.stations || []).length + 1;
  STATE.stations.push({
    id: `ST-${String(n).padStart(2, '0')}`,
    name: `Bàn đấu ${String(n).padStart(2, '0')}`,
    zone: n % 2 === 1 ? 'Khu A (Trái)' : 'Khu B (Phải)',
    matchId: null,
    refereeName: ''
  });
  saveState();
  renderAll();
}

/* ==================== 5. AOV PENALTIES & TEAM DEPOSIT SETTLEMENT ==================== */
let violEvidenceDataUrl = null;
let penaltyTabMode = 'rules'; // 'rules' | 'deposits'
let depositFilterMode = 'ALL'; // 'ALL' | 'UNREFUNDED' | 'REFUNDED' | 'FINED'

function renderPenaltiesView(root) {
  const allT = Object.values(STATE.teams || {}).sort((a, b) => (a.seed || 99) - (b.seed || 99));
  const violations = STATE.violations || [];
  let sumBase = 0, sumFine = 0, dqCount = 0, refundedCount = 0;
  allT.forEach(t => {
    const s = getTeamViolationSummary(t.id);
    sumBase += s.depositBase; sumFine += s.totalFine;
    if (s.isDQ) dqCount++;
    if (t.depositRefunded) refundedCount++;
  });

  const tabsHtml = `
    <div class="chip-bar" style="margin-bottom:14px;">
      <button class="subtab-chip ${penaltyTabMode === 'rules' ? 'active' : ''}" onclick="penaltyTabMode='rules';renderView();">
        Quy định &amp; Biên bản xử phạt (${violations.length})
      </button>
      <button class="subtab-chip ${penaltyTabMode === 'deposits' ? 'active' : ''}" onclick="penaltyTabMode='deposits';renderView();">
        Bảng Quyết toán Tiền cọc (${refundedCount}/${allT.length} đã hoàn)
      </button>
    </div>
  `;

  let contentHtml = '';
  if (penaltyTabMode === 'deposits') {
    const filteredTeams = allT.filter(t => {
      const s = getTeamViolationSummary(t.id);
      if (depositFilterMode === 'UNREFUNDED') return !t.depositRefunded && s.depositRemaining > 0;
      if (depositFilterMode === 'REFUNDED') return !!t.depositRefunded;
      if (depositFilterMode === 'FINED') return s.totalFine > 0;
      return true;
    });
    contentHtml = `
      <div class="card">
        <div class="card-header">
          <div class="card-title-group">
            <h2 class="card-title">BẢNG QUYẾT TOÁN TIỀN CỌC (${allT.length} ĐỘI)</h2>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <select class="select-inline" onchange="depositFilterMode=this.value;renderView();">
              <option value="ALL" ${depositFilterMode === 'ALL' ? 'selected' : ''}>Tất cả đội (${allT.length})</option>
              <option value="UNREFUNDED" ${depositFilterMode === 'UNREFUNDED' ? 'selected' : ''}>Chưa hoàn cọc</option>
              <option value="REFUNDED" ${depositFilterMode === 'REFUNDED' ? 'selected' : ''}>Đã hoàn cọc</option>
              <option value="FINED" ${depositFilterMode === 'FINED' ? 'selected' : ''}>Có bị trừ cọc</option>
            </select>
            <button class="btn btn-sm btn-cyan" onclick="exportTeamsDepositsCsv()">Xuất phiếu Quyết toán (.CSV)</button>
          </div>
        </div>
        <div class="card-body">
          <div class="table-wrap">
            <table class="esports-table">
              <thead>
                <tr>
                  <th>Seed</th>
                  <th class="text-left">Đội tuyển</th>
                  <th>Đã đóng cọc</th>
                  <th>Cọc ban đầu</th>
                  <th>Tổng phạt</th>
                  <th>Hoàn trả</th>
                  <th>Đã hoàn cọc</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                ${filteredTeams.map(t => {
                  const s = getTeamViolationSummary(t.id);
                  return `
                    <tr class="${s.isDQ ? 'row-elim' : (t.depositRefunded ? 'row-pass' : '')}">
                      <td class="rank-cell">#${t.seed}</td>
                      <td class="text-left">
                        <strong>${escHtml(getTeamDisplay(t.id))}</strong>
                        ${s.count ? `<span class="badge badge-elim" style="margin-left:6px;">${s.count} lỗi</span>` : ''}
                      </td>
                      <td><input type="checkbox" ${t.depositPaid !== false ? 'checked' : ''} onchange="toggleTeamDepositFlag('${t.id}','depositPaid',this.checked)"></td>
                      <td style="font-family:var(--font-mono);">${formatVnd(s.depositBase)}</td>
                      <td style="font-family:var(--font-mono);color:${s.totalFine ? 'var(--red)' : 'var(--text-muted)'};">${s.totalFine ? '-' + formatVnd(s.totalFine) : '0đ'}</td>
                      <td style="font-family:var(--font-mono);font-weight:800;color:${s.depositRemaining ? 'var(--emerald)' : 'var(--red)'};">${formatVnd(s.depositRemaining)}</td>
                      <td>
                        <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;font-size:11.5px;">
                          <input type="checkbox" ${t.depositRefunded ? 'checked' : ''} onchange="toggleTeamDepositFlag('${t.id}','depositRefunded',this.checked)">
                          <span>${t.depositRefunded ? 'Đã hoàn' : 'Chưa'}</span>
                        </label>
                      </td>
                      <td>
                        <button class="btn btn-xs btn-red" onclick="openViolationModal('${t.id}')">Phạt</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } else {
    const rulesList = getPenaltyRules();
    const rulesRows = rulesList.map((r, rIdx) => `
      <tr>
        <td class="rank-cell" style="vertical-align:top;">${rIdx + 1}</td>
        <td class="text-left" style="vertical-align:top;">
          <strong>${escHtml(r.title)}</strong>${r.subDesc ? ` <span style="font-style:italic;color:var(--text-muted);">(${escHtml(r.subDesc)})</span>` : ''}
        </td>
        <td class="text-left" style="vertical-align:top;color:var(--text-secondary);">
          ${(r.lines || [r.summary]).map(l => `<div style="padding:2px 0;">${escHtml(l)}</div>`).join('')}
        </td>
        <td style="vertical-align:top;">
          <div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap;">
            <button class="btn btn-xs btn-red" onclick="openViolationModal(null,'${escHtml(r.code)}')">Áp dụng</button>
            <button class="btn btn-xs btn-gold" onclick="openPenaltyRuleModal(${rIdx})">Sửa</button>
            <button class="btn btn-xs" onclick="deletePenaltyRule(${rIdx})">Xóa</button>
          </div>
        </td>
      </tr>
    `).join('');

    const histRows = violations.map(v => {
      const fine = (v.disqualified && !v.fineAmount) ? getTeamDepositBase(v.teamId) : Number(v.fineAmount || 0);
      return `
        <tr class="${v.disqualified ? 'row-elim' : ''}">
          <td style="font-family:var(--font-mono);font-size:11.5px;">${escHtml(v.ts)}</td>
          <td class="text-left"><strong>${escHtml(getTeamDisplay(v.teamId))}</strong></td>
          <td class="text-left">
            #${v.ruleStt}. ${escHtml(v.ruleTitle)} (Lần ${v.offenseCount})
            ${v.note ? `<div style="font-size:11px;color:var(--text-muted);">${escHtml(v.note)}</div>` : ''}
            ${v.referee ? `<div style="font-size:10.5px;color:var(--accent);">TT: ${escHtml(v.referee)}</div>` : ''}
          </td>
          <td class="text-left" style="color:${v.disqualified ? 'var(--red)' : 'var(--gold)'};font-weight:700;">${escHtml(v.actionSummary)}</td>
          <td style="font-family:var(--font-mono);font-weight:700;color:var(--red);">${fine ? '-' + formatVnd(fine) : '0đ'}</td>
          <td>
            ${v.evidenceUrl ? `<button class="btn btn-xs btn-cyan" onclick="openLightboxImage('${escHtml(v.evidenceUrl)}','Bằng chứng xử phạt — ${escHtml(getTeamDisplay(v.teamId))}')">Xem ảnh</button>` : '<span style="color:var(--text-dim);font-size:11px;">—</span>'}
          </td>
          <td><button class="btn btn-xs" onclick="revokeViolation('${v.id}')">Huỷ</button></td>
        </tr>
      `;
    }).join('');

    contentHtml = `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">BẢNG QUY ĐỊNH XỬ PHẠT — LIÊN QUÂN MOBILE (${rulesList.length} QUY ĐỊNH)</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-sm btn-gold" onclick="openPenaltyRuleModal(-1)">+ Thêm quy định</button>
            <button class="btn btn-sm btn-red" onclick="openViolationModal()">Lập biên bản xử phạt</button>
          </div>
        </div>
        <div class="card-body">
          <div class="table-wrap">
            <table class="esports-table">
              <thead><tr><th>STT</th><th class="text-left">Lỗi vi phạm</th><th class="text-left">Hình thức xử phạt chính thức</th><th>Thao tác</th></tr></thead>
              <tbody>${rulesRows}</tbody>
            </table>
          </div>
          <div class="alert-banner alert-gold" style="margin-top:12px;margin-bottom:0;font-style:italic;">${escHtml(AOV_PENALTY_FOOTNOTE)}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">LỊCH SỬ BIÊN BẢN XỬ PHẠT (${violations.length})</h2>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <label style="font-size:11.5px;color:var(--text-muted);">Cọc mặc định/đội:</label>
            <input type="number" class="input-inline" style="width:120px;text-align:right;" step="50000" value="${STATE.settings.defaultDeposit}" onchange="STATE.settings.defaultDeposit=Math.max(0,Number(this.value)||0);saveState();renderAll();">
          </div>
        </div>
        <div class="card-body">
          <div class="table-wrap">
            <table class="esports-table">
              <thead><tr><th>Thời gian</th><th class="text-left">Đội vi phạm</th><th class="text-left">Lỗi &amp; Ghi chú</th><th class="text-left">Quyết định áp dụng</th><th>Trừ cọc</th><th>Bằng chứng</th><th>Huỷ</th></tr></thead>
              <tbody>${histRows || '<tr><td colspan="7" style="padding:20px;color:var(--text-muted);">Chưa có biên bản xử phạt nào.</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  root.innerHTML = `
    <div class="kpi-strip">
      <div class="kpi-card kpi-cyan"><div class="kpi-label">Tổng cọc ${allT.length} Đội</div><div class="kpi-value">${formatVnd(sumBase)}</div><div class="kpi-sub">Mặc định: ${formatVnd(STATE.settings.defaultDeposit)} / đội</div></div>
      <div class="kpi-card kpi-red"><div class="kpi-label">Tổng phạt đã trừ</div><div class="kpi-value" style="color:var(--red);">${formatVnd(sumFine)}</div><div class="kpi-sub">${violations.length} biên bản xử phạt</div></div>
      <div class="kpi-card kpi-emerald"><div class="kpi-label">Tổng cọc hoàn trả</div><div class="kpi-value" style="color:var(--emerald);">${formatVnd(Math.max(0, sumBase - sumFine))}</div><div class="kpi-sub">Đã hoàn: ${refundedCount}/${allT.length} đội</div></div>
      <div class="kpi-card ${dqCount ? 'kpi-red' : 'kpi-gold'}"><div class="kpi-label">Đội bị loại (DQ)</div><div class="kpi-value">${dqCount} Đội</div><div class="kpi-sub">Mọi lỗi DQ trừ 100% cọc</div></div>
    </div>
    ${tabsHtml}
    ${contentHtml}
  `;
}

function toggleTeamDepositFlag(tid, field, val) {
  if (!requirePinUnlocked()) { renderView(); return; }
  if (!STATE.teams[tid]) return;
  STATE.teams[tid][field] = !!val;
  addAudit('DEPOSIT', `${getTeamDisplay(tid)}: ${field === 'depositRefunded' ? (val ? 'Đã hoàn cọc' : 'Bỏ đánh dấu hoàn cọc') : (val ? 'Đã đóng cọc' : 'Chưa đóng cọc')}`);
  saveState();
  renderAll();
}

let editingPenaltyRuleIdx = -1;

function openPenaltyRuleModal(idx = -1) {
  if (!requirePinUnlocked()) return;
  editingPenaltyRuleIdx = idx;
  const rules = getPenaltyRules();
  const r = idx >= 0 ? rules[idx] : null;
  document.getElementById('penaltyRuleModalTitle').textContent = r ? `SỬA QUY ĐỊNH XỬ PHẠT #${idx + 1}` : 'THÊM QUY ĐỊNH XỬ PHẠT MỚI';
  const linesTxt = r ? (r.lines || [r.summary || '']).join('\n') : '• Lần 1: Cảnh cáo + trừ 50k từ cọc.';
  document.getElementById('penaltyRuleModalBody').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px;">
      <div>
        <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Tên lỗi vi phạm *</label>
        <input type="text" id="prTitleInput" class="input-inline" style="width:100%;" value="${escHtml(r?.title || '')}" placeholder="VD: Tự ý rời khỏi vị trí bàn thi đấu khi chưa kết thúc trận...">
      </div>
      <div>
        <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Mô tả bổ sung (hiển thị trong ngoặc đơn, tùy chọn)</label>
        <input type="text" id="prSubDescInput" class="input-inline" style="width:100%;" value="${escHtml(r?.subDesc || '')}" placeholder="VD: áp dụng trong thời gian diễn ra trận đấu...">
      </div>
      <div>
        <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Hình thức xử phạt chính thức (mỗi dòng 1 ý) *</label>
        <textarea id="prLinesInput" class="textarea-inline" rows="4" placeholder="• Lần 1: ...&#10;• Lần 2: ...">${escHtml(linesTxt)}</textarea>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:center;padding:8px 10px;background:var(--bg-surface);border:1px solid var(--border);border-radius:5px;">
        <div>
          <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Mức trừ cọc mặc định (VNĐ)</label>
          <input type="number" id="prDefaultFineInput" class="input-inline" style="width:100%;" step="10000" min="0" value="${Number(r?.defaultFine ?? 50000)}">
        </div>
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12px;margin-top:14px;">
          <input type="checkbox" id="prDefaultDqChk" ${r?.defaultDisqualify ? 'checked' : ''}>
          <span>Mặc định Loại khỏi giải (DQ + tịch thu 100% cọc)</span>
        </label>
      </div>
    </div>
  `;
  openModal('modalPenaltyRule');
}

function savePenaltyRuleModal() {
  if (!requirePinUnlocked()) return;
  const title = (document.getElementById('prTitleInput')?.value || '').trim();
  const subDesc = (document.getElementById('prSubDescInput')?.value || '').trim();
  const lines = (document.getElementById('prLinesInput')?.value || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  const defaultFine = Math.max(0, Number(document.getElementById('prDefaultFineInput')?.value || 0));
  const defaultDisqualify = !!document.getElementById('prDefaultDqChk')?.checked;

  if (!title || !lines.length) {
    showToast('Vui lòng nhập tên lỗi vi phạm và hình thức xử phạt.', 'warn');
    return;
  }

  pushUndoSnapshot();
  if (!Array.isArray(STATE.penaltyRules) || !STATE.penaltyRules.length) {
    STATE.penaltyRules = deepClone(AOV_PENALTY_RULES);
  }
  if (editingPenaltyRuleIdx >= 0 && STATE.penaltyRules[editingPenaltyRuleIdx]) {
    const cur = STATE.penaltyRules[editingPenaltyRuleIdx];
    cur.title = title;
    cur.subDesc = subDesc || undefined;
    cur.lines = lines;
    cur.summary = lines.join(' ');
    cur.defaultFine = defaultFine;
    cur.defaultDisqualify = defaultDisqualify;
    addAudit('CONFIG', `Sửa quy định xử phạt #${editingPenaltyRuleIdx + 1}: ${title}`);
  } else {
    STATE.penaltyRules.push({
      stt: STATE.penaltyRules.length + 1,
      code: 'CUSTOM_' + Date.now(),
      title,
      subDesc: subDesc || undefined,
      summary: lines.join(' '),
      lines,
      defaultFine,
      defaultDisqualify
    });
    addAudit('CONFIG', `Thêm quy định xử phạt mới: ${title}`);
  }
  STATE.penaltyRules.forEach((r, i) => { r.stt = i + 1; });
  saveState();
  closeModal('modalPenaltyRule');
  renderAll();
  showToast('Đã lưu quy định xử phạt.', 'success');
}

function deletePenaltyRule(idx) {
  if (!requirePinUnlocked()) return;
  const rules = getPenaltyRules();
  if (rules.length <= 1) { showToast('Phải giữ lại ít nhất 1 quy định.', 'warn'); return; }
  const r = rules[idx];
  if (!r || !confirm(`Xóa quy định #${idx + 1}: "${r.title}"?`)) return;
  pushUndoSnapshot();
  if (!Array.isArray(STATE.penaltyRules)) STATE.penaltyRules = deepClone(AOV_PENALTY_RULES);
  STATE.penaltyRules.splice(idx, 1);
  STATE.penaltyRules.forEach((item, i) => { item.stt = i + 1; });
  addAudit('CONFIG', `Xóa quy định xử phạt: ${r.title}`);
  saveState();
  renderAll();
  showToast('Đã xóa quy định xử phạt.', 'warn');
}

function openViolationModal(tid = null, preRule = null, preNote = '') {
  if (!requirePinUnlocked()) return;
  violEvidenceDataUrl = null;
  const rules = getPenaltyRules();
  const selRule = preRule || rules[0]?.code || 'LATE';
  const teams = Object.values(STATE.teams).sort((a, b) => a.seed - b.seed);
  const selTid = tid || teams[0]?.id || '';
  document.getElementById('violationModalBody').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px;">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Đội vi phạm</label>
          <select id="violTeamSelect" class="select-inline" style="width:100%;" onchange="refreshViolationPreview()">
            ${teams.map(t => `<option value="${t.id}" ${t.id === selTid ? 'selected' : ''}>#${t.seed} ${escHtml(getTeamDisplay(t.id))}</option>`).join('')}
          </select>
        </div>
        <div>
          <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Lỗi vi phạm</label>
          <select id="violRuleSelect" class="select-inline" style="width:100%;" onchange="refreshViolationPreview()">
            ${rules.map((r, i) => `<option value="${escHtml(r.code)}" ${r.code === selRule ? 'selected' : ''}>${i + 1}. ${escHtml(r.title)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div id="violLateWrap" style="display:none;">
        <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Tình huống đến muộn / thiếu người</label>
        <select id="violLateType" class="select-inline" style="width:100%;" onchange="refreshViolationPreview()">
          <option value="bo1_10_15">Đánh BO1: Muộn 10–15 phút (Trừ 50.000đ cọc)</option>
          <option value="bo1_over15">Đánh BO1: Muộn quá 15 phút hoặc thiếu người (Xử thua cả trận)</option>
          <option value="bo3_10_15">Đánh BO3/BO5: Muộn 10–15 phút (Trừ 20k/TV tối đa 50k + xử thua 1 ván)</option>
          <option value="bo3_over20">Đánh BO3/BO5: Muộn quá 20 phút (Xử thua cả trận; tái phạm loại + tịch thu cọc)</option>
          <option value="bo3_repeat_dq">Đánh BO3/BO5: Tái phạm muộn quá 20 phút (Loại khỏi giải + tịch thu 100% cọc)</option>
        </select>
      </div>
      <div id="violDupWrap" style="display:none;">
        <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Thời điểm phát hiện pick trùng tướng</label>
        <select id="violDupTiming" class="select-inline" style="width:100%;" onchange="refreshViolationPreview()">
          <option value="before_load">Phát hiện trước khi vào trận (Lần 1: Tạo lại phòng + mất 1 lượt Cấm + trừ 50k)</option>
          <option value="in_map">Đã load vào bản đồ mới phát hiện (Xử thua ván đấu đó + trừ 100k cọc)</option>
        </select>
      </div>
      <div id="violMemberCountWrap" style="display:none;">
        <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Số thành viên vi phạm (20.000đ / thành viên)</label>
        <select id="violMemberCount" class="select-inline" style="width:100%;" onchange="refreshViolationPreview()">
          <option value="1">1 thành viên (20.000đ)</option>
          <option value="2">2 thành viên (40.000đ)</option>
          <option value="3">3 thành viên (60.000đ / tối đa 50k nếu lỗi đi muộn)</option>
          <option value="4">4 thành viên (80.000đ / tối đa 50k nếu lỗi đi muộn)</option>
          <option value="5">5 thành viên (100.000đ / tối đa 50k nếu lỗi đi muộn)</option>
        </select>
      </div>
      <div id="violOutcomePreview"></div>
      <div style="display:grid;grid-template-columns:1fr 180px;gap:10px;">
        <input type="text" id="violNoteInput" class="input-inline" value="${escHtml(preNote)}" placeholder="Ghi chú chi tiết vi phạm (trận, thành viên)...">
        <input type="text" id="violRefInput" list="violRefList" class="input-inline" placeholder="Trọng tài lập biên bản...">
        <datalist id="violRefList">${(STATE.referees || []).map(r => `<option value="${escHtml(r.name)}">`).join('')}</datalist>
      </div>
      <div style="padding:8px 10px;background:var(--bg-surface);border:1px solid var(--border);border-radius:5px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">Ảnh bằng chứng vi phạm (Tùy chọn — lưu Google Drive nếu đã nối)</span>
          <input type="file" id="violEvidenceFile" accept="image/*" style="display:none" onchange="handleViolationEvidenceFile(this.files[0]);this.value='';">
          <button type="button" class="btn btn-xs btn-cyan" onclick="document.getElementById('violEvidenceFile').click()">Chọn ảnh bằng chứng</button>
        </div>
        <div id="violEvidencePreview" style="margin-top:6px;"></div>
      </div>
    </div>
  `;
  refreshViolationPreview();
  openModal('modalViolation');
}

async function handleViolationEvidenceFile(file) {
  if (!file) return;
  try {
    violEvidenceDataUrl = await compressImageFile(file, 1280, 0.8);
    const prev = document.getElementById('violEvidencePreview');
    if (prev) {
      prev.innerHTML = `<div style="display:flex;align-items:center;gap:10px;"><img src="${violEvidenceDataUrl}" style="max-height:90px;border-radius:4px;border:1px solid var(--border);"><button type="button" class="btn btn-xs btn-red" onclick="violEvidenceDataUrl=null;document.getElementById('violEvidencePreview').innerHTML='';">Xóa ảnh</button></div>`;
    }
  } catch (e) {
    showToast('Không thể đọc ảnh bằng chứng: ' + e.message, 'error');
  }
}

function readViolationModalOptions(tid, code) {
  const lateType = document.getElementById('violLateType')?.value || 'bo1_10_15';
  const dupInMap = code === 'DUP_HERO' && document.getElementById('violDupTiming')?.value === 'in_map';
  const memberCount = Number(document.getElementById('violMemberCount')?.value || 1);
  return { lateType, dupInMap, memberCount };
}

function refreshViolationPreview() {
  const tid = document.getElementById('violTeamSelect')?.value;
  const code = document.getElementById('violRuleSelect')?.value;
  const lw = document.getElementById('violLateWrap');
  const dw = document.getElementById('violDupWrap');
  const mw = document.getElementById('violMemberCountWrap');
  if (lw) lw.style.display = code === 'LATE' ? 'block' : 'none';
  if (dw) dw.style.display = code === 'DUP_HERO' ? 'block' : 'none';
  const lateType = document.getElementById('violLateType')?.value || 'bo1_10_15';
  const prevTaunt = (STATE?.violations || []).filter(v => v.teamId === tid && v.ruleCode === 'TAUNT_EMOTE').length;
  const needMemCount = (code === 'LATE' && lateType === 'bo3_10_15') || (code === 'TAUNT_EMOTE' && prevTaunt === 0);
  if (mw) mw.style.display = needMemCount ? 'block' : 'none';

  const opts = readViolationModalOptions(tid, code);
  const out = evaluateTeamViolation(tid, code, opts);
  const sum = getTeamViolationSummary(tid);
  const rem = out.finePercent === 100 ? 0 : Math.max(0, sum.depositRemaining - out.fineAmount);
  const box = document.getElementById('violOutcomePreview');
  if (box) {
    box.innerHTML = `
      <div class="alert-banner ${out.disqualify ? 'alert-danger' : 'alert-warn'}" style="margin-bottom:0;">
        <div><strong>Quyết định tự động (Lần ${out.offenseCount}):</strong> ${escHtml(out.actionSummary)}</div>
        <div style="font-size:12px;margin-top:4px;">Cọc hiện còn: <strong>${formatVnd(sum.depositRemaining)}</strong> → Sau phạt: <strong>${formatVnd(rem)}</strong></div>
      </div>
    `;
  }
}

async function confirmApplyViolation() {
  if (!requirePinUnlocked()) return;
  const tid = document.getElementById('violTeamSelect')?.value;
  const code = document.getElementById('violRuleSelect')?.value;
  const opts = readViolationModalOptions(tid, code);
  const out = evaluateTeamViolation(tid, code, opts);
  if (out.disqualify && !confirm(`XÁC NHẬN LOẠI ĐỘI ${getTeamDisplay(tid)} KHỎI GIẢI VÀ TỊCH THU 100% CỌC?`)) return;

  let evidenceUrl = violEvidenceDataUrl || null;
  let evidenceFileId = null;
  if (violEvidenceDataUrl && getDriveScriptUrl()) {
    showToast('Đang tải ảnh bằng chứng lên Google Drive...', 'info');
    const up = await uploadImageToDrive({ category: 'evidence', fileName: `VIOL_${tid}_${Date.now()}.jpg`, dataUrl: violEvidenceDataUrl });
    if (up && up.imageUrl) { evidenceUrl = up.imageUrl; evidenceFileId = up.fileId; }
  }

  pushUndoSnapshot();
  STATE.violations.unshift({
    id: 'V' + Date.now(),
    ts: nowTimeStr(),
    teamId: tid,
    ruleCode: code,
    ruleStt: out.rule.stt,
    ruleTitle: out.rule.title,
    offenseCount: out.offenseCount,
    fineAmount: out.fineAmount,
    finePercent: out.finePercent,
    actionSummary: out.actionSummary,
    disqualified: out.disqualify,
    evidenceUrl,
    evidenceFileId,
    note: (document.getElementById('violNoteInput')?.value || '').trim(),
    referee: (document.getElementById('violRefInput')?.value || '').trim()
  });
  if (out.disqualify && STATE.teams[tid]) STATE.teams[tid].status = 'dq';
  addAudit('PENALTY', `Xử phạt ${getTeamDisplay(tid)}: ${out.actionSummary}`);
  violEvidenceDataUrl = null;
  saveState();
  closeModal('modalViolation');
  renderAll();
  showToast(`Đã áp dụng xử phạt cho ${getTeamDisplay(tid)}.`, out.disqualify ? 'error' : 'warn');
}

function revokeViolation(vid) {
  if (!requirePinUnlocked()) return;
  const idx = STATE.violations.findIndex(v => v.id === vid);
  if (idx === -1) return;
  if (!confirm('Huỷ biên bản xử phạt này và hoàn lại tiền cọc?')) return;
  pushUndoSnapshot();
  const [rem] = STATE.violations.splice(idx, 1);
  if (rem?.evidenceFileId) deleteDriveFile(rem.evidenceFileId);
  if (rem && STATE.teams[rem.teamId] && !STATE.violations.some(v => v.teamId === rem.teamId && v.disqualified)) {
    STATE.teams[rem.teamId].status = 'active';
  }
  saveState();
  renderAll();
}

/* ==================== 5B. DISPUTES & TECHNICAL PROTEST MANAGER ==================== */
let disputeEvidenceDataUrl = null;
let disputeFilterStatus = 'ALL';

function renderDisputesView(root) {
  const list = STATE.disputes || [];
  const filtered = disputeFilterStatus === 'ALL' ? list : list.filter(d => d.status === disputeFilterStatus);
  const stMeta = {
    open: { label: 'Mới tiếp nhận', cls: 'badge-elim' },
    investigating: { label: 'Đang xác minh', cls: 'badge-gold' },
    resolved: { label: 'Đã xử lý', cls: 'badge-pass' },
    rejected: { label: 'Bác bỏ', cls: 'badge-neutral' }
  };

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">TIẾP NHẬN KHIẾU NẠI, TRANH CHẤP &amp; SỰ CỐ KỸ THUẬT (${list.length})</h2>
        </div>
        <button class="btn btn-sm btn-red" onclick="openDisputeModal()">+ Tiếp nhận Khiếu nại mới</button>
      </div>
      <div class="card-body">
        <div class="chip-bar">
          ${[
            ['ALL', `Tất cả (${list.length})`],
            ['open', `Mới (${list.filter(d => d.status === 'open').length})`],
            ['investigating', `Đang xác minh (${list.filter(d => d.status === 'investigating').length})`],
            ['resolved', `Đã xử lý (${list.filter(d => d.status === 'resolved').length})`],
            ['rejected', `Bác bỏ (${list.filter(d => d.status === 'rejected').length})`]
          ].map(([k, lbl]) => `<button class="subtab-chip ${disputeFilterStatus === k ? 'active' : ''}" onclick="disputeFilterStatus='${k}';renderView();">${lbl}</button>`).join('')}
        </div>

        <div class="table-wrap">
          <table class="esports-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Trận</th>
                <th class="text-left">Đội báo cáo / Đối tượng</th>
                <th class="text-left">Nội dung &amp; Phán quyết Trọng tài</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length ? filtered.map(d => {
                const sm = stMeta[d.status] || stMeta.open;
                return `
                  <tr>
                    <td style="font-family:var(--font-mono);font-size:11px;">${escHtml(d.ts)}</td>
                    <td>${d.matchId ? `<button class="btn btn-xs btn-cyan" onclick="openMatchModal('${escHtml(d.matchId)}')">${escHtml(d.matchId)}</button>` : '—'}</td>
                    <td class="text-left">
                      <div><strong>Báo cáo:</strong> ${escHtml(getTeamDisplay(d.reporterTeamId, 'BTC / Trọng tài'))}</div>
                      ${d.targetTeamId ? `<div style="font-size:11.5px;color:var(--red);"><strong>Bị khiếu nại:</strong> ${escHtml(getTeamDisplay(d.targetTeamId))}</div>` : ''}
                      <span class="badge badge-neutral" style="margin-top:4px;">${escHtml(d.category)}</span>
                    </td>
                    <td class="text-left">
                      <div style="font-weight:600;">${escHtml(d.description)}</div>
                      ${d.evidenceUrl ? `<div style="margin-top:4px;"><button class="btn btn-xs btn-cyan" onclick="openLightboxImage('${escHtml(d.evidenceUrl)}','Minh chứng khiếu nại ${escHtml(d.matchId || '')}')">Xem ảnh minh chứng</button></div>` : ''}
                      <div style="margin-top:6px;">
                        <input type="text" class="input-inline" style="width:100%;font-size:11.5px;" value="${escHtml(d.ruling || '')}" placeholder="Nhập phán quyết chính thức của Trọng tài..."
                          onchange="updateDisputeField('${d.id}','ruling',this.value)">
                      </div>
                    </td>
                    <td>
                      <select class="select-inline" style="font-size:11.5px;" onchange="updateDisputeField('${d.id}','status',this.value)">
                        <option value="open" ${d.status === 'open' ? 'selected' : ''}>Mới tiếp nhận</option>
                        <option value="investigating" ${d.status === 'investigating' ? 'selected' : ''}>Đang xác minh</option>
                        <option value="resolved" ${d.status === 'resolved' ? 'selected' : ''}>Đã xử lý</option>
                        <option value="rejected" ${d.status === 'rejected' ? 'selected' : ''}>Bác bỏ</option>
                      </select>
                      <div style="margin-top:4px;"><span class="badge ${sm.cls}">${sm.label}</span></div>
                    </td>
                    <td>
                      <div style="display:flex;flex-direction:column;gap:4px;">
                        ${d.targetTeamId ? `<button class="btn btn-xs btn-red" onclick="openViolationModal('${d.targetTeamId}','LATE','Từ khiếu nại ${escHtml(d.matchId || '')}: ${escHtml(d.category)}')">Lập phạt</button>` : ''}
                        <button class="btn btn-xs" onclick="deleteDispute('${d.id}')">Xóa</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('') : '<tr><td colspan="6" style="padding:24px;color:var(--text-muted);">Chưa có khiếu nại hoặc sự cố nào được ghi nhận.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function openDisputeModal(preMatchId = '') {
  if (!requirePinUnlocked()) return;
  disputeEvidenceDataUrl = null;
  const teams = Object.values(STATE.teams).sort((a, b) => a.seed - b.seed);
  const matches = Object.values(STATE.matches || {});
  const preM = preMatchId ? STATE.matches?.[preMatchId] : null;
  document.getElementById('disputeModalBody').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px;">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Trận đấu liên quan</label>
          <select id="dispMatchSel" class="select-inline" style="width:100%;">
            <option value="">-- Không gắn trận cụ thể --</option>
            ${matches.map(m => `<option value="${m.id}" ${m.id === preMatchId ? 'selected' : ''}>${m.id} (${m.roundName})</option>`).join('')}
          </select>
        </div>
        <div>
          <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Loại sự cố / Khiếu nại</label>
          <select id="dispCategorySel" class="select-inline" style="width:100%;">
            <option value="Lỗi mạng / Pause kỹ thuật">Lỗi mạng / Pause kỹ thuật</option>
            <option value="Vi phạm Global Ban/Pick">Vi phạm Global Ban/Pick</option>
            <option value="Nghi vấn Hack / Mod / Giả lập">Nghi vấn Hack / Mod / Giả lập</option>
            <option value="Sai tài khoản / Thi đấu hộ">Sai tài khoản / Thi đấu hộ</option>
            <option value="Hành vi phi thể thao / Chat All">Hành vi phi thể thao / Chat All</option>
            <option value="Khiếu nại tỷ số / Kết quả">Khiếu nại tỷ số / Kết quả</option>
            <option value="Khác">Khác</option>
          </select>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Đội gửi khiếu nại</label>
          <select id="dispReporterSel" class="select-inline" style="width:100%;">
            <option value="">-- Trọng tài / BTC tự ghi nhận --</option>
            ${teams.map(t => `<option value="${t.id}" ${preM?.teamAId === t.id ? 'selected' : ''}>#${t.seed} ${escHtml(getTeamDisplay(t.id))}</option>`).join('')}
          </select>
        </div>
        <div>
          <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Đội bị khiếu nại (nếu có)</label>
          <select id="dispTargetSel" class="select-inline" style="width:100%;">
            <option value="">-- Không xác định --</option>
            ${teams.map(t => `<option value="${t.id}" ${preM?.teamBId === t.id ? 'selected' : ''}>#${t.seed} ${escHtml(getTeamDisplay(t.id))}</option>`).join('')}
          </select>
        </div>
      </div>
      <div>
        <label style="font-size:11px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:4px;">Mô tả chi tiết sự việc</label>
        <textarea id="dispDescInput" class="textarea-inline" rows="3" placeholder="Mô tả diễn biến, thời điểm trong ván đấu, yêu cầu của đội..."></textarea>
      </div>
      <div style="padding:8px 10px;background:var(--bg-surface);border:1px solid var(--border);border-radius:5px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">Ảnh minh chứng khiếu nại (Tùy chọn)</span>
          <input type="file" id="dispEvidenceFile" accept="image/*" style="display:none" onchange="handleDisputeEvidenceFile(this.files[0]);this.value='';">
          <button type="button" class="btn btn-xs btn-cyan" onclick="document.getElementById('dispEvidenceFile').click()">Chọn ảnh</button>
        </div>
        <div id="dispEvidencePreview" style="margin-top:6px;"></div>
      </div>
    </div>
  `;
  openModal('modalDispute');
}

async function handleDisputeEvidenceFile(file) {
  if (!file) return;
  try {
    disputeEvidenceDataUrl = await compressImageFile(file, 1280, 0.8);
    const prev = document.getElementById('dispEvidencePreview');
    if (prev) prev.innerHTML = `<img src="${disputeEvidenceDataUrl}" style="max-height:90px;border-radius:4px;border:1px solid var(--border);">`;
  } catch (e) { showToast('Lỗi đọc ảnh: ' + e.message, 'error'); }
}

async function confirmSaveDispute() {
  if (!requirePinUnlocked()) return;
  const desc = (document.getElementById('dispDescInput')?.value || '').trim();
  if (!desc) { showToast('Vui lòng nhập mô tả sự việc.', 'warn'); return; }
  const matchId = document.getElementById('dispMatchSel')?.value || '';
  const category = document.getElementById('dispCategorySel')?.value || 'Khác';
  const reporterTeamId = document.getElementById('dispReporterSel')?.value || '';
  const targetTeamId = document.getElementById('dispTargetSel')?.value || '';

  let evidenceUrl = disputeEvidenceDataUrl || null;
  let evidenceFileId = null;
  if (disputeEvidenceDataUrl && getDriveScriptUrl()) {
    showToast('Đang tải ảnh minh chứng khiếu nại lên Google Drive...', 'info');
    const up = await uploadImageToDrive({ category: 'evidence', fileName: `DISP_${matchId || 'GEN'}_${Date.now()}.jpg`, dataUrl: disputeEvidenceDataUrl });
    if (up && up.imageUrl) { evidenceUrl = up.imageUrl; evidenceFileId = up.fileId; }
  }

  pushUndoSnapshot();
  STATE.disputes.unshift({
    id: 'D' + Date.now(),
    ts: nowTimeStr(),
    matchId,
    category,
    reporterTeamId,
    targetTeamId,
    description: desc,
    ruling: '',
    status: 'open',
    evidenceUrl,
    evidenceFileId
  });
  addAudit('DISPUTE', `Tiếp nhận khiếu nại (${category})${matchId ? ' trận ' + matchId : ''}`);
  disputeEvidenceDataUrl = null;
  saveState();
  closeModal('modalDispute');
  renderAll();
  showToast('Đã ghi nhận hồ sơ khiếu nại.', 'warn');
}

function updateDisputeField(id, field, val) {
  if (!requirePinUnlocked()) { renderView(); return; }
  const d = (STATE.disputes || []).find(x => x.id === id);
  if (!d) return;
  d[field] = val;
  addAudit('DISPUTE', `Cập nhật khiếu nại ${id}: ${field} = ${val}`);
  saveState();
  renderAll();
}

function deleteDispute(id) {
  if (!requirePinUnlocked()) return;
  const idx = (STATE.disputes || []).findIndex(x => x.id === id);
  if (idx === -1) return;
  if (!confirm('Xóa hồ sơ khiếu nại này?')) return;
  pushUndoSnapshot();
  const [rem] = STATE.disputes.splice(idx, 1);
  if (rem?.evidenceFileId) deleteDriveFile(rem.evidenceFileId);
  saveState();
  renderAll();
}

/* ==================== 5C. REFEREES & STAFF MANAGEMENT ==================== */
function renderRefereesView(root) {
  const refs = STATE.referees || [];
  const stationOpts = (curSt) => ['<option value="">-- Chưa cố định bàn --</option>']
    .concat((STATE.stations || []).map(s => `<option value="${s.id}" ${curSt === s.id ? 'selected' : ''}>${escHtml(s.name)} (${escHtml(s.zone)})</option>`))
    .join('');

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">DANH SÁCH TỔ TRỌNG TÀI &amp; NHÂN SỰ ĐIỀU HÀNH (${refs.length})</h2>
        </div>
        <button class="btn btn-sm btn-gold" onclick="addRefereeMember()">+ Thêm Trọng tài / Nhân sự</button>
      </div>
      <div class="card-body">
        <div class="alert-banner alert-info">
          Danh sách nhân sự tại đây sẽ tự động xuất hiện trong ô chọn Trọng tài ở <strong>Điều hành Trận đấu</strong> và <strong>Lập biên bản xử phạt</strong>.
        </div>
        <div class="table-wrap">
          <table class="esports-table">
            <thead><tr><th>STT</th><th class="text-left">Họ tên Trọng tài / Nhân sự</th><th>Vai trò</th><th>Số điện thoại</th><th>Bàn phụ trách</th><th>Xóa</th></tr></thead>
            <tbody>
              ${refs.map((r, idx) => `
                <tr>
                  <td class="rank-cell">${idx + 1}</td>
                  <td><input class="input-inline" style="width:100%;" value="${escHtml(r.name)}" onchange="updateRefereeField(${idx},'name',this.value)"></td>
                  <td>
                    <select class="select-inline" onchange="updateRefereeField(${idx},'role',this.value)">
                      ${['Trọng tài chính', 'Trọng tài bàn', 'Kiểm soát Check-in', 'Kỹ thuật / Điều phối LED', 'Bình luận viên / MC'].map(role => `<option value="${role}" ${r.role === role ? 'selected' : ''}>${role}</option>`).join('')}
                    </select>
                  </td>
                  <td><input class="input-inline" style="width:140px;" value="${escHtml(r.phone || '')}" placeholder="SĐT..." onchange="updateRefereeField(${idx},'phone',this.value)"></td>
                  <td><select class="select-inline" onchange="assignRefereeToStation(${idx},this.value)">${stationOpts(r.stationId)}</select></td>
                  <td><button class="btn btn-xs btn-red" onclick="deleteRefereeMember(${idx})">Xóa</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function addRefereeMember() {
  if (!requirePinUnlocked()) return;
  const n = (STATE.referees || []).length + 1;
  STATE.referees.push({ id: 'REF-' + Date.now(), name: `Trọng tài ${String(n).padStart(2, '0')}`, role: 'Trọng tài bàn', phone: '', stationId: '' });
  saveState();
  renderAll();
}

function updateRefereeField(idx, field, val) {
  if (!requirePinUnlocked()) { renderView(); return; }
  if (!STATE.referees[idx]) return;
  STATE.referees[idx][field] = val;
  saveState();
}

function assignRefereeToStation(idx, stationId) {
  if (!requirePinUnlocked()) { renderView(); return; }
  const r = STATE.referees[idx];
  if (!r) return;
  r.stationId = stationId || '';
  if (stationId) {
    const st = STATE.stations.find(s => s.id === stationId);
    if (st) st.refereeName = r.name;
  }
  saveState();
  renderAll();
}

function deleteRefereeMember(idx) {
  if (!requirePinUnlocked()) return;
  STATE.referees.splice(idx, 1);
  saveState();
  renderAll();
}

/* ==================== 6. STANDINGS, MVP / FMVP, HERO META, PRIZES, SCHEDULE, EXPORT, AUDIT, SETTINGS ==================== */
let awardsTabMode = 'standings'; // 'standings' | 'mvp' | 'meta' | 'prizes'

function renderAwardsView(root) {
  const standings = computeFinalStandings();
  const mvps = computeMvpLeaderboard();
  const meta = computeHeroMetaStats();
  const gf = STATE.matches?.GF;
  const fmvpCounts = {};
  (gf?.games || []).forEach(g => {
    const nm = (g.mvpPlayer || '').trim();
    if (nm) fmvpCounts[nm] = (fmvpCounts[nm] || 0) + 1;
  });
  const fmvp = Object.entries(fmvpCounts).sort((a, b) => b[1] - a[1])[0];

  const tabBar = `
    <div class="chip-bar" style="margin-bottom:14px;">
      <button class="subtab-chip ${awardsTabMode === 'standings' ? 'active' : ''}" onclick="awardsTabMode='standings';renderView();">Bảng Xếp Hạng Chung Cuộc</button>
      <button class="subtab-chip ${awardsTabMode === 'mvp' ? 'active' : ''}" onclick="awardsTabMode='mvp';renderView();">BXH MVP / FMVP (${mvps.length})</button>
      <button class="subtab-chip ${awardsTabMode === 'meta' ? 'active' : ''}" onclick="awardsTabMode='meta';renderView();">Thống Kê Meta Tướng (${meta.rows.length} tướng)</button>
      <button class="subtab-chip ${awardsTabMode === 'prizes' ? 'active' : ''}" onclick="awardsTabMode='prizes';renderView();">Cơ Cấu Giải Thưởng</button>
    </div>
  `;

  let bodyHtml = '';
  if (awardsTabMode === 'standings') {
    bodyHtml = `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">BẢNG XẾP HẠNG CHUNG CUỘC (${standings.length} ĐỘI — TỰ ĐỘNG TỪ NHÁNH ĐẤU)</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-sm btn-cyan" onclick="exportStandingsCsv()">Xuất BXH (.CSV)</button>
            <button class="btn btn-sm btn-gold" onclick="openLedDirect('celebration')">Chiếu LED Vinh Danh &amp; Pháo Hoa</button>
          </div>
        </div>
        <div class="card-body">
          <div class="table-wrap">
            <table class="esports-table">
              <thead><tr><th>Thứ hạng</th><th class="text-left">Đội tuyển</th><th class="text-left">Thành tích / Vòng dừng</th><th>Trận (W-L)</th><th>Ván (W-L)</th></tr></thead>
              <tbody>
                ${standings.map(s => `
                  <tr class="${s.rankNum <= 3 ? 'row-pass' : (s.rankNum === 999 ? 'row-elim' : '')}">
                    <td class="rank-cell ${s.rankNum <= 3 ? 'rank-' + s.rankNum : ''}">${escHtml(s.rankLabel)}</td>
                    <td class="text-left"><strong>${escHtml(getTeamDisplay(s.teamId))}</strong></td>
                    <td class="text-left" style="color:var(--text-secondary);">${escHtml(s.stageLabel)}</td>
                    <td style="font-family:var(--font-mono);font-weight:700;">${s.mWin} - ${s.mLose}</td>
                    <td style="font-family:var(--font-mono);">${s.gWin} - ${s.gLose}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } else if (awardsTabMode === 'mvp') {
    bodyHtml = `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">BẢNG XẾP HẠNG MVP TOÀN GIẢI &amp; FMVP CHUNG KẾT</h2>
          <button class="btn btn-sm btn-gold" onclick="openLedDirect('mvp')">Chiếu BXH MVP lên LED</button>
        </div>
        <div class="card-body">
          <div class="alert-banner alert-gold">
            <strong>FMVP Chung Kết Tổng (GF):</strong> ${fmvp ? `${escHtml(fmvp[0])} (${fmvp[1]} lần MVP Chung kết)` : 'Chưa xác định (cập nhật MVP các ván Chung Kết Tổng)'}
          </div>
          <div class="table-wrap">
            <table class="esports-table">
              <thead><tr><th>Hạng</th><th class="text-left">Tuyển thủ (MVP)</th><th>Số lần đạt MVP</th></tr></thead>
              <tbody>
                ${mvps.length ? mvps.slice(0, 30).map((x, i) => `
                  <tr><td class="rank-cell ${i < 3 ? 'rank-' + (i + 1) : ''}">#${i + 1}</td><td class="text-left"><strong>${escHtml(x.name)}</strong></td><td style="font-family:var(--font-mono);font-weight:800;color:var(--gold);">${x.count}</td></tr>
                `).join('') : '<tr><td colspan="3" style="padding:20px;color:var(--text-muted);">Chưa ghi nhận MVP ván đấu nào.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } else if (awardsTabMode === 'meta') {
    bodyHtml = `
      <div class="card">
        <div class="card-header">
          <div class="card-title-group">
            <h2 class="card-title">THỐNG KÊ META TƯỚNG LIÊN QUÂN MOBILE (${meta.totalGames} VÁN ĐÃ GHI BAN/PICK)</h2>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-sm btn-cyan" onclick="exportHeroMetaCsv()">Xuất Meta Tướng (.CSV)</button>
            <button class="btn btn-sm btn-gold" onclick="openLedDirect('standings')">Chiếu Thống kê lên LED</button>
          </div>
        </div>
        <div class="card-body">
          <div class="table-wrap">
            <table class="esports-table">
              <thead><tr><th>#</th><th class="text-left">Tướng</th><th>Lượt Chọn (Pick)</th><th>Lượt Cấm (Ban)</th><th>Tỷ lệ Xuất hiện (B+P)</th><th>Thắng</th><th>Tỷ lệ Thắng</th></tr></thead>
              <tbody>
                ${meta.rows.length ? meta.rows.map((r, i) => `
                  <tr>
                    <td class="rank-cell">${i + 1}</td>
                    <td class="text-left"><strong>${escHtml(r.hero)}</strong></td>
                    <td style="font-family:var(--font-mono);color:var(--accent);font-weight:700;">${r.picks}</td>
                    <td style="font-family:var(--font-mono);color:var(--red);font-weight:700;">${r.bans}</td>
                    <td style="font-family:var(--font-mono);font-weight:800;color:var(--gold);">${r.presence}%</td>
                    <td style="font-family:var(--font-mono);">${r.wins}</td>
                    <td style="font-family:var(--font-mono);font-weight:800;color:${r.winRate >= 50 ? 'var(--emerald)' : 'var(--text-muted)'};">${r.picks ? r.winRate + '%' : '—'}</td>
                  </tr>
                `).join('') : '<tr><td colspan="7" style="padding:24px;color:var(--text-muted);">Chưa có dữ liệu Cấm/Chọn nào. Nhập Global Ban/Pick trong từng trận đấu để thống kê tự động.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">CƠ CẤU GIẢI THƯỞNG LIÊN QUÂN MOBILE</h2>
          <button class="btn btn-sm btn-gold" onclick="STATE.prizes.push({id:'PR'+Date.now(),rankLabel:'Giải phụ',qty:1,reward:'Cập nhật sau',note:''});saveState();renderView();">Thêm giải</button>
        </div>
        <div class="card-body">
          <div class="table-wrap">
            <table class="esports-table">
              <thead><tr><th>TT</th><th class="text-left">Giải</th><th>SL</th><th class="text-left">Phần thưởng</th><th class="text-left">Ghi chú</th><th>Xóa</th></tr></thead>
              <tbody>
                ${STATE.prizes.map((pr, idx) => `
                  <tr>
                    <td class="rank-cell">${idx + 1}</td>
                    <td><input class="input-inline" style="width:100%;" value="${escHtml(pr.rankLabel)}" onchange="STATE.prizes[${idx}].rankLabel=this.value;saveState();"></td>
                    <td><input type="number" class="input-inline" style="width:60px;text-align:center;" value="${pr.qty || 1}" onchange="STATE.prizes[${idx}].qty=Number(this.value)||1;saveState();"></td>
                    <td><input class="input-inline" style="width:100%;" value="${escHtml(pr.reward)}" onchange="STATE.prizes[${idx}].reward=this.value;saveState();"></td>
                    <td><input class="input-inline" style="width:100%;" value="${escHtml(pr.note || '')}" onchange="STATE.prizes[${idx}].note=this.value;saveState();"></td>
                    <td><button class="btn btn-xs btn-red" onclick="STATE.prizes.splice(${idx},1);saveState();renderView();">Xóa</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  root.innerHTML = tabBar + bodyHtml;
}

function renderScheduleView(root) {
  const ei = STATE.eventInfo || EVENT_INFO;
  const curSize = Object.keys(STATE.teams || {}).length;
  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">THÔNG TIN GIẢI ĐẤU &amp; QUY MÔ NHÁNH ĐẤU</h2>
      </div>
      <div class="card-body">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-bottom:12px;">
          <div>
            <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Tên Giải đấu</label>
            <input class="input-inline" style="width:100%;" value="${escHtml(ei.title)}" onchange="STATE.eventInfo.title=this.value;saveState();renderTopbarTitle();">
          </div>
          <div>
            <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Đơn vị tổ chức</label>
            <input class="input-inline" style="width:100%;" value="${escHtml(ei.club)}" onchange="STATE.eventInfo.club=this.value;saveState();">
          </div>
          <div>
            <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Ngày thi đấu</label>
            <input class="input-inline" style="width:100%;" value="${escHtml(ei.date)}" onchange="STATE.eventInfo.date=this.value;saveState();">
          </div>
          <div>
            <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Địa điểm tổ chức</label>
            <input class="input-inline" style="width:100%;" value="${escHtml(ei.venue)}" onchange="STATE.eventInfo.venue=this.value;saveState();">
          </div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;padding:10px 12px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;">
          <strong style="font-size:12px;color:var(--gold);">Đổi quy mô số Đội (Double Elimination):</strong>
          <select id="tournamentSizeSelect" class="select-inline">
            ${[59, 32, 16, 8].map(n => `<option value="${n}" ${curSize === n ? 'selected' : ''}>${n} Đội${n === 59 ? ' (4 Bảng: A16 · B16 · C14 · D13)' : ''}</option>`).join('')}
          </select>
          <button class="btn btn-sm btn-cyan" onclick="changeTournamentTeamCount(Number(document.getElementById('tournamentSizeSelect').value))">Áp dụng quy mô mới</button>
          <span style="font-size:11.5px;color:var(--text-muted);">Lưu ý: Đổi quy mô sẽ tạo lại nhánh đấu mới (có thể Hoàn tác Ctrl+Z).</span>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">LỊCH TRÌNH THI ĐẤU LIÊN QUÂN MOBILE — DAINAM GAMES 2026</h2>
        <button class="btn btn-sm btn-gold" onclick="STATE.schedule.push({id:'S'+Date.now(),time:'Cập nhật',title:'Mốc mới',stage:'Khác',status:'upcoming'});saveState();renderView();">Thêm mốc lịch</button>
      </div>
      <div class="card-body">
        <div class="table-wrap">
          <table class="esports-table">
            <thead><tr><th>Khung giờ</th><th class="text-left">Nội dung</th><th>Trạng thái</th><th>Xóa</th></tr></thead>
            <tbody>
              ${STATE.schedule.map((s, idx) => `
                <tr>
                  <td><input class="input-inline" style="width:130px;text-align:center;" value="${escHtml(s.time)}" onchange="STATE.schedule[${idx}].time=this.value;saveState();"></td>
                  <td><input class="input-inline" style="width:100%;" value="${escHtml(s.title)}" onchange="STATE.schedule[${idx}].title=this.value;saveState();"></td>
                  <td>
                    <select class="select-inline" onchange="STATE.schedule[${idx}].status=this.value;saveState();renderView();">
                      <option value="upcoming" ${s.status === 'upcoming' ? 'selected' : ''}>Sắp diễn ra</option>
                      <option value="live" ${s.status === 'live' ? 'selected' : ''}>Đang diễn ra</option>
                      <option value="done" ${s.status === 'done' ? 'selected' : ''}>Hoàn thành</option>
                    </select>
                  </td>
                  <td><button class="btn btn-xs btn-red" onclick="STATE.schedule.splice(${idx},1);saveState();renderView();">Xóa</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function changeTournamentTeamCount(newCount) {
  if (!requirePinUnlocked()) return;
  const curSize = Object.keys(STATE.teams || {}).length;
  if (newCount === curSize) { showToast(`Giải đấu hiện đã ở quy mô ${newCount} đội.`, 'info'); return; }
  if (!confirm(`Đổi quy mô giải đấu từ ${curSize} đội sang ${newCount} đội?\nDanh sách đội hiện tại (tối đa ${newCount} đội đầu) sẽ được giữ lại, nhánh đấu 4 bảng sẽ được khởi tạo lại.`)) return;
  pushUndoSnapshot();
  const oldOrdered = Object.values(STATE.teams).sort((a, b) => a.seed - b.seed);
  const freshTeams = createDefaultTeams(newCount);
  const freshKeys = Object.keys(freshTeams);
  freshKeys.forEach((id, i) => {
    if (oldOrdered[i]) {
      freshTeams[id] = Object.assign(freshTeams[id], oldOrdered[i], { id, seed: i + 1 });
    }
  });
  STATE.teams = freshTeams;
  STATE.settings.teamCount = newCount;
  STATE.matches = generateDoubleEliminationBracket(freshKeys);
  STATE.stations.forEach(s => { s.matchId = null; });
  STATE.activeGroup = 'A';
  STATE.activeBracketTab = 'upper';
  STATE.ledScene.matchId = STATE.matches['A-UB1-01'] ? 'A-UB1-01' : (Object.keys(STATE.matches)[0] || 'GF');
  addAudit('CONFIG', `Đổi quy mô giải đấu sang ${newCount} Đội (${Object.keys(STATE.matches).length} trận).`);
  saveState();
  renderAll();
  showToast(`Đã chuyển quy mô giải sang ${newCount} đội thành công.`, 'success');
}

function openExportModal() { openModal('modalExport'); }
function openAuditModal() {
  const rows = (STATE.auditLog || []).slice(0, 150).map(a => `
    <tr><td style="font-family:var(--font-mono);font-size:11px;">${escHtml(a.ts)}</td><td><span class="badge badge-neutral">${escHtml(a.type)}</span></td><td class="text-left">${escHtml(a.summary)}</td></tr>
  `).join('');
  document.getElementById('auditModalBody').innerHTML = `
    <div class="table-wrap"><table class="esports-table"><thead><tr><th>Thời gian</th><th>Loại</th><th class="text-left">Nội dung</th></tr></thead><tbody>${rows}</tbody></table></div>
  `;
  openModal('modalAudit');
}

function openSettingsModal() {
  document.getElementById('setGbpToggle').checked = !!STATE.settings.globalBanPick;
  document.getElementById('setDeciderFree').checked = !!STATE.settings.deciderFreePick;
  const maxP = document.getElementById('setMaxPauses');
  if (maxP) maxP.value = STATE.settings.maxPausesPerTeam || 2;
  document.getElementById('setPinCode').value = STATE.settings.pinCode || 'dnulq2026';
  const fbEl = document.getElementById('setFirebaseUrl');
  if (fbEl) fbEl.value = STATE.settings.firebaseUrl || '';
  document.getElementById('setDriveScriptUrl').value = STATE.settings.driveScriptUrl || '';
  const drvLinks = document.getElementById('driveExportLinksHost');
  if (drvLinks) {
    const sUrl = STATE.settings.lastDriveSheetUrl || '';
    const fUrl = STATE.settings.lastDriveFolderUrl || '';
    drvLinks.innerHTML = (sUrl || fUrl) ? `
      <div style="margin-top:8px;padding:8px;background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.35);border-radius:5px;font-size:12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
        <strong style="color:var(--emerald);">Liên kết đã lưu:</strong>
        ${sUrl ? `<a href="${escHtml(sUrl)}" target="_blank" rel="noopener" class="btn btn-xs btn-emerald">Mở Google Trang tính</a>` : ''}
        ${fUrl ? `<a href="${escHtml(fUrl)}" target="_blank" rel="noopener" class="btn btn-xs btn-cyan">Mở Thư mục Drive</a>` : ''}
      </div>
    ` : '';
  }
  openModal('modalSettings');
}

function updateFirebaseUrl(val) {
  if (!requirePinUnlocked()) return;
  STATE.settings.firebaseUrl = (val || '').trim();
  saveState();
  showToast('Đã lưu URL Firebase Realtime Database.', 'success');
}

async function testFirebaseConnection() {
  const ep = getFirebaseEndpoint();
  if (!ep) { showToast('Hãy dán URL Firebase RTDB trước.', 'warn'); return; }
  try {
    const res = await fetch(ep, { cache: 'no-store' });
    if (res.ok) showToast('Kết nối Firebase Realtime Database thành công!', 'success');
    else showToast(`Firebase phản hồi lỗi HTTP ${res.status}. Kiểm tra Rules.`, 'error');
  } catch (e) {
    showToast('Không thể kết nối Firebase: ' + e.message, 'error');
  }
}

function updateDriveScriptUrl(val) {
  if (!requirePinUnlocked()) return;
  STATE.settings.driveScriptUrl = (val || '').trim();
  saveState();
  showToast('Đã lưu URL Google Apps Script.', 'success');
}

/* ==================== LIGHTBOX & PRINTABLE MATCH SHEET ==================== */
function openLightboxImage(src, caption = '') {
  const img = document.getElementById('lightboxImg');
  const cap = document.getElementById('lightboxCaption');
  if (!img) { window.open(src, '_blank'); return; }
  img.src = src;
  if (cap) cap.textContent = caption;
  openModal('modalLightbox');
}

function printMatchSheet(matchId) {
  const m = STATE.matches?.[matchId];
  if (!m) return;
  const tA = STATE.teams[m.teamAId];
  const tB = STATE.teams[m.teamBId];
  const rosterHtml = t => (t?.members || []).map((mem, i) => {
    const sp = (mem.lop || mem.khoa) ? { lop: mem.lop || '', khoa: mem.khoa || '' } : splitClassAndFaculty(mem.className, t.faculty);
    return `<tr><td>${i + 1}</td><td>${escHtml(mem.name || '')}</td><td>${escHtml(mem.studentId || '')}</td><td>${escHtml(sp.lop)}</td><td>${escHtml(sp.khoa)}</td><td></td></tr>`;
  }).join('');
  const win = window.open('', '_blank', 'width=920,height=720');
  if (!win) { showToast('Trình duyệt đang chặn cửa sổ in (popup).', 'warn'); return; }
  win.document.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><title>Phiếu Trận Đấu ${escHtml(m.id)}</title>
  <style>
    body{font-family:'Segoe UI',sans-serif;padding:24px;color:#111;font-size:13px;}
    h1{font-size:18px;margin:0 0 4px;text-align:center;}
    .sub{text-align:center;color:#444;margin-bottom:16px;font-size:12px;}
    table{width:100%;border-collapse:collapse;margin-bottom:14px;}
    th,td{border:1px solid #333;padding:6px 8px;text-align:left;}
    th{background:#f1f5f9;}
    .grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px;}
    .sign{display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;margin-top:24px;text-align:center;}
    .sign div{border-top:1px dashed #666;padding-top:6px;margin-top:46px;font-weight:700;}
  </style></head><body>
    <h1>PHIẾU XÁC NHẬN KẾT QUẢ TRẬN ĐẤU — ${escHtml(m.id)} (${escHtml(m.roundName)})</h1>
    <div class="sub">${escHtml(STATE.eventInfo?.title || EVENT_INFO.title)} | Thể thức: BO${m.bo} | Bàn: ${escHtml(m.stationId || '___')} | Phòng: ${escHtml(m.roomId || '___')} | Trọng tài: ${escHtml(m.refereeName || '________')}</div>
    <table>
      <tr><th>Đội A (Xanh)</th><td><strong>${escHtml(getTeamDisplay(m.teamAId))}</strong></td><th>Tỷ số</th><td style="text-align:center;font-size:16px;font-weight:900;">${m.scoreA} - ${m.scoreB}</td><th>Đội B (Đỏ)</th><td><strong>${escHtml(getTeamDisplay(m.teamBId))}</strong></td></tr>
    </table>
    <div class="grid2">
      <div><strong>Đội hình A: ${escHtml(getTeamDisplay(m.teamAId))}</strong>
        <table><thead><tr><th>STT</th><th>Họ và tên</th><th>Mã SV</th><th>Lớp</th><th>Khoa</th><th>Ký</th></tr></thead><tbody>${tA ? rosterHtml(tA) : '<tr><td colspan="6">Chưa xác định</td></tr>'}</tbody></table>
      </div>
      <div><strong>Đội hình B: ${escHtml(getTeamDisplay(m.teamBId))}</strong>
        <table><thead><tr><th>STT</th><th>Họ và tên</th><th>Mã SV</th><th>Lớp</th><th>Khoa</th><th>Ký</th></tr></thead><tbody>${tB ? rosterHtml(tB) : '<tr><td colspan="6">Chưa xác định</td></tr>'}</tbody></table>
      </div>
    </div>
    <strong>Kết quả từng ván &amp; Global Ban/Pick</strong>
    <table><thead><tr><th>Ván</th><th>Đội thắng</th><th>Tướng Đội A</th><th>Tướng Đội B</th><th>MVP</th><th>Thời lượng</th></tr></thead>
      <tbody>${(m.games || []).map((g, i) => `<tr><td>Ván ${i + 1}</td><td>${escHtml(getTeamDisplay(g.winnerTeamId, ''))}</td><td>${escHtml((g.picksA || []).join(', '))}</td><td>${escHtml((g.picksB || []).join(', '))}</td><td>${escHtml(g.mvpPlayer || '')}</td><td>${escHtml(g.duration || '')}</td></tr>`).join('')}</tbody>
    </table>
    <div class="sign"><div>Đội trưởng Đội A ký tên</div><div>Trọng tài bàn xác nhận</div><div>Đội trưởng Đội B ký tên</div></div>
    <script>window.onload=function(){window.print();}</script>
  </body></html>`);
  win.document.close();
}

function downloadCsvFile(rows, filename) {
  const blob = new Blob(['\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function exportStandingsCsv() {
  const rows = [['Thứ hạng', 'Mã đội', 'Tên đội', 'Tag', 'Khoa', 'Thành tích', 'Trận Thắng', 'Trận Thua', 'Ván Thắng', 'Ván Thua']];
  computeFinalStandings().forEach(s => {
    const t = STATE.teams[s.teamId];
    rows.push([s.rankLabel, s.teamId, t?.name || '', t?.tag || '', t?.faculty || '', s.stageLabel, s.mWin, s.mLose, s.gWin, s.gLose]);
  });
  downloadCsvFile(rows, 'BangXepHang_LienQuan_DAINAM2026.csv');
}

function exportHeroMetaCsv() {
  const meta = computeHeroMetaStats();
  const rows = [['STT', 'Tướng', 'Lượt Chọn (Pick)', 'Lượt Cấm (Ban)', 'Xuất hiện (%)', 'Số ván thắng', 'Tỷ lệ thắng (%)']];
  meta.rows.forEach((r, i) => rows.push([i + 1, r.hero, r.picks, r.bans, r.presence, r.wins, r.winRate]));
  downloadCsvFile(rows, 'ThongKe_MetaTuong_LienQuan_DAINAM2026.csv');
}

function exportViolationsCsv() {
  const rows = [['Thời gian', 'Đội vi phạm', 'Mã lỗi', 'Tên lỗi', 'Lần vi phạm', 'Quyết định', 'Trừ cọc (VNĐ)', 'DQ', 'Ghi chú', 'Trọng tài']];
  (STATE.violations || []).forEach(v => rows.push([v.ts, getTeamDisplay(v.teamId), v.ruleCode, v.ruleTitle, v.offenseCount, v.actionSummary, v.fineAmount || 0, v.disqualified ? 'CÓ' : 'KHÔNG', v.note || '', v.referee || '']));
  downloadCsvFile(rows, 'BienBanXuPhat_LienQuan_DAINAM2026.csv');
}

function exportJsonBackup() {
  const blob = new Blob([JSON.stringify(STATE, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `DAINAM_GAMES_2026_AOV_Backup.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function importJsonBackup(file) {
  if (!file || !requirePinUnlocked()) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const parsed = JSON.parse(r.result);
      if (!parsed.teams || !parsed.matches) throw new Error('File JSON không hợp lệ.');
      pushUndoSnapshot();
      STATE = migrateState(parsed);
      saveState();
      closeModal('modalExport');
      renderAll();
      showToast('Phục hồi dữ liệu JSON thành công.', 'success');
    } catch (e) { showToast('Lỗi đọc JSON: ' + e.message, 'error'); }
  };
  r.readAsText(file);
}

function csvCell(v) { return `"${String(v == null ? '' : v).replace(/"/g, '""')}"`; }

function exportMatchesCsv() {
  const rows = [['Mã trận', 'Bảng', 'Nhánh', 'Vòng', 'BO', 'Đội A', 'Tỷ số A', 'Tỷ số B', 'Đội B', 'Đội Thắng', 'Bàn đấu', 'Trạng thái']];
  Object.values(STATE.matches).forEach(m => rows.push([
    m.id, m.group || '', m.bracket, m.roundName, 'BO' + m.bo, getTeamDisplay(m.teamAId), m.scoreA, m.scoreB, getTeamDisplay(m.teamBId), getTeamDisplay(m.winnerId, '-'), m.stationId || '', m.status
  ]));
  const blob = new Blob(['\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'KetQua_LienQuan_DAINAM2026.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

function resetAndReloadDefaultTeams() {
  if (!requirePinUnlocked()) return;
  if (!confirm('XÓA SẠCH toàn bộ data đội hiện tại và nạp mới 59 đội tuyển từ ingame.html?')) return;
  pushUndoSnapshot();
  const freshTeams = createDefaultTeams(DEFAULT_TEAM_COUNT);
  STATE.teams = freshTeams;
  STATE.settings.teamCount = DEFAULT_TEAM_COUNT;
  STATE.seededGroups = { A: true, B: true, C: true, D: true };
  if (typeof generate4GroupDoubleElim === 'function') {
    STATE.matches = generate4GroupDoubleElim({
      A: DEFAULT_GROUP_A_SLOTS.slice(),
      B: DEFAULT_GROUP_B_SLOTS.slice(),
      C: DEFAULT_GROUP_C_SLOTS.slice(),
      D: DEFAULT_GROUP_D_SLOTS.slice()
    }, GROUP_CONFIG);
  }
  (STATE.stations || []).forEach(s => { s.matchId = null; });
  addAudit('TEAM', `Xóa sạch data đội cũ và nạp lại ${Object.keys(freshTeams).length} đội tuyển từ data/ingame.html.`);
  saveState();
  renderAll();
  showToast(`Đã xóa sạch và nạp lại ${Object.keys(freshTeams).length} đội từ ingame.html!`, 'success');
}

function exportTeamsDepositsCsv() {
  const rows = [['Seed', 'Bảng', 'Mã đội', 'Tên đội', 'Tag', 'Khoa', 'SĐT Đội trưởng', 'Check-in chính', 'Đã đóng cọc', 'Cọc ban đầu', 'Tổng phạt', 'Cọc hoàn trả', 'Đã hoàn cọc', 'Trạng thái']];
  Object.values(STATE.teams).sort((a, b) => a.seed - b.seed).forEach(t => {
    const ck = getTeamCheckinCounts(t.id);
    const vs = getTeamViolationSummary(t.id);
    rows.push([t.seed, t.group || '', t.id, t.name, t.tag, t.faculty, t.captainPhone, `${ck.checkedIn}/5`, t.depositPaid !== false ? 'Rồi' : 'Chưa', vs.depositBase, vs.totalFine, vs.depositRemaining, t.depositRefunded ? 'Đã hoàn' : 'Chưa hoàn', vs.isDQ ? 'DQ' : 'ACTIVE']);
  });
  downloadCsvFile(rows, 'DanhSach_QuyetToanCoc_LienQuan_DAINAM2026.csv');
}

function resetEntireTournament() {
  if (!requirePinUnlocked()) return;
  const curSize = STATE?.settings?.teamCount || DEFAULT_TEAM_COUNT;
  if (!confirm(`XÓA TOÀN BỘ kết quả trận đấu, xử phạt và đặt lại ${curSize} đội về mặc định?`)) return;
  STATE = createInitialState(curSize);
  saveState();
  closeModal('modalSettings');
  renderAll();
  showToast('Đã reset toàn bộ giải Liên Quân về mặc định.', 'warn');
}

/* ==================== MANUAL GROUP TEAMS EDITOR MODAL ==================== */
let GROUP_EDITOR = {
  activeGroup: 'A',
  slots: { A: [], B: [], C: [], D: [] }
};

function initGroupEditorDraft(initialGroup = null) {
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const slots = {
    A: new Array(sizes.A || 16).fill(''),
    B: new Array(sizes.B || 16).fill(''),
    C: new Array(sizes.C || 14).fill(''),
    D: new Array(sizes.D || 13).fill('')
  };
  const allT = Object.values(STATE.teams || {}).sort((a, b) => (a.seed || 99) - (b.seed || 99));
  allT.forEach(t => {
    const g = GROUP_OPTIONS.includes(t.group) ? t.group : '';
    if (!g) return;
    const cap = sizes[g] || 16;
    const p = Number(t.groupPos) || 0;
    if (p >= 1 && p <= cap && !slots[g][p - 1]) {
      slots[g][p - 1] = t.id;
    }
  });
  const gInit = (initialGroup && GROUP_OPTIONS.includes(initialGroup)) ? initialGroup : (STATE.activeGroup || 'A');
  GROUP_EDITOR = { activeGroup: gInit, slots };
}

function openEditGroupTeamsModal(initialGroup = null) {
  if (isGroupsLocked()) {
    if (!confirm('Dữ liệu Bảng đấu & Vị trí đã CHỐT CỨNG.\nBạn có muốn MỞ KHÓA để chỉnh sửa danh sách/vị trí các đội trong bảng không?')) return;
    if (!requirePinUnlocked()) return;
    STATE.settings.groupsLocked = false;
    addAudit('CONFIG', 'Mở khóa chỉnh sửa Bảng đấu & Vị trí.');
    saveState();
  }
  if (!requirePinUnlocked()) return;
  initGroupEditorDraft(initialGroup);
  renderGroupEditorModal();
  openModal('modalGroupDraw');
}

function openTwoStageDrawModal(initialGroup = null) {
  openEditGroupTeamsModal(initialGroup);
}

function setGroupEditorTab(g) {
  if (!GROUP_OPTIONS.includes(g)) return;
  GROUP_EDITOR.activeGroup = g;
  renderGroupEditorModal();
}

function editGroupPickSlotTeam(g, pos, teamId) {
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const cap = sizes[g] || 16;
  const targetIdx = pos - 1;
  if (targetIdx < 0 || targetIdx >= cap) return;
  const slots = (GROUP_EDITOR.slots[g] || new Array(cap).fill('')).slice(0, cap);
  while (slots.length < cap) slots.push('');
  const prevAtTarget = slots[targetIdx];

  if (!teamId) {
    slots[targetIdx] = '';
    GROUP_EDITOR.slots[g] = slots;
    renderGroupEditorModal();
    return;
  }

  // If chosen team is already in same group at another slot -> swap cleanly
  const sameIdx = slots.indexOf(teamId);
  if (sameIdx >= 0 && sameIdx !== targetIdx) {
    slots[targetIdx] = teamId;
    slots[sameIdx] = prevAtTarget || '';
  } else {
    // If chosen team is in another group's draft slots -> remove it from that group
    GROUP_OPTIONS.forEach(og => {
      if (og !== g && Array.isArray(GROUP_EDITOR.slots[og])) {
        GROUP_EDITOR.slots[og] = GROUP_EDITOR.slots[og].map(id => (id === teamId ? '' : id));
      }
    });
    slots[targetIdx] = teamId;
  }
  GROUP_EDITOR.slots[g] = slots;
  renderGroupEditorModal();
}

function editGroupAssignChip(g, teamId) {
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const cap = sizes[g] || 16;
  const slots = (GROUP_EDITOR.slots[g] || new Array(cap).fill('')).slice(0, cap);
  while (slots.length < cap) slots.push('');
  const emptyIdx = slots.findIndex(x => !x);
  if (emptyIdx < 0) {
    showToast(`Cả ${cap} vị trí Bảng ${g} đã đủ đội. Hãy chọn trực tiếp ở ô vị trí muốn thay thế.`, 'warn');
    return;
  }
  editGroupPickSlotTeam(g, emptyIdx + 1, teamId);
}

function editGroupClearAllSlots(g) {
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const cap = sizes[g] || 16;
  if (!confirm(`Gỡ toàn bộ đội khỏi ${cap} vị trí của Bảng ${g} trong bản chỉnh sửa?`)) return;
  GROUP_EDITOR.slots[g] = new Array(cap).fill('');
  renderGroupEditorModal();
}

function editGroupLoadDefaultGroup(g) {
  if (typeof DEFAULT_GROUP_SLOTS === 'undefined' || !DEFAULT_GROUP_SLOTS[g]) return;
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const cap = sizes[g] || 16;
  const next = DEFAULT_GROUP_SLOTS[g].slice(0, cap).map(id => id || '');
  while (next.length < cap) next.push('');
  GROUP_EDITOR.slots[g] = next;
  const usedSet = new Set(next.filter(Boolean));
  GROUP_OPTIONS.forEach(og => {
    if (og !== g && Array.isArray(GROUP_EDITOR.slots[og])) {
      GROUP_EDITOR.slots[og] = GROUP_EDITOR.slots[og].map(id => (usedSet.has(id) ? '' : id));
    }
  });
  renderGroupEditorModal();
  showToast(`Đã nạp ${usedSet.size}/${cap} đội Bảng ${g} theo thứ tự cặp đấu chuẩn! Bấm "Lưu & Cập nhật Bảng ${g}" để áp dụng.`, 'info');
}

function editGroupLoadDefaultA() {
  editGroupLoadDefaultGroup('A');
}

function resolveTeamIdByPasteLabel(rawLabel) {
  const clean = String(rawLabel || '').trim();
  if (!clean) return null;
  const norm = normalizeVN(clean);
  const compact = norm.replace(/\s+/g, '');
  if (!compact) return null;
  const compactAlt = compact.startsWith('nntq') ? 'nnt' + compact.slice(4) : compact;
  const all = Object.values(STATE.teams || {});
  const exact = all.find(t => {
    const nName = normalizeVN(t.name);
    const nTag = normalizeVN(t.tag);
    const cName = nName.replace(/\s+/g, '');
    const cTag = nTag.replace(/\s+/g, '');
    return nName === norm || nTag === norm
      || cName === compact || cTag === compact
      || cName === compactAlt || cTag === compactAlt;
  });
  if (exact) return exact.id;
  const idMatch = all.find(t => String(t.id).toLowerCase() === clean.toLowerCase());
  return idMatch ? idMatch.id : null;
}

function editGroupApplyPasteList(g) {
  const ta = document.getElementById('groupEditorPasteInput');
  if (!ta) return;
  const lines = ta.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
    .filter(s => !/^CÁC ĐỘI BẢNG\s+[A-D]$/i.test(s));
  if (!lines.length) {
    showToast('Vui lòng dán danh sách tên đội (mỗi đội 1 dòng).', 'warn');
    return;
  }
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const cap = sizes[g] || 16;
  const pairs = typeof GROUP_PAIRS_16 !== 'undefined' ? GROUP_PAIRS_16 : [[1,16],[8,9],[4,13],[5,12],[2,15],[7,10],[3,14],[6,11]];
  const visualPositions = [];
  pairs.forEach(([a, b]) => {
    if (a <= cap) visualPositions.push(a);
    if (b <= cap) visualPositions.push(b);
  });

  const nextSlots = new Array(cap).fill('');
  const usedIds = new Set();
  const notFound = [];
  lines.forEach((line, idx) => {
    if (idx >= visualPositions.length) return;
    const tid = resolveTeamIdByPasteLabel(line);
    if (!tid) {
      notFound.push(line);
      return;
    }
    if (usedIds.has(tid)) return;
    usedIds.add(tid);
    const pos = visualPositions[idx];
    nextSlots[pos - 1] = tid;
  });

  GROUP_OPTIONS.forEach(og => {
    if (og !== g && Array.isArray(GROUP_EDITOR.slots[og])) {
      GROUP_EDITOR.slots[og] = GROUP_EDITOR.slots[og].map(id => (usedIds.has(id) ? '' : id));
    }
  });
  GROUP_EDITOR.slots[g] = nextSlots;
  renderGroupEditorModal();
  if (notFound.length) {
    showToast(`Đã điền ${usedIds.size}/${cap} đội Bảng ${g}. Không khớp ${notFound.length}: ${notFound.join(', ')}`, 'warn', 5000);
  } else {
    showToast(`Đã tự động điền ${usedIds.size}/${cap} đội vào Bảng ${g} theo thứ tự cặp đấu! Bấm "Lưu & Cập nhật Bảng ${g}".`, 'success', 4000);
  }
}

function editGroupQuickEditTeam(teamId) {
  if (!teamId) return;
  closeModal('modalGroupDraw');
  openTeamEditModal(teamId);
}

function editGroupSaveSingle(g) {
  if (!requirePinUnlocked()) return;
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const cap = sizes[g] || 16;
  const sparseSlots = (GROUP_EDITOR.slots[g] || new Array(cap).fill('')).slice(0, cap).map(id => id || null);
  const placedIds = new Set(sparseSlots.filter(Boolean));
  const placedCount = placedIds.size;

  pushUndoSnapshot();
  // Detach any team previously in group g that is no longer in sparseSlots
  Object.values(STATE.teams || {}).forEach(t => {
    if (t.group === g && !placedIds.has(t.id)) {
      t.group = '';
      t.groupPos = 0;
    }
  });
  // Detach any placed team from old group cleanly before applying to group g
  placedIds.forEach(tid => {
    if (STATE.teams?.[tid] && STATE.teams[tid].group !== g) {
      STATE.teams[tid].group = g;
    }
  });
  applySingleGroupIntoBracket(g, sparseSlots);
  STATE.seededGroups = Object.assign(STATE.seededGroups || {}, { [g]: true });
  addAudit('BRACKET', `Chỉnh sửa danh sách ${placedCount}/${cap} đội trong Bảng ${g}.`);
  saveState();
  renderAll();
  renderGroupEditorModal();
  showToast(`Đã lưu ${placedCount}/${cap} đội vào nhánh đấu Bảng ${g}!`, 'success');
}

async function editGroupSaveAll(lockRealtime = false) {
  if (!requirePinUnlocked()) return;
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const buckets = { A: [], B: [], C: [], D: [] };
  const placedMap = {};

  GROUP_OPTIONS.forEach(g => {
    const cap = sizes[g] || 16;
    const sl = (GROUP_EDITOR.slots[g] || new Array(cap).fill('')).slice(0, cap).map(id => id || null);
    while (sl.length < cap) sl.push(null);
    buckets[g] = sl;
    sl.forEach((tid, idx) => {
      if (tid) placedMap[tid] = { g, pos: idx + 1 };
    });
  });

  const confirmMsg = lockRealtime
    ? 'Lưu toàn bộ chỉnh sửa 4 Bảng A/B/C/D vào nhánh đấu, CHỐT CỨNG và đồng bộ Realtime?'
    : 'Lưu chỉnh sửa các đội của cả 4 Bảng A/B/C/D vào sơ đồ nhánh đấu?';
  if (!confirm(confirmMsg)) return;
  pushUndoSnapshot();
  Object.values(STATE.teams || {}).forEach(t => {
    if (placedMap[t.id]) {
      t.group = placedMap[t.id].g;
      t.groupPos = placedMap[t.id].pos;
    } else {
      t.group = '';
      t.groupPos = 0;
    }
  });
  STATE.matches = generate4GroupDoubleElim(buckets, sizes);
  STATE.seededGroups = { A: true, B: true, C: true, D: true };
  (STATE.stations || []).forEach(s => { s.matchId = null; });
  STATE.activeGroup = GROUP_EDITOR.activeGroup || 'A';
  STATE.activeBracketTab = 'all';
  if (STATE.ledScene) {
    STATE.ledScene.matchId = STATE.matches['A-UB1-01'] ? 'A-UB1-01' : (Object.keys(STATE.matches)[0] || 'GF');
  }
  closeModal('modalGroupDraw');
  if (lockRealtime) {
    await syncRealtimeNow('Lưu chỉnh sửa 4 Bảng A/B/C/D & chốt cứng bảng đấu (Realtime).');
  } else {
    addAudit('BRACKET', 'Lưu chỉnh sửa danh sách đội cả 4 Bảng A/B/C/D.');
    saveState();
    renderAll();
    showToast('Đã lưu chỉnh sửa toàn bộ 4 Bảng vào nhánh đấu!', 'success');
  }
}

function editGroupSaveAndLockRealtime() {
  return editGroupSaveAll(true);
}

function renderGroupEditorModal() {
  const titleEl = document.getElementById('groupEditorModalTitle');
  const body = document.getElementById('groupDrawModalBody');
  const footer = document.getElementById('groupDrawModalFooter');
  if (!body || !footer) return;

  const g = GROUP_EDITOR.activeGroup || 'A';
  const sizes = typeof getActiveGroupSizes === 'function' ? getActiveGroupSizes() : GROUP_CONFIG;
  const cap = sizes[g] || 16;
  const slots = (GROUP_EDITOR.slots[g] || new Array(cap).fill('')).slice(0, cap);
  while (slots.length < cap) slots.push('');
  const placedCount = slots.filter(Boolean).length;
  if (titleEl) titleEl.textContent = `CHỈNH SỬA CÁC ĐỘI TRONG BẢNG ${g} (${placedCount}/${cap} VỊ TRÍ)`;

  // Track where every team is currently placed inside GROUP_EDITOR.slots
  const teamDraftLoc = {};
  GROUP_OPTIONS.forEach(og => {
    (GROUP_EDITOR.slots[og] || []).forEach((tid, idx) => {
      if (tid) teamDraftLoc[tid] = { g: og, pos: idx + 1 };
    });
  });

  const allTeams = Object.values(STATE.teams || {}).sort((a, b) => {
    const locA = teamDraftLoc[a.id];
    const locB = teamDraftLoc[b.id];
    const priA = locA?.g === g ? 0 : (!locA ? 1 : 2);
    const priB = locB?.g === g ? 0 : (!locB ? 1 : 2);
    return priA - priB || (a.seed || 99) - (b.seed || 99);
  });

  const unplacedTeams = allTeams.filter(t => !teamDraftLoc[t.id]);

  const groupTabsHtml = `
    <div class="chip-bar" style="margin-bottom:10px;">
      ${GROUP_OPTIONS.map(grp => {
        const gCap = sizes[grp] || 16;
        const gPl = (GROUP_EDITOR.slots[grp] || []).filter(Boolean).length;
        return `
          <button type="button" class="subtab-chip ${g === grp ? 'active' : ''}" onclick="setGroupEditorTab('${grp}')">
            Bảng ${grp} (${gPl}/${gCap} đội)
          </button>
        `;
      }).join('')}
    </div>
  `;

  const pairs = typeof GROUP_PAIRS_16 !== 'undefined' ? GROUP_PAIRS_16 : [[1,16],[8,9],[4,13],[5,12],[2,15],[7,10],[3,14],[6,11]];
  const buildSlotRow = pos => {
    if (pos > cap) {
      return `
        <div class="draw-slot-row">
          <span class="draw-pos-pill">VT #${pos}</span>
          <select class="select-inline" style="flex:1;min-width:0;opacity:0.5;" disabled><option>— TRỐNG (BYE) —</option></select>
        </div>
      `;
    }
    const curId = slots[pos - 1] || '';
    const opts = ['<option value="">— Trống (Chưa chọn đội) —</option>']
      .concat(allTeams.map(t => {
        const loc = teamDraftLoc[t.id];
        let tagSuffix = '';
        if (loc && loc.g === g && loc.pos !== pos) tagSuffix = ` [đang ở VT #${loc.pos}]`;
        else if (loc && loc.g !== g) tagSuffix = ` [đang ở Bảng ${loc.g} #${loc.pos}]`;
        return `<option value="${t.id}" ${curId === t.id ? 'selected' : ''}>${escHtml(getTeamDisplay(t.id))}${escHtml(tagSuffix)}</option>`;
      }))
      .join('');
    return `
      <div class="draw-slot-row">
        <span class="draw-pos-pill">VT #${pos}</span>
        <select class="select-inline" style="flex:1;min-width:0;" onchange="editGroupPickSlotTeam('${g}',${pos},this.value)">${opts}</select>
        ${curId ? `<button type="button" class="btn btn-xs btn-cyan" title="Sửa tên đội & danh sách thành viên" onclick="editGroupQuickEditTeam('${curId}')">Sửa</button>` : ''}
        ${curId ? `<button type="button" class="btn btn-xs btn-red" title="Gỡ đội khỏi vị trí này" onclick="editGroupPickSlotTeam('${g}',${pos},'')">×</button>` : ''}
      </div>
    `;
  };

  const pairsHtml = pairs.map((pair, idx) => {
    const [pA, pB] = pair;
    const isByePair = pA > cap || pB > cap;
    const matchLabel = isByePair
      ? `Cặp ${idx + 1} · Miễn vòng 1 (BYE → ${g}-UB2-${String(Math.ceil((idx + 1) / 2)).padStart(2, '0')})`
      : `Cặp ${idx + 1} · Trận ${g}-UB1-${String(idx + 1).padStart(2, '0')}`;
    return `
      <div class="draw-pair-card ${isByePair ? 'is-bye' : ''}">
        <div class="draw-pair-head">
          <span>${escHtml(matchLabel)}</span>
          <span class="badge ${isByePair ? 'badge-gold' : 'badge-playing'}">${isByePair ? 'BYE' : 'BO1'}</span>
        </div>
        ${buildSlotRow(pA)}
        ${buildSlotRow(pB)}
      </div>
    `;
  }).join('');

  const unplacedHtml = unplacedTeams.length ? `
    <div class="draw-unplaced-bar">
      <strong style="font-size:11.5px;color:var(--accent);">Đội chưa vào bảng (${unplacedTeams.length} — bấm để thêm nhanh vào chỗ trống Bảng ${g}):</strong>
      ${unplacedTeams.map(t => `
        <button type="button" class="btn btn-xs btn-cyan" onclick="editGroupAssignChip('${g}','${t.id}')">
          + ${escHtml(getTeamDisplay(t.id))}
        </button>
      `).join('')}
    </div>
  ` : '';

  body.innerHTML = `
    ${groupTabsHtml}
    <div class="draw-toolbar">
      <span style="font-size:12.5px;color:var(--text-secondary);">Bảng <strong>${g}</strong>: đã chọn <strong>${placedCount}/${cap}</strong> đội (chọn trùng vị trí trong cùng bảng sẽ tự hoán đổi).</span>
      ${typeof DEFAULT_GROUP_SLOTS !== 'undefined' && DEFAULT_GROUP_SLOTS[g] ? `<button type="button" class="btn btn-sm btn-cyan" style="margin-left:auto;" onclick="editGroupLoadDefaultGroup('${g}')">Nạp chuẩn Bảng ${g}</button>` : ''}
      <button type="button" class="btn btn-sm btn-red" ${typeof DEFAULT_GROUP_SLOTS === 'undefined' || !DEFAULT_GROUP_SLOTS[g] ? 'style="margin-left:auto;"' : ''} onclick="editGroupClearAllSlots('${g}')">Gỡ hết đội Bảng ${g}</button>
      <button type="button" class="btn btn-sm btn-emerald" onclick="editGroupSaveSingle('${g}')">Lưu &amp; Cập nhật Bảng ${g}</button>
    </div>
    <details style="margin-bottom:10px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;padding:8px 12px;">
      <summary style="cursor:pointer;font-size:12px;font-weight:700;color:var(--accent);">Nhập nhanh từ danh sách (dán ${cap} tên đội theo thứ tự cặp đấu từ trên xuống)</summary>
      <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start;">
        <textarea id="groupEditorPasteInput" class="input-inline" rows="4" style="flex:1;min-width:240px;font-family:var(--font-mono);font-size:12px;resize:vertical;"
          placeholder="Dán danh sách ${cap} đội (mỗi đội 1 dòng), ví dụ:&#10;TLH 6&#10;CNTT 5&#10;TLH 4&#10;EET 4..."></textarea>
        <button type="button" class="btn btn-sm btn-gold" onclick="editGroupApplyPasteList('${g}')">Điền vào Bảng ${g}</button>
      </div>
    </details>
    ${unplacedHtml}
    <div class="draw-pair-grid">${pairsHtml}</div>
  `;

  footer.innerHTML = `
    <span style="margin-right:auto;font-size:12px;color:var(--text-muted);">Bạn có thể thêm, đổi, gỡ đội hoặc bấm "Sửa" để đổi tên đội / thành viên ngay.</span>
    <button type="button" class="btn btn-sm" onclick="closeModal('modalGroupDraw')">Đóng</button>
    <button type="button" class="btn btn-sm btn-gold" onclick="editGroupSaveAll(false)">Lưu cả 4 Bảng vào nhánh</button>
    <button type="button" class="btn btn-sm btn-emerald" onclick="editGroupSaveAndLockRealtime()">Lưu &amp; Chốt bảng đấu (Realtime)</button>
  `;
}

/* ==================== AUDITORIUM SEATING MAP (HT1-GD2 & HT2-GD2) ==================== */
let activeSeatingHall = 'HT1'; // 'HT1' | 'HT2' | 'BOTH'
let seatingSearchQuery = '';
let seatingBrushMode = 'modal'; // 'modal' | 'team' | 'erase'
let seatingBrushTeamId = '';
let activeSeatEdit = null; // { hallKey, cellKey }

function ensureSeatingState() {
  if (!STATE.seatingMaps || typeof STATE.seatingMaps !== 'object') {
    STATE.seatingMaps = typeof createDefaultSeatingMaps === 'function' ? createDefaultSeatingMaps() : {
      HT1: { id: 'HT1', title: 'SƠ ĐỒ CHỖ NGỒI HT1-GD2 — BẢNG A & BẢNG C', groups: ['A', 'C'], ktvSide: 'right', cells: {} },
      HT2: { id: 'HT2', title: 'SƠ ĐỒ CHỖ NGỒI HT2-GD2 — BẢNG B & BẢNG D', groups: ['B', 'D'], ktvSide: 'left', cells: {} }
    };
  }
  ['HT1', 'HT2'].forEach(hk => {
    if (!STATE.seatingMaps[hk]) {
      STATE.seatingMaps[hk] = { id: hk, title: hk, groups: hk === 'HT1' ? ['A', 'C'] : ['B', 'D'], ktvSide: hk === 'HT1' ? 'right' : 'left', cells: {} };
    }
    if (!STATE.seatingMaps[hk].cells) STATE.seatingMaps[hk].cells = {};
  });
  return STATE.seatingMaps;
}

function getSeatDisplayInfo(cell) {
  if (!cell) return { hasContent: false, mainText: '', groupTag: '', note: '', colorClass: '' };
  const t = cell.teamId ? STATE.teams?.[cell.teamId] : null;
  const custom = (cell.label || '').trim();
  const mainText = custom || (t ? getTeamDisplay(t.id) : '');
  const hasContent = Boolean(t || custom);
  const effectiveGrp = (cell.badgeColor && cell.badgeColor !== 'auto') ? cell.badgeColor : (t?.group || '');
  let colorClass = hasContent ? 'is-filled' : '';
  if (effectiveGrp === 'staff') colorClass = 'seat-staff';
  else if (['A', 'B', 'C', 'D'].includes(effectiveGrp)) colorClass = `seat-grp-${effectiveGrp}`;
  const groupTag = effectiveGrp === 'staff' ? 'BTC/TT' : (['A', 'B', 'C', 'D'].includes(effectiveGrp) ? `BẢNG ${effectiveGrp}` : '');
  return {
    hasContent,
    mainText,
    groupTag,
    note: (cell.note || '').trim(),
    colorClass,
    team: t
  };
}

function setSeatingCellData(hallKey, cellKey, data, clearSameTeamElsewhere = true) {
  const maps = ensureSeatingState();
  const hall = maps[hallKey];
  if (!hall) return;
  const teamId = data?.teamId || '';
  const label = (data?.label || '').trim();
  const note = (data?.note || '').trim();
  const badgeColor = data?.badgeColor || 'auto';

  if (teamId && clearSameTeamElsewhere) {
    ['HT1', 'HT2'].forEach(hk => {
      const cells = maps[hk]?.cells || {};
      Object.keys(cells).forEach(k => {
        if ((hk !== hallKey || k !== cellKey) && cells[k]?.teamId === teamId) {
          delete cells[k];
        }
      });
    });
  }

  if (!teamId && !label && !note) {
    delete hall.cells[cellKey];
  } else {
    hall.cells[cellKey] = { teamId, label, note, badgeColor };
  }
}

function selectSeatingBrushTeam(tid) {
  if (seatingBrushMode === 'team' && seatingBrushTeamId === tid) {
    seatingBrushMode = 'modal';
    seatingBrushTeamId = '';
  } else {
    seatingBrushMode = 'team';
    seatingBrushTeamId = tid;
  }
  renderView();
}

function setSeatingBrushMode(mode) {
  seatingBrushMode = mode;
  if (mode !== 'team') seatingBrushTeamId = '';
  renderView();
}

function onSeatingCellClick(hallKey, cellKey, editable) {
  ensureSeatingState();
  const cell = STATE.seatingMaps[hallKey]?.cells?.[cellKey];
  if (!editable) {
    const info = getSeatDisplayInfo(cell);
    const [col, row] = cellKey.split('-');
    const hallLabel = hallKey === 'HT1' ? 'HT1-GD2' : 'HT2-GD2';
    showToast(info.hasContent ? `${hallLabel} · Dãy ${col} Hàng ${row}: ${info.mainText}${info.note ? ' (' + info.note + ')' : ''}` : `${hallLabel} · Dãy ${col} Hàng ${row}: Ghế trống`, 'info');
    return;
  }
  if (!requirePinUnlocked()) return;

  if (seatingBrushMode === 'erase') {
    if (!cell) return;
    pushUndoSnapshot();
    delete STATE.seatingMaps[hallKey].cells[cellKey];
    saveState();
    renderAll();
    return;
  }

  if (seatingBrushMode === 'team' && seatingBrushTeamId) {
    const t = STATE.teams?.[seatingBrushTeamId];
    if (!t) return;
    pushUndoSnapshot();
    setSeatingCellData(hallKey, cellKey, { teamId: t.id, label: '', note: '', badgeColor: 'auto' }, true);
    addAudit('SEATING', `Xếp ${getTeamDisplay(t.id)} vào ${hallKey} ô ${cellKey}.`);
    saveState();
    // Auto-advance brush to next unseated team in same hall's groups if available
    const hallGrps = STATE.seatingMaps[hallKey]?.groups || [];
    const nextUnseated = Object.values(STATE.teams || {})
      .sort((a, b) => (a.seed || 99) - (b.seed || 99))
      .find(x => x.id !== t.id && (hallGrps.includes(x.group) || activeSeatingHall === 'BOTH') && !findTeamSeatingLocation(x.id));
    seatingBrushTeamId = nextUnseated ? nextUnseated.id : '';
    if (!seatingBrushTeamId) seatingBrushMode = 'modal';
    renderAll();
    return;
  }

  openSeatCellModal(hallKey, cellKey);
}

function openSeatCellModal(hallKey, cellKey) {
  ensureSeatingState();
  activeSeatEdit = { hallKey, cellKey };
  const hall = STATE.seatingMaps[hallKey];
  const cell = hall?.cells?.[cellKey] || { teamId: '', label: '', note: '', badgeColor: 'auto' };
  const [col, row] = cellKey.split('-');
  const hallLabel = hallKey === 'HT1' ? 'HT1-GD2 (Bảng A & C)' : 'HT2-GD2 (Bảng B & D)';

  const titleEl = document.getElementById('seatCellModalTitle');
  const bodyEl = document.getElementById('seatCellModalBody');
  const footerEl = document.getElementById('seatCellModalFooter');
  if (!bodyEl || !footerEl) return;
  if (titleEl) titleEl.textContent = `CHỖ NGỒI ${hallLabel} — DÃY ${col} · HÀNG ${row}`;

  const hallGrps = hall?.groups || [];
  const allT = Object.values(STATE.teams || {}).sort((a, b) => {
    const aPri = hallGrps.includes(a.group) ? 0 : 1;
    const bPri = hallGrps.includes(b.group) ? 0 : 1;
    return aPri - bPri || (a.group || 'Z').localeCompare(b.group || 'Z') || (a.seed || 99) - (b.seed || 99);
  });

  const teamOpts = ['<option value="">— Không gắn đội (hoặc tự gõ bên dưới) —</option>']
    .concat(allT.map(t => {
      const loc = findTeamSeatingLocation(t.id);
      const locTxt = loc && (loc.hallKey !== hallKey || loc.key !== cellKey) ? ` [đang ngồi ${loc.hallLabel} ${loc.key}]` : '';
      const grpTxt = t.group ? `Bảng ${t.group} · ` : '';
      return `<option value="${t.id}" ${cell.teamId === t.id ? 'selected' : ''}>${escHtml(grpTxt + getTeamDisplay(t.id) + locTxt)}</option>`;
    }))
    .join('');

  bodyEl.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div>
        <label style="display:block;font-size:11px;font-weight:800;color:var(--accent);text-transform:uppercase;margin-bottom:5px;">1. Chọn nhanh Đội tuyển vào ghế Dãy ${escHtml(col)} Hàng ${escHtml(row)}</label>
        <select id="seatEditTeamId" class="select-inline" style="width:100%;" onchange="onSeatModalTeamChange()">${teamOpts}</select>
      </div>
      <div>
        <label style="display:block;font-size:11px;font-weight:800;color:var(--text-secondary);text-transform:uppercase;margin-bottom:5px;">2. Hoặc Tự điền tên / chữ hiển thị trên ghế</label>
        <input type="text" id="seatEditLabel" class="input-inline" style="width:100%;font-family:inherit;"
          value="${escHtml(cell.label || '')}"
          placeholder="Để trống sẽ tự hiện tên đội ở mục 1, hoặc tự gõ VD: BTC / Trọng tài / Đội A...">
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <label style="display:block;font-size:11px;font-weight:800;color:var(--text-secondary);text-transform:uppercase;margin-bottom:5px;">Ghi chú (tùy chọn)</label>
          <input type="text" id="seatEditNote" class="input-inline" style="width:100%;font-family:inherit;"
            value="${escHtml(cell.note || '')}" placeholder="VD: Hàng đầu / 6 người...">
        </div>
        <div>
          <label style="display:block;font-size:11px;font-weight:800;color:var(--text-secondary);text-transform:uppercase;margin-bottom:5px;">Màu nhận diện ô ghế</label>
          <select id="seatEditColor" class="select-inline" style="width:100%;">
            <option value="auto" ${(!cell.badgeColor || cell.badgeColor === 'auto') ? 'selected' : ''}>Tự động theo Bảng của đội</option>
            <option value="A" ${cell.badgeColor === 'A' ? 'selected' : ''}>Bảng A (Xanh dương)</option>
            <option value="B" ${cell.badgeColor === 'B' ? 'selected' : ''}>Bảng B (Vàng)</option>
            <option value="C" ${cell.badgeColor === 'C' ? 'selected' : ''}>Bảng C (Xanh ngọc)</option>
            <option value="D" ${cell.badgeColor === 'D' ? 'selected' : ''}>Bảng D (Tím)</option>
            <option value="staff" ${cell.badgeColor === 'staff' ? 'selected' : ''}>BTC / Trọng tài / KTV (Cam)</option>
          </select>
        </div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <button type="button" class="btn btn-sm btn-red" style="margin-right:auto;" onclick="clearActiveSeatCell()">Xóa trống ô này</button>
    <button type="button" class="btn btn-sm" onclick="closeModal('modalSeatCell')">Hủy</button>
    <button type="button" class="btn btn-sm btn-gold" onclick="saveSeatCellModal()">Lưu chỗ ngồi</button>
  `;
  openModal('modalSeatCell');
}

function onSeatModalTeamChange() {
  const tid = document.getElementById('seatEditTeamId')?.value || '';
  const lbl = document.getElementById('seatEditLabel');
  if (tid && lbl && !lbl.value.trim()) {
    lbl.placeholder = `Tự động hiển thị: ${getTeamDisplay(tid)}`;
  }
}

function saveSeatCellModal() {
  if (!requirePinUnlocked() || !activeSeatEdit) return;
  const { hallKey, cellKey } = activeSeatEdit;
  const teamId = document.getElementById('seatEditTeamId')?.value || '';
  const label = (document.getElementById('seatEditLabel')?.value || '').trim();
  const note = (document.getElementById('seatEditNote')?.value || '').trim();
  const badgeColor = document.getElementById('seatEditColor')?.value || 'auto';
  pushUndoSnapshot();
  setSeatingCellData(hallKey, cellKey, { teamId, label, note, badgeColor }, true);
  addAudit('SEATING', `Cập nhật chỗ ngồi ${hallKey} ô ${cellKey}${teamId ? ': ' + getTeamDisplay(teamId) : (label ? ': ' + label : '')}`);
  saveState();
  closeModal('modalSeatCell');
  renderAll();
  showToast(`Đã lưu chỗ ngồi ${hallKey} · ô ${cellKey}.`, 'success');
}

function clearActiveSeatCell() {
  if (!requirePinUnlocked() || !activeSeatEdit) return;
  const { hallKey, cellKey } = activeSeatEdit;
  pushUndoSnapshot();
  delete STATE.seatingMaps[hallKey].cells[cellKey];
  saveState();
  closeModal('modalSeatCell');
  renderAll();
  showToast(`Đã xóa trống ô ${cellKey}.`, 'info');
}

function clearHallSeating(hallKey) {
  if (!requirePinUnlocked()) return;
  ensureSeatingState();
  const label = hallKey === 'HT1' ? 'HT1-GD2 (Bảng A & C)' : 'HT2-GD2 (Bảng B & D)';
  if (!confirm(`Xóa toàn bộ chỗ ngồi đã điền trong hội trường ${label}? (Có thể Ctrl+Z hoàn tác)`)) return;
  pushUndoSnapshot();
  STATE.seatingMaps[hallKey].cells = {};
  addAudit('SEATING', `Xóa toàn bộ chỗ ngồi hội trường ${label}.`);
  saveState();
  renderAll();
  showToast(`Đã xóa trống sơ đồ ${label}.`, 'info');
}

function exportSeatingMapsCsv() {
  ensureSeatingState();
  const rows = [['Hội trường', 'Hàng', 'Dãy A', 'Dãy B', 'Dãy C', 'Dãy D']];
  ['HT1', 'HT2'].forEach(hk => {
    const hall = STATE.seatingMaps[hk];
    const hLabel = hk === 'HT1' ? 'HT1-GD2 (Bảng A & C)' : 'HT2-GD2 (Bảng B & D)';
    for (let r = 11; r >= 1; r--) {
      const cols = ['A', 'B', 'C', 'D'].map(c => {
        const info = getSeatDisplayInfo(hall.cells[`${c}-${r}`]);
        if (!info.hasContent) return '';
        return info.note ? `${info.mainText} (${info.note})` : info.mainText;
      });
      rows.push([hLabel, `Hàng ${r}`, ...cols]);
    }
  });
  downloadCsvFile(rows, 'SoDo_ChoNgoi_HT1_HT2_LienQuan_DAINAM2026.csv');
}

function buildHallBoardHtml(hallKey, editable, searchQ) {
  const maps = ensureSeatingState();
  const hall = maps[hallKey];
  const cells = hall.cells || {};
  const filledCnt = Object.values(cells).filter(c => c && (c.teamId || (c.label && c.label.trim()))).length;

  const renderSeatBtn = (col, row) => {
    const key = `${col}-${row}`;
    const info = getSeatDisplayInfo(cells[key]);
    const hay = normalizeVN(`${key} ${col}${row} ${info.mainText} ${info.groupTag} ${info.note}`);
    const isHit = searchQ && hay.includes(searchQ);
    const isDim = searchQ && !isHit;
    return `
      <button type="button"
        class="hall-seat-cell ${editable ? 'is-editable' : ''} ${info.colorClass} ${isHit ? 'seat-hit' : ''} ${isDim ? 'seat-dim' : ''}"
        onclick="onSeatingCellClick('${hallKey}','${key}',${editable})"
        title="${hallKey} · Dãy ${col} Hàng ${row}${info.hasContent ? ': ' + escHtml(info.mainText) : ' (Trống - bấm để điền)'}">
        <div class="hall-seat-top">
          <span class="hall-seat-code">${col}${row}</span>
          ${info.groupTag ? `<span class="hall-seat-grp">${escHtml(info.groupTag)}</span>` : ''}
        </div>
        ${info.hasContent
          ? `<div class="hall-seat-main">${escHtml(info.mainText)}</div>${info.note ? `<div class="hall-seat-note">${escHtml(info.note)}</div>` : ''}`
          : `<div class="hall-seat-empty">${editable ? '+ Điền chỗ' : 'Trống'}</div>`}
      </button>
    `;
  };

  let rowsHtml = '';
  for (let r = 11; r >= 1; r--) {
    rowsHtml += `
      <div class="hall-row">
        <div class="hall-row-num">${r}</div>
        ${renderSeatBtn('A', r)}
        <div></div>
        ${renderSeatBtn('B', r)}
        <div class="hall-aisle-center">${r === 6 ? 'LỐI ĐI' : ''}</div>
        ${renderSeatBtn('C', r)}
        <div></div>
        ${renderSeatBtn('D', r)}
        <div class="hall-row-num">${r}</div>
      </div>
    `;
  }

  const stageHtml = hall.ktvSide === 'left'
    ? `
      <div class="hall-stage-grid">
        <div class="hall-door-box" style="grid-column:1 / 2;">CỬA</div>
        <div class="hall-ktv-box" style="grid-column:2 / 3;">KTV</div>
        <div class="hall-led-box">SÂN KHẤU — MÀN LED</div>
        <div class="hall-door-box" style="grid-column:8 / 10;">CỬA</div>
      </div>
    `
    : `
      <div class="hall-stage-grid">
        <div class="hall-door-box" style="grid-column:1 / 3;">CỬA</div>
        <div class="hall-led-box">SÂN KHẤU — MÀN LED</div>
        <div class="hall-ktv-box" style="grid-column:8 / 9;">KTV</div>
        <div class="hall-door-box" style="grid-column:9 / 10;">CỬA</div>
      </div>
    `;

  return `
    <div class="hall-panel">
      <div class="hall-panel-head">
        <div>
          <div class="hall-panel-title">${escHtml(hall.title)}</div>
          <div class="hall-panel-sub">${escHtml(hall.subtitle)} · Đã xếp <strong>${filledCnt}/44</strong> ô</div>
        </div>
        ${editable ? `<button type="button" class="btn btn-xs btn-red" onclick="clearHallSeating('${hallKey}')">Xóa trống ${hallKey}</button>` : ''}
      </div>
      <div class="hall-grid-scroll">
        <div class="hall-board">
          ${rowsHtml}
          <div class="hall-row hall-axis-row">
            <div class="hall-axis-box">Hàng</div>
            <div class="hall-axis-box">Dãy A</div>
            <div></div>
            <div class="hall-axis-box">Dãy B</div>
            <div></div>
            <div class="hall-axis-box">Dãy C</div>
            <div></div>
            <div class="hall-axis-box">Dãy D</div>
            <div class="hall-axis-box">Hàng</div>
          </div>
          ${stageHtml}
        </div>
      </div>
    </div>
  `;
}

function buildSeatingHallsBodyHtml(editable = true) {
  const q = normalizeVN(seatingSearchQuery);
  const hallsHtml = activeSeatingHall === 'BOTH'
    ? `<div class="seating-halls-wrap two-halls">${buildHallBoardHtml('HT1', editable, q)}${buildHallBoardHtml('HT2', editable, q)}</div>`
    : `<div class="seating-halls-wrap">${buildHallBoardHtml(activeSeatingHall, editable, q)}</div>`;
  return hallsHtml;
}

function onSeatingSearchInput(val, editable = true) {
  seatingSearchQuery = val || '';
  const host = document.getElementById('seatingHallsHost');
  if (host) host.innerHTML = buildSeatingHallsBodyHtml(editable);
}

function resetSeatingMapsToDefault() {
  if (!requirePinUnlocked()) return;
  if (!confirm('Khôi phục toàn bộ sơ đồ chỗ ngồi HT1-GD2 & HT2-GD2 về bản chuẩn đã nhập?')) return;
  pushUndoSnapshot();
  STATE.seatingMaps = createDefaultSeatingMaps();
  addAudit('SEATING', 'Khôi phục sơ đồ chỗ ngồi HT1-GD2 & HT2-GD2 về bản chuẩn.');
  saveState();
  renderAll();
  showToast('Đã khôi phục sơ đồ chỗ ngồi chuẩn HT1 & HT2!', 'success');
}

function renderSeatingView(root, editable = true) {
  ensureSeatingState();
  const q = normalizeVN(seatingSearchQuery);
  const rerender = editable ? 'renderView()' : 'renderPlayerView()';
  const countFilled = hk => Object.values(STATE.seatingMaps[hk]?.cells || {}).filter(c => c && (c.teamId || (c.label && c.label.trim()))).length;
  const c1 = countFilled('HT1');
  const c2 = countFilled('HT2');

  let brushBarHtml = '';
  if (editable) {
    const focusGroups = activeSeatingHall === 'HT1' ? ['A', 'C'] : (activeSeatingHall === 'HT2' ? ['B', 'D'] : ['A', 'B', 'C', 'D']);
    const teamsPool = Object.values(STATE.teams || {}).sort((a, b) => {
      const ap = focusGroups.includes(a.group) ? 0 : 1;
      const bp = focusGroups.includes(b.group) ? 0 : 1;
      return ap - bp || (a.seed || 99) - (b.seed || 99);
    });
    const unseated = teamsPool.filter(t => !findTeamSeatingLocation(t.id));

    brushBarHtml = `
      <div class="hall-brush-bar">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
          <strong style="font-size:11.5px;color:var(--gold);text-transform:uppercase;">Chế độ điền nhanh:</strong>
          <button type="button" class="btn btn-xs ${seatingBrushMode === 'modal' ? 'btn-gold' : ''}" onclick="setSeatingBrushMode('modal')">Bấm ô để tự điền / chọn đội</button>
          <button type="button" class="btn btn-xs ${seatingBrushMode === 'erase' ? 'btn-red' : ''}" onclick="setSeatingBrushMode('erase')">Chạm ô để xóa nhanh</button>
          <span style="font-size:11.5px;color:var(--text-muted);margin-left:auto;">Chưa xếp chỗ: <strong>${unseated.length}/${teamsPool.length}</strong> đội (bấm tên đội bên dưới rồi chạm vào ghế để đặt nhanh)</span>
        </div>
        <div class="hall-brush-chips">
          ${unseated.slice(0, 30).map(t => {
            const isSel = seatingBrushMode === 'team' && seatingBrushTeamId === t.id;
            return `
              <button type="button" class="btn btn-xs ${isSel ? 'btn-gold' : 'btn-cyan'}" onclick="selectSeatingBrushTeam('${t.id}')">
                ${t.group ? `B${t.group}·` : ''}${escHtml(t.name)}
              </button>
            `;
          }).join('')}
          ${unseated.length > 30 ? `<span style="font-size:11px;color:var(--text-muted);align-self:center;">...và ${unseated.length - 30} đội khác (chọn trong ô ghế)</span>` : ''}
        </div>
      </div>
    `;
  }

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">SƠ ĐỒ CHỖ NGỒI HỘI TRƯỜNG HT1-GD2 &amp; HT2-GD2 (${c1 + c2}/88 Ô)</h2>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${editable ? `<button type="button" class="btn btn-sm btn-gold" onclick="resetSeatingMapsToDefault()">Khôi phục Sơ đồ gốc</button><button type="button" class="btn btn-sm btn-cyan" onclick="exportSeatingMapsCsv()">Xuất Sơ đồ (.CSV)</button>` : ''}
        </div>
      </div>
      <div class="card-body">
        <div class="chip-bar">
          <button type="button" class="subtab-chip ${activeSeatingHall === 'HT1' ? 'active' : ''}" onclick="activeSeatingHall='HT1';${rerender}">
            HT1-GD2 · Bảng A &amp; C (${c1}/44)
          </button>
          <button type="button" class="subtab-chip ${activeSeatingHall === 'HT2' ? 'active' : ''}" onclick="activeSeatingHall='HT2';${rerender}">
            HT2-GD2 · Bảng B &amp; D (${c2}/44)
          </button>
          <button type="button" class="subtab-chip ${activeSeatingHall === 'BOTH' ? 'active' : ''}" onclick="activeSeatingHall='BOTH';${rerender}">
            Xem cả 2 Hội trường
          </button>
          <input type="text" id="seatingSearchInput" class="input-inline bt-search-input" style="margin-left:auto;"
            placeholder="Tìm tên đội hoặc ô ghế (VD: A5, CNBD 1)..."
            value="${escHtml(seatingSearchQuery)}"
            oninput="onSeatingSearchInput(this.value,${editable})">
        </div>
        ${brushBarHtml}
        <div id="seatingHallsHost">${buildSeatingHallsBodyHtml(editable)}</div>
        <div class="bt-legend" style="margin-top:10px;">
          <span><i class="bt-leg-line" style="background:#38bdf8;"></i> Bảng A</span>
          <span><i class="bt-leg-line" style="background:#eab308;"></i> Bảng B</span>
          <span><i class="bt-leg-line" style="background:#10b981;"></i> Bảng C</span>
          <span><i class="bt-leg-line" style="background:#a855f7;"></i> Bảng D</span>
          <span><i class="bt-leg-line" style="background:#f97316;"></i> BTC / Trọng tài / KTV</span>
          <span style="margin-left:auto;color:var(--text-muted);">${editable ? 'Bấm vào bất kỳ ô ghế nào để chọn đội hoặc tự điền tên chỗ ngồi.' : 'Bấm vào ô ghế để xem chi tiết vị trí ngồi của đội.'}</span>
        </div>
      </div>
    </div>
  `;
}

/* ==================== GLOBAL SHORTCUTS & CTRL+V PASTE ==================== */
document.addEventListener('keydown', e => {
  if (document.body.classList.contains('led-standalone') || document.body.classList.contains('player-standalone') || document.body.classList.contains('referee-standalone')) return;
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-backdrop.open').forEach(el => el.classList.remove('open'));
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      e.preventDefault(); undoAction();
    }
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
    if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      e.preventDefault(); redoAction();
    }
  }
});

document.addEventListener('paste', e => {
  const items = e.clipboardData?.items || [];
  let imgFile = null;
  for (const it of items) {
    if (it.type && it.type.startsWith('image/')) { imgFile = it.getAsFile(); break; }
  }
  if (!imgFile) return;

  if (document.getElementById('modalMatchControl')?.classList.contains('open') && activeMatchModalId) {
    e.preventDefault();
    uploadGameProof(activeMatchModalId, activeMatchGameIdx, imgFile);
  } else if (document.getElementById('modalViolation')?.classList.contains('open')) {
    e.preventDefault();
    handleViolationEvidenceFile(imgFile);
    showToast('Đã dán ảnh bằng chứng xử phạt từ Clipboard.', 'success');
  } else if (document.getElementById('modalDispute')?.classList.contains('open')) {
    e.preventDefault();
    handleDisputeEvidenceFile(imgFile);
    showToast('Đã dán ảnh minh chứng khiếu nại từ Clipboard.', 'success');
  }
});

window.addEventListener('DOMContentLoaded', () => {
  if (document.body.classList.contains('led-standalone') || document.body.classList.contains('player-standalone') || document.body.classList.contains('referee-standalone')) return;
  loadState();
  if (isAdminAuthenticated()) bootstrapAdminApp();
  else showAdminLoginGate();
});
