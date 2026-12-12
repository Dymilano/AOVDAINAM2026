/* ============================================================================
   DAINAM GAMES 2026 — LIÊN QUÂN MOBILE — MOBILE GROUP REFEREE PORTAL (/referee)
   Thumb-Friendly Phone/iPad UI: Group Picker (Nhận bảng) | Live Score & Camera Proof |
   10-Min Team Pause Clocks | 1-Tap Check-in | Global Ban/Pick | Penalty & Dispute
   ============================================================================ */

const REF_SESSION_KEY = 'DAINAM_GAMES_2026_AOV_REF_SESSION_V1';
const REF_GROUP_DEFS = [
  { id: 'A', label: 'Bảng A · HT1-GD2 (16 đội)' },
  { id: 'B', label: 'Bảng B · HT2-GD2 (16 đội)' },
  { id: 'C', label: 'Bảng C · HT1-GD2 (14 đội)' },
  { id: 'D', label: 'Bảng D · HT2-GD2 (13 đội)' },
  { id: 'FINALS', label: 'Vòng Chung Kết Tổng' },
  { id: 'ALL', label: 'Tất cả các bảng' }
];
let REF_SESSION = null; // { name, groupKey, activeMatchId, ok }
let REF_TAB = 'match'; // 'match' | 'checkin' | 'gbp' | 'incident'
let REF_GAME_IDX = 0;
let REF_INCIDENT_MODE = 'penalty'; // 'penalty' | 'dispute'
let refEvidenceDataUrl = null;
let refLastRaw = '';
let refQueueStatusFilter = 'READY'; // 'READY' | 'LIVE' | 'COMPLETED' | 'ALL'
let refQueueSearch = '';

// Independent 10-minute Pause countdown timers per side (client-side for active match)
let REF_PAUSE_TIMERS = {
  matchId: null,
  A: { sec: 600, running: false },
  B: { sec: 600, running: false }
};

/* ==================== 1. AUTH & SESSION ==================== */
function loadRefSession() {
  try {
    const raw = sessionStorage.getItem(REF_SESSION_KEY) || localStorage.getItem(REF_SESSION_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    return (obj && obj.ok) ? obj : null;
  } catch (e) { return null; }
}

function saveRefSession(sess) {
  REF_SESSION = sess;
  try {
    const s = JSON.stringify(sess);
    sessionStorage.setItem(REF_SESSION_KEY, s);
    localStorage.setItem(REF_SESSION_KEY, s);
  } catch (e) {}
}

function getRefGroupDef(groupKey) {
  return REF_GROUP_DEFS.find(g => g.id === groupKey) || REF_GROUP_DEFS[0];
}

function populateRefLoginControls() {
  const urlGrp = (new URLSearchParams(window.location.search).get('group') || '').toUpperCase();
  const grpSel = document.getElementById('refGroupInitSel');
  if (grpSel) {
    grpSel.innerHTML = REF_GROUP_DEFS.map(g =>
      `<option value="${escHtml(g.id)}" ${g.id === urlGrp ? 'selected' : ''}>${escHtml(g.label)}</option>`
    ).join('');
  }
  const dl = document.getElementById('refLoginNameList');
  if (dl) {
    dl.innerHTML = (STATE.referees || []).map(r => `<option value="${escHtml(r.name)}">`).join('');
  }
}

function showRefLoginGate() {
  document.getElementById('refAppShell').style.display = 'none';
  document.getElementById('refLoginGate').style.display = 'flex';
  populateRefLoginControls();
  setTimeout(() => document.getElementById('refPinInput')?.focus(), 60);
}

function submitRefLogin() {
  const errEl = document.getElementById('refLoginError');
  const pin = (document.getElementById('refPinInput')?.value || '').trim();
  const expected = String(STATE?.settings?.pinCode || 'dnulq2026');
  if (pin !== expected) {
    if (errEl) errEl.textContent = 'Mã PIN Trọng tài không chính xác.';
    return;
  }
  const name = (document.getElementById('refNameInput')?.value || '').trim() || 'Trọng tài';
  const groupKey = document.getElementById('refGroupInitSel')?.value || 'A';
  if (errEl) errEl.textContent = '';

  saveRefSession({ name, groupKey, activeMatchId: '', ok: true, ts: Date.now() });
  bootstrapRefApp();
  showToast(`Xin chào ${name} — Đang nhận ${getRefGroupDef(groupKey).label}.`, 'success');
}

function refLogout() {
  if (!confirm('Thoát khỏi ca Trọng tài trên thiết bị này?')) return;
  try {
    sessionStorage.removeItem(REF_SESSION_KEY);
    localStorage.removeItem(REF_SESSION_KEY);
  } catch (e) {}
  REF_SESSION = null;
  showRefLoginGate();
}

function bootstrapRefApp() {
  if (!REF_SESSION) return;
  if (!REF_SESSION.groupKey || !REF_GROUP_DEFS.some(g => g.id === REF_SESSION.groupKey)) {
    REF_SESSION.groupKey = 'A';
  }
  const urlGrp = (new URLSearchParams(window.location.search).get('group') || '').toUpperCase();
  if (urlGrp && REF_GROUP_DEFS.some(g => g.id === urlGrp)) {
    REF_SESSION.groupKey = urlGrp;
    REF_SESSION.activeMatchId = '';
    saveRefSession(REF_SESSION);
  }
  document.getElementById('refLoginGate').style.display = 'none';
  document.getElementById('refAppShell').style.display = 'flex';
  renderRefShell();
}

/* ==================== 2. HEADER, GROUP & CLOCK ==================== */
function getActiveRefGroup() {
  const gk = REF_SESSION?.groupKey;
  return REF_GROUP_DEFS.some(g => g.id === gk) ? gk : 'A';
}

function getActiveRefMatch() {
  const mid = REF_SESSION?.activeMatchId;
  if (!mid) return null;
  const m = STATE.matches?.[mid] || null;
  if (m) ensureMatchGamesLength(m);
  return m;
}

function refSwitchGroup(groupKey) {
  if (!REF_SESSION) return;
  REF_SESSION.groupKey = REF_GROUP_DEFS.some(g => g.id === groupKey) ? groupKey : 'A';
  REF_SESSION.activeMatchId = '';
  saveRefSession(REF_SESSION);
  REF_GAME_IDX = 0;
  renderRefShell();
}

function refSwitchTab(tab) {
  REF_TAB = tab;
  document.querySelectorAll('#refBottomNav .ref-nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  renderRefBody();
}

function refToggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  const next = cur === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  const btn = document.getElementById('btnRefTheme');
  if (btn) btn.textContent = next === 'light' ? 'Sáng' : 'Tối';
}

function updateRefClocks() {
  const t = STATE?.timer || { remainingSec: 300, running: false, targetTs: null };
  let sec = t.remainingSec ?? 300;
  if (t.running && t.targetTs) sec = Math.max(0, Math.ceil((t.targetTs - Date.now()) / 1000));
  const el = document.getElementById('refTimerDisplay');
  if (el) { el.textContent = formatTimer(sec); el.classList.toggle('urgent', sec <= 30); }

  // Tick local Pause clocks if running
  ['A', 'B'].forEach(side => {
    const pt = REF_PAUSE_TIMERS[side];
    if (pt.running && pt.sec > 0) {
      pt.sec--;
      if (pt.sec <= 0) {
        pt.running = false;
        showToast(`HẾT THỜI GIAN PAUSE (10 PHÚT) CỦA ĐỘI ${side}!`, 'error');
      }
      const pEl = document.getElementById(`refPauseClock-${side}`);
      if (pEl) {
        pEl.textContent = formatTimer(pt.sec);
        pEl.classList.toggle('urgent', pt.sec <= 60);
      }
    }
  });
}

function refTogglePauseClock(side) {
  const m = getActiveRefMatch();
  if (!m) return;
  if (REF_PAUSE_TIMERS.matchId !== m.id) {
    REF_PAUSE_TIMERS = { matchId: m.id, A: { sec: 600, running: false }, B: { sec: 600, running: false } };
  }
  const pt = REF_PAUSE_TIMERS[side];
  const wasRunning = pt.running;
  pt.running = !wasRunning;
  if (!wasRunning) {
    // Auto increment pause count on start
    const key = side === 'A' ? 'pauseCountA' : 'pauseCountB';
    m[key] = (Number(m[key]) || 0) + 1;
    const lim = STATE.settings.maxPausesPerTeam || 2;
    if (m[key] > lim) showToast(`Cảnh báo: Đội ${side} vượt quá ${lim} lượt Pause!`, 'error');
    addAudit('PAUSE', `[${REF_SESSION?.name || 'TT'}] ${m.id} — Đội ${side} bật Pause (lần ${m[key]})`);
    saveState();
  }
  renderRefBody();
}

function refResetPauseClock(side) {
  REF_PAUSE_TIMERS[side] = { sec: 600, running: false };
  renderRefBody();
}

function getRefGroupMatches(groupKey) {
  return Object.values(STATE.matches || {})
    .filter(m => {
      if (groupKey === 'FINALS') return m.bracket === 'grand_final' || m.bracket === 'group_final';
      if (groupKey !== 'ALL' && m.group !== groupKey) return false;
      return true;
    })
    .sort((a, b) => {
      const ob = { upper: 1, lower: 2, group_final: 3, grand_final: 4 };
      return (ob[a.bracket] ?? 9) - (ob[b.bracket] ?? 9) || a.roundIndex - b.roundIndex || a.order - b.order;
    });
}

function renderRefShell() {
  const gk = getActiveRefGroup();
  const gDef = getRefGroupDef(gk);
  const sel = document.getElementById('refGroupSelect');
  if (sel) {
    sel.innerHTML = REF_GROUP_DEFS.map(g => {
      const gms = getRefGroupMatches(g.id);
      const readyCnt = gms.filter(m => m.status !== 'completed' && m.teamAId && m.teamBId).length;
      const doneCnt = gms.filter(m => m.status === 'completed').length;
      return `<option value="${escHtml(g.id)}" ${g.id === gk ? 'selected' : ''}>${escHtml(g.label)} (${readyCnt} sẵn sàng · ${doneCnt}/${gms.length})</option>`;
    }).join('');
  }
  const opEl = document.getElementById('refOperatorBadge');
  if (opEl) opEl.textContent = `TT: ${REF_SESSION?.name || 'Trọng tài'} · ${gDef.label}`;

  const annWrap = document.getElementById('refAnnouncementBanner');
  const ann = STATE?.announcement;
  if (annWrap) {
    annWrap.innerHTML = (ann && ann.active && ann.text)
      ? `<div class="broadcast-banner level-${escHtml(ann.level || 'info')}" style="font-size:12.5px;padding:8px 12px;"><strong>BTC:</strong> ${escHtml(ann.text)}</div>`
      : '';
  }

  updateRefClocks();
  renderRefBody();
}

/* ==================== 3. MAIN VIEW ROUTER ==================== */
function renderRefBody() {
  const root = document.getElementById('refViewRoot');
  if (!root) return;
  const gk = getActiveRefGroup();
  const m = getActiveRefMatch();

  if (!m) {
    renderRefGroupQueue(root, gk);
    return;
  }

  if (REF_PAUSE_TIMERS.matchId !== m.id) {
    REF_PAUSE_TIMERS = { matchId: m.id, A: { sec: 600, running: false }, B: { sec: 600, running: false } };
  }
  REF_GAME_IDX = Math.min(REF_GAME_IDX, m.bo - 1);

  if (REF_TAB === 'checkin') renderRefCheckinTab(root, gk, m);
  else if (REF_TAB === 'gbp') renderRefGbpTab(root, gk, m);
  else if (REF_TAB === 'incident') renderRefIncidentTab(root, gk, m);
  else renderRefMatchTab(root, gk, m);
}

/* ==================== 4. GROUP QUEUE (NHẬN BẢNG): PICK MATCH ==================== */
function filterRefQueueMatches(groupKey) {
  const allInGroup = getRefGroupMatches(groupKey);
  const q = normalizeVN(refQueueSearch);
  const filtered = allInGroup.filter(rm => {
    if (refQueueStatusFilter === 'READY' && !(rm.status !== 'completed' && rm.teamAId && rm.teamBId)) return false;
    if (refQueueStatusFilter === 'LIVE' && rm.status !== 'live') return false;
    if (refQueueStatusFilter === 'COMPLETED' && rm.status !== 'completed') return false;
    if (!q) return true;
    const hay = normalizeVN(`${rm.id} ${rm.roundName} ${getTeamDisplay(rm.teamAId)} ${getTeamDisplay(rm.teamBId)}`);
    return hay.includes(q);
  });
  return { allInGroup, filtered };
}

function renderRefGroupQueue(root, groupKey) {
  const gDef = getRefGroupDef(groupKey);
  const { allInGroup, filtered } = filterRefQueueMatches(groupKey);
  const readyCnt = allInGroup.filter(m => m.status !== 'completed' && m.teamAId && m.teamBId).length;
  const liveCnt = allInGroup.filter(m => m.status === 'live').length;
  const doneCnt = allInGroup.filter(m => m.status === 'completed').length;

  root.innerHTML = `
    <div class="ref-card" style="text-align:center;">
      <div style="font-size:11px;font-weight:800;color:var(--accent);text-transform:uppercase;">NHẬN BẢNG PHỤ TRÁCH</div>
      <div style="font-size:18px;font-weight:900;margin:4px 0;">${escHtml(gDef.label.toUpperCase())}</div>
      <p style="font-size:12.5px;color:var(--text-muted);">
        Sẵn sàng: <strong style="color:var(--emerald);">${readyCnt}</strong> · Đang LIVE: <strong style="color:var(--gold);">${liveCnt}</strong> · Đã xong: <strong>${doneCnt}/${allInGroup.length}</strong> trận
      </p>
    </div>

    <div class="ref-card">
      <div class="ref-card-title" id="refQueueCountTitle">DANH SÁCH TRẬN (${filtered.length}/${allInGroup.length})</div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:8px;">
        ${[
          { id: 'READY', lbl: `Sẵn sàng (${readyCnt})` },
          { id: 'LIVE', lbl: `Đang LIVE (${liveCnt})` },
          { id: 'COMPLETED', lbl: `Đã xong (${doneCnt})` },
          { id: 'ALL', lbl: `Tất cả (${allInGroup.length})` }
        ].map(f => `<button type="button" class="btn btn-xs ${refQueueStatusFilter === f.id ? 'btn-gold' : ''}" onclick="refQueueStatusFilter='${f.id}';renderRefBody();">${f.lbl}</button>`).join('')}
      </div>
      <input type="text" id="refQueueSearchInput" class="input-inline ref-inp" style="margin-top:8px;"
        placeholder="Tìm nhanh mã trận hoặc tên đội..."
        value="${escHtml(refQueueSearch)}"
        oninput="onRefQueueSearchInput(this.value);">
      <div id="refQueueListHost">${buildRefQueueListHtml(filtered)}</div>
    </div>
  `;
}

function buildRefQueueListHtml(matchesList) {
  return matchesList.length ? `
    <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;">
      ${matchesList.slice(0, 30).map(rm => {
        const sA = typeof findTeamSeatingLocation === 'function' ? findTeamSeatingLocation(rm.teamAId) : null;
        const sB = typeof findTeamSeatingLocation === 'function' ? findTeamSeatingLocation(rm.teamBId) : null;
        const canRun = !!(rm.teamAId && rm.teamBId);
        const stTag = rm.status === 'live'
          ? '<span class="badge badge-gold" style="font-size:10px;">LIVE</span>'
          : (rm.status === 'completed'
            ? '<span class="badge badge-pass" style="font-size:10px;">XONG</span>'
            : (canRun ? '<span class="badge badge-playing" style="font-size:10px;">SẴN SÀNG</span>' : '<span class="badge badge-neutral" style="font-size:10px;">CHỜ ĐỘI</span>'));
        return `
          <div class="ref-queue-item">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                <span style="font-family:var(--font-mono);font-size:11px;color:var(--gold);font-weight:800;">${escHtml(rm.id)} · ${escHtml(rm.roundName)} (BO${rm.bo})</span>
                ${stTag}
              </div>
              <div style="font-size:13px;font-weight:700;margin-top:2px;">
                ${escHtml(getTeamDisplay(rm.teamAId, rm.sourceA || 'Chờ xác định'))}
                <span style="color:var(--text-muted);">${rm.status === 'completed' || rm.status === 'live' ? ` (${rm.scoreA} - ${rm.scoreB}) ` : ' vs '}</span>
                ${escHtml(getTeamDisplay(rm.teamBId, rm.sourceB || 'Chờ xác định'))}
              </div>
              ${(sA || sB) ? `<div style="font-size:11px;color:var(--text-muted);margin-top:2px;">Ghế: ${sA ? escHtml(sA.hallLabel + ' ' + sA.key) : '—'} vs ${sB ? escHtml(sB.hallLabel + ' ' + sB.key) : '—'}</div>` : ''}
            </div>
            <button type="button" class="btn btn-sm ${rm.status === 'completed' ? '' : 'btn-emerald'}" onclick="refOpenMatch('${rm.id}')">${rm.status === 'completed' ? 'Xem lại' : 'Điều hành'}</button>
          </div>
        `;
      }).join('')}
    </div>
  ` : `<div style="padding:18px;text-align:center;color:var(--text-muted);font-size:12.5px;">Không có trận nào khớp bộ lọc trong bảng này.</div>`;
}

function onRefQueueSearchInput(val) {
  refQueueSearch = val || '';
  const gk = getActiveRefGroup();
  const { allInGroup, filtered } = filterRefQueueMatches(gk);
  const title = document.getElementById('refQueueCountTitle');
  if (title) title.textContent = `DANH SÁCH TRẬN (${filtered.length}/${allInGroup.length})`;
  const host = document.getElementById('refQueueListHost');
  if (host) host.innerHTML = buildRefQueueListHtml(filtered);
}

function refOpenMatch(matchId) {
  const m = STATE.matches?.[matchId];
  if (!m) return;
  if (REF_SESSION) {
    REF_SESSION.activeMatchId = matchId;
    saveRefSession(REF_SESSION);
  }
  if (REF_SESSION?.name && REF_SESSION.name !== 'Trọng tài' && !m.refereeName) {
    m.refereeName = REF_SESSION.name;
    saveState();
  }
  REF_GAME_IDX = 0;
  renderRefShell();
}

function refBackToGroupQueue() {
  if (REF_SESSION) {
    REF_SESSION.activeMatchId = '';
    saveRefSession(REF_SESSION);
  }
  renderRefShell();
}

/* ==================== 5. TAB 1: MATCH SCORE, CAMERA PROOF & PAUSE CLOCK ==================== */
function renderRefMatchTab(root, st, m) {
  const g = m.games[REF_GAME_IDX];
  const stBadge = m.status === 'live'
    ? '<span class="badge badge-gold">ĐANG LIVE</span>'
    : (m.status === 'completed' ? '<span class="badge badge-pass">ĐÃ KẾT THÚC</span>' : '<span class="badge badge-neutral">CHƯA ĐẤU</span>');

  const ckA = getTeamCheckinCounts(m.teamAId);
  const ckB = getTeamCheckinCounts(m.teamBId);
  const seatA = typeof findTeamSeatingLocation === 'function' ? findTeamSeatingLocation(m.teamAId) : null;
  const seatB = typeof findTeamSeatingLocation === 'function' ? findTeamSeatingLocation(m.teamBId) : null;
  const maxP = STATE.settings.maxPausesPerTeam || 2;

  const mvpCandidates = [];
  [m.teamAId, m.teamBId].forEach(tid => {
    const t = STATE.teams?.[tid];
    if (!t) return;
    (t.members || []).filter(mem => mem.name).forEach(mem => mvpCandidates.push(`${mem.name} (${t.tag || t.name})`));
  });

  const gamePills = m.games.map((gm, i) => {
    const tag = gm.winnerTeamId ? (gm.winnerTeamId === m.teamAId ? ' · A' : ' · B') : '';
    return `<button type="button" class="ref-game-pill ${i === REF_GAME_IDX ? 'active' : ''}" onclick="REF_GAME_IDX=${i};renderRefBody();">Ván ${i + 1}${tag}</button>`;
  }).join('');

  root.innerHTML = `
    <!-- Match Scoreboard Card -->
    <div class="ref-card ref-match-hero">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:10px;">
        <div>
          <strong style="font-family:var(--font-mono);color:var(--gold);font-size:13px;">${escHtml(m.id)} · BO${m.bo}</strong>
          <div style="font-size:11.5px;color:var(--text-muted);">${escHtml(m.roundName)}</div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          ${stBadge}
          <button type="button" class="btn btn-xs" onclick="refBackToGroupQueue()">Đổi trận</button>
        </div>
      </div>

      <div class="ref-scoreboard">
        <div class="ref-team-col side-a">
          <div class="ref-side-lbl">ĐỘI A</div>
          <div class="ref-team-nm">${escHtml(getTeamDisplay(m.teamAId))}</div>
          <div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap;margin-top:4px;">
            <span class="badge ${ckA.ready ? 'badge-pass' : 'badge-pending'}" style="font-size:10px;">CK ${ckA.checkedIn}/5</span>
            ${seatA ? `<span class="badge badge-playing" style="font-size:10px;">${escHtml(seatA.hallLabel + ' ' + seatA.key)}</span>` : ''}
          </div>
        </div>
        <div class="ref-score-mid">
          <div class="ref-score-num">${m.scoreA} - ${m.scoreB}</div>
        </div>
        <div class="ref-team-col side-b">
          <div class="ref-side-lbl">ĐỘI B</div>
          <div class="ref-team-nm">${escHtml(getTeamDisplay(m.teamBId))}</div>
          <div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap;margin-top:4px;">
            <span class="badge ${ckB.ready ? 'badge-pass' : 'badge-pending'}" style="font-size:10px;">CK ${ckB.checkedIn}/5</span>
            ${seatB ? `<span class="badge badge-playing" style="font-size:10px;">${escHtml(seatB.hallLabel + ' ' + seatB.key)}</span>` : ''}
          </div>
        </div>
      </div>

      <!-- Quick Status & Room Info -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:12px;">
        <div>
          <label class="ref-field-lbl">Mã phòng (Room ID)</label>
          <input type="text" class="input-inline ref-inp" value="${escHtml(m.roomId || '')}" onchange="refUpdateMatchProp('roomId',this.value)">
        </div>
        <div>
          <label class="ref-field-lbl">Mật khẩu phòng</label>
          <input type="text" class="input-inline ref-inp" value="${escHtml(m.roomPass || '')}" onchange="refUpdateMatchProp('roomPass',this.value)">
        </div>
      </div>

      <div class="ref-action-row" style="margin-top:10px;">
        ${m.status !== 'live' && m.status !== 'completed' ? `<button type="button" class="btn btn-emerald ref-big-btn" onclick="refSetMatchStatus('live')">Bắt đầu (LIVE)</button>` : ''}
        <button type="button" class="btn btn-cyan ref-big-btn" onclick="copyMatchRoomAnnouncement('${m.id}')">Copy mời phòng</button>
        ${m.status === 'completed' ? `<button type="button" class="btn btn-gold ref-big-btn" onclick="refBackToGroupQueue()">Xong — Về danh sách bảng</button>` : ''}
      </div>
    </div>

    <!-- Per-Game Result & Camera Proof Upload -->
    <div class="ref-card">
      <div class="ref-game-tabs">${gamePills}</div>

      <div class="ref-field-lbl" style="margin-top:10px;">CHỌN ĐỘI THẮNG VÁN ${REF_GAME_IDX + 1}</div>
      <div class="ref-win-grid">
        <button type="button" class="btn ref-win-btn ${g.winnerTeamId && g.winnerTeamId === m.teamAId ? 'btn-emerald' : ''}" onclick="refSetGameWinner('A')" ${m.teamAId ? '' : 'disabled'}>
          THẮNG: ${escHtml(getTeamDisplay(m.teamAId, 'Đội A'))}
        </button>
        <button type="button" class="btn ref-win-btn ${g.winnerTeamId && g.winnerTeamId === m.teamBId ? 'btn-emerald' : ''}" onclick="refSetGameWinner('B')" ${m.teamBId ? '' : 'disabled'}>
          THẮNG: ${escHtml(getTeamDisplay(m.teamBId, 'Đội B'))}
        </button>
      </div>
      ${g.winnerTeamId ? `<button type="button" class="btn btn-xs btn-red" style="width:100%;margin-top:6px;padding:7px;" onclick="refSetGameWinner('')">Xóa kết quả Ván ${REF_GAME_IDX + 1}</button>` : ''}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">
        <div>
          <label class="ref-field-lbl">Mạng hạ gục (A - B)</label>
          <div style="display:flex;align-items:center;gap:4px;">
            <input type="number" min="0" class="input-inline ref-inp" style="text-align:center;" value="${escHtml(g.killsA ?? '')}" placeholder="0" onchange="refUpdateGameProp('killsA',this.value)">
            <span>-</span>
            <input type="number" min="0" class="input-inline ref-inp" style="text-align:center;" value="${escHtml(g.killsB ?? '')}" placeholder="0" onchange="refUpdateGameProp('killsB',this.value)">
          </div>
        </div>
        <div>
          <label class="ref-field-lbl">Thời lượng</label>
          <input type="text" class="input-inline ref-inp" value="${escHtml(g.duration || '')}" placeholder="VD: 14:20" onchange="refUpdateGameProp('duration',this.value)">
        </div>
      </div>

      <div style="margin-top:8px;">
        <label class="ref-field-lbl">MVP Ván ${REF_GAME_IDX + 1}</label>
        <input type="text" list="refMvpList" class="input-inline ref-inp" value="${escHtml(g.mvpPlayer || '')}" placeholder="Chọn hoặc nhập tên MVP..." onchange="refUpdateGameProp('mvpPlayer',this.value)">
        <datalist id="refMvpList">${mvpCandidates.map(c => `<option value="${escHtml(c)}">`).join('')}</datalist>
      </div>

      <!-- Direct Phone Camera Proof Capture -->
      <div class="ref-camera-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <strong style="font-size:12px;color:var(--accent);">ẢNH TỔNG KẾT VÁN ${REF_GAME_IDX + 1}</strong>
          <span class="badge ${g.proofUrl ? 'badge-pass' : 'badge-pending'}">${g.proofUrl ? (g.storage === 'drive' ? 'Đã lưu Drive' : 'Đã lưu') : 'Chưa chụp'}</span>
        </div>
        <input type="file" id="refCameraProofInput" accept="image/*" capture="environment" style="display:none"
          onchange="if(this.files[0]) refUploadCameraProof(this.files[0]); this.value='';">
        <input type="file" id="refGalleryProofInput" accept="image/*" style="display:none"
          onchange="if(this.files[0]) refUploadCameraProof(this.files[0]); this.value='';">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="btn btn-gold ref-big-btn" onclick="document.getElementById('refCameraProofInput').click()">Chụp từ Camera</button>
          <button type="button" class="btn btn-cyan ref-big-btn" onclick="document.getElementById('refGalleryProofInput').click()">Chọn từ Thư viện</button>
        </div>
        ${g.proofUrl ? `
          <div style="margin-top:10px;text-align:center;">
            <img src="${g.proofUrl}" alt="Ảnh tổng kết" style="max-width:100%;max-height:200px;border-radius:6px;border:1px solid var(--border);" onclick="openLightboxImage('${escHtml(g.proofUrl)}','${escHtml(m.id)} — Ván ${REF_GAME_IDX + 1}')">
            <div style="margin-top:6px;">
              <button type="button" class="btn btn-xs btn-red" onclick="refDeleteGameProof()">Xóa ảnh này</button>
            </div>
          </div>
        ` : ''}
      </div>
    </div>

    <!-- 10-Minute Technical Pause Clocks per Team -->
    <div class="ref-card">
      <div class="ref-card-title">ĐỒNG HỒ PAUSE KỸ THUẬT (TỐI ĐA 10 PHÚT / ĐỘI)</div>
      <div class="ref-pause-grid">
        ${['A', 'B'].map(side => {
          const cnt = side === 'A' ? (m.pauseCountA || 0) : (m.pauseCountB || 0);
          const pt = REF_PAUSE_TIMERS[side];
          return `
            <div class="ref-pause-box ${pt.running ? 'is-running' : ''}">
              <div style="font-size:11px;font-weight:800;color:${side === 'A' ? '#60a5fa' : '#f87171'};">ĐỘI ${side} · Lượt: ${cnt}/${maxP}</div>
              <div id="refPauseClock-${side}" class="ref-pause-time ${pt.sec <= 60 ? 'urgent' : ''}">${formatTimer(pt.sec)}</div>
              <div style="display:flex;gap:5px;justify-content:center;margin-top:6px;">
                <button type="button" class="btn btn-xs ${pt.running ? 'btn-red' : 'btn-emerald'}" onclick="refTogglePauseClock('${side}')">${pt.running ? 'Dừng' : 'Bắt đầu'}</button>
                <button type="button" class="btn btn-xs" onclick="refResetPauseClock('${side}')">Reset</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Walkover (W.O.) Controls -->
    <div class="ref-card">
      <div class="ref-card-title">XỬ THẮNG W.O. (BỎ CUỘC / ĐẾN MUỘN QUÁ GIỜ)</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
        <button type="button" class="btn btn-xs btn-red" style="padding:9px;" onclick="refTriggerWalkover('A')" ${m.teamAId ? '' : 'disabled'}>Xử W.O. Đội A thắng</button>
        <button type="button" class="btn btn-xs btn-red" style="padding:9px;" onclick="refTriggerWalkover('B')" ${m.teamBId ? '' : 'disabled'}>Xử W.O. Đội B thắng</button>
      </div>
    </div>
  `;
}

function refUpdateMatchProp(field, val) {
  const m = getActiveRefMatch();
  if (!m) return;
  m[field] = val;
  saveState();
}

function refSetMatchStatus(status) {
  const m = getActiveRefMatch();
  if (!m) return;
  m.status = status;
  addAudit('MATCH', `[${REF_SESSION?.name || 'TT'}] Trận ${m.id} -> ${status.toUpperCase()}`);
  saveState();
  renderRefShell();
  showToast(`Trận ${m.id} đã chuyển trạng thái LIVE.`, 'success');
}

function refSetGameWinner(side) {
  const m = getActiveRefMatch();
  if (!m) return;
  ensureMatchGamesLength(m);
  m.games[REF_GAME_IDX].winnerTeamId = side === 'A' ? m.teamAId : (side === 'B' ? m.teamBId : null);
  recalculateMatchAndPropagate(m.id);
  addAudit('SCORE', `[${REF_SESSION?.name || 'TT'}] ${m.id} Ván ${REF_GAME_IDX + 1} -> ${side ? 'Đội ' + side + ' thắng' : 'Xóa KQ'} (${m.scoreA}-${m.scoreB})`);
  saveState();
  renderRefShell();
  showToast(`Đã cập nhật tỷ số ${m.id}: ${m.scoreA} - ${m.scoreB}`, 'success');
}

function refUpdateGameProp(field, val) {
  const m = getActiveRefMatch();
  if (!m) return;
  m.games[REF_GAME_IDX][field] = val;
  saveState();
}

function refTriggerWalkover(side) {
  const m = getActiveRefMatch();
  if (!m) return;
  const winId = side === 'A' ? m.teamAId : m.teamBId;
  if (!winId || !confirm(`Xác nhận xử thắng W.O. trận ${m.id} cho ${getTeamDisplay(winId)}?`)) return;
  applyMatchWalkover(m.id, side);
  addAudit('SCORE', `[${REF_SESSION?.name || 'TT'}] Xử thắng W.O. trận ${m.id} cho ${getTeamDisplay(winId)}`);
  saveState();
  renderRefShell();
  showToast(`Đã xử thắng W.O. cho ${getTeamDisplay(winId)}.`, 'warn');
}

async function refUploadCameraProof(file) {
  const m = getActiveRefMatch();
  if (!m || !file) return;
  try {
    showToast('Đang nén & lưu ảnh tổng kết...', 'info');
    const compressed = await compressImageFile(file, 1280, 0.8);
    const g = m.games[REF_GAME_IDX];
    const oldFileId = g.proofFileId;
    let finalUrl = compressed, driveUrl = null, fileId = null, storage = 'local';

    if (getDriveScriptUrl()) {
      const prefix = `${m.id}_Van${REF_GAME_IDX + 1}`;
      const up = await uploadImageToDrive({ category: 'proofs', fileName: `${prefix}.jpg`, replacePrefix: prefix, dataUrl: compressed });
      if (up && up.imageUrl) {
        finalUrl = up.imageUrl; driveUrl = up.driveUrl; fileId = up.fileId; storage = 'drive';
        if (oldFileId && oldFileId !== fileId) deleteDriveFile(oldFileId);
      }
    }

    g.proofUrl = finalUrl;
    g.proofDriveUrl = driveUrl;
    g.proofFileId = fileId;
    g.storage = storage;
    addAudit('PROOF', `[${REF_SESSION?.name || 'TT'}] Chụp ảnh tổng kết ${m.id} Ván ${REF_GAME_IDX + 1}${storage === 'drive' ? ' [Drive]' : ''}`);
    saveState();
    renderRefBody();
    showToast(`Đã lưu ảnh tổng kết Ván ${REF_GAME_IDX + 1}${storage === 'drive' ? ' lên Google Drive' : ''}!`, 'success');
  } catch (err) {
    showToast('Lỗi lưu ảnh: ' + err.message, 'error');
  }
}

function refDeleteGameProof() {
  const m = getActiveRefMatch();
  if (!m || !confirm('Xóa ảnh tổng kết ván này?')) return;
  const g = m.games[REF_GAME_IDX];
  if (g.proofFileId) deleteDriveFile(g.proofFileId);
  g.proofUrl = null; g.proofDriveUrl = null; g.proofFileId = null;
  saveState();
  renderRefBody();
}

/* ==================== 6. TAB 2: 1-TAP CHECK-IN (CLEAN 5 FIELDS, NO ROLE/UID/IGN) ==================== */
function renderRefCheckinTab(root, st, m) {
  const renderTeamBox = (teamId, sideLbl, accent) => {
    const t = teamId ? STATE.teams?.[teamId] : null;
    if (!t) return `<div class="ref-card"><strong>${sideLbl}:</strong> Chưa xác định đội.</div>`;
    const ck = getTeamCheckinCounts(t.id);
    const seat = typeof findTeamSeatingLocation === 'function' ? findTeamSeatingLocation(t.id) : null;
    const rows = (t.members || []).map((mem, idx) => {
      const sp = (mem.lop || mem.khoa) ? { lop: mem.lop || '', khoa: mem.khoa || '' } : splitClassAndFaculty(mem.className, t.faculty);
      return `
        <div class="ref-ck-member">
          <div style="min-width:0;flex:1;">
            <div style="font-weight:800;font-size:13.5px;">${idx + 1}. ${escHtml(mem.name || '—')}</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">
              <span style="font-family:var(--font-mono);color:var(--accent);">${escHtml(mem.studentId || 'Chưa có MSV')}</span>
              ${sp.lop ? ` · ${escHtml(sp.lop)}` : ''}
              ${sp.khoa ? ` · ${escHtml(sp.khoa)}` : ''}
            </div>
          </div>
          <select class="select-inline tr-ck-sel st-${mem.status || 'pending'}" style="min-height:36px;" onchange="refUpdateMemberCheckin('${t.id}',${idx},this.value)">
            <option value="pending" ${mem.status === 'pending' ? 'selected' : ''}>Chưa</option>
            <option value="checked_in" ${mem.status === 'checked_in' ? 'selected' : ''}>Đã đến</option>
            <option value="late" ${mem.status === 'late' ? 'selected' : ''}>Muộn</option>
            <option value="absent" ${mem.status === 'absent' ? 'selected' : ''}>Vắng</option>
          </select>
        </div>
      `;
    }).join('');

    return `
      <div class="ref-card" style="border-top:3px solid ${accent};">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:11px;font-weight:800;color:${accent};">${sideLbl} (${(t.members || []).length} thành viên)${seat ? ` · ${escHtml(seat.hallLabel)} ${escHtml(seat.key)}` : ''}</div>
            <strong style="font-size:15px;">${escHtml(getTeamDisplay(t.id))}</strong>
            ${(t.captainPhone || t.faculty) ? `<div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">${t.captainPhone ? `Zalo ĐT: <a href="tel:${escHtml(t.captainPhone)}" style="color:var(--accent);font-family:var(--font-mono);font-weight:700;">${escHtml(t.captainPhone)}</a>` : ''}${t.faculty ? `${t.captainPhone ? ' · ' : ''}${escHtml(t.faculty)}` : ''}</div>` : ''}
          </div>
          <button type="button" class="btn btn-xs btn-emerald" style="padding:7px 10px;" onclick="refCheckinFullTeam('${t.id}')">Đủ 5/5 (${ck.checkedIn}/5)</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">${rows}</div>
      </div>
    `;
  };

  root.innerHTML =
    renderTeamBox(m.teamAId, 'ĐỘI A', 'var(--blue-side)') +
    renderTeamBox(m.teamBId, 'ĐỘI B', 'var(--red-side)');
}

function refUpdateMemberCheckin(tid, idx, status) {
  const t = STATE.teams?.[tid];
  if (!t || !t.members?.[idx]) return;
  t.members[idx].status = status;
  addAudit('CHECKIN', `[${REF_SESSION?.name || 'TT'}] ${getTeamDisplay(tid)} — ${t.members[idx].name || '#' + (idx + 1)}: ${getMemberCheckinMeta(status).label}`);
  saveState();
  renderRefBody();
}

function refCheckinFullTeam(tid) {
  const t = STATE.teams?.[tid];
  if (!t) return;
  t.members.slice(0, 5).forEach(mem => { mem.status = 'checked_in'; });
  addAudit('CHECKIN', `[${REF_SESSION?.name || 'TT'}] Check-in đủ 5/5 cho ${getTeamDisplay(tid)}`);
  saveState();
  renderRefBody();
  showToast(`Đã check-in đủ 5/5 cho ${t.name}.`, 'success');
}

/* ==================== 7. TAB 3: GLOBAL BAN/PICK VALIDATOR ==================== */
function renderRefGbpTab(root, st, m) {
  const g = m.games[REF_GAME_IDX];
  const gbp = getGlobalBanPickState(m, REF_GAME_IDX);
  const gamePills = m.games.map((gm, i) => `<button type="button" class="ref-game-pill ${i === REF_GAME_IDX ? 'active' : ''}" onclick="REF_GAME_IDX=${i};renderRefBody();">Ván ${i + 1}</button>`).join('');

  const buildSideBox = (side, teamId, accent, usedMap, bans, picks, conflicts) => {
    const conflictSet = new Set((conflicts || []).map(x => x.hero));
    const usedHtml = Object.entries(usedMap).length
      ? Object.entries(usedMap).map(([h, gn]) => `<span class="hero-chip chip-used">${escHtml(h)} (V${gn})</span>`).join('')
      : `<span style="font-size:11.5px;color:var(--text-dim);">Chưa dùng tướng ở ván trước</span>`;

    const buildRow = (kind, list, maxLen) => `
      <div style="margin-top:10px;">
        <div class="ref-field-lbl">${kind === 'bans' ? `Cấm (${list.length}/${maxLen})` : `Chọn (${list.length}/${maxLen})`}</div>
        <div class="hero-chip-list">
          ${list.length ? list.map((h, i) => {
            const isDup = kind === 'picks' && conflictSet.has(h);
            return `<span class="hero-chip ${kind === 'bans' ? 'chip-ban' : (isDup ? 'chip-dup' : 'chip-pick')}">${escHtml(h)}${isDup ? ' [TRÙNG!]' : ''}<button type="button" onclick="refRemoveHero('${side}','${kind}',${i})">x</button></span>`;
          }).join('') : '<span style="font-size:11.5px;color:var(--text-dim);">Chưa chọn</span>'}
        </div>
        ${list.length < maxLen ? `
          <div style="display:flex;gap:6px;margin-top:6px;">
            <input type="text" id="refHero-${side}-${kind}" list="refHeroesDl" class="input-inline ref-inp" placeholder="Gõ tên tướng..." onkeydown="if(event.key==='Enter'){event.preventDefault();refAddHero('${side}','${kind}');}">
            <button type="button" class="btn btn-sm btn-cyan" onclick="refAddHero('${side}','${kind}')">Thêm</button>
          </div>
        ` : ''}
      </div>
    `;

    return `
      <div class="ref-card" style="border-top:3px solid ${accent};">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>Đội ${side}: ${escHtml(getTeamDisplay(teamId))}</strong>
          <span class="badge ${g.blueTeamId === teamId ? 'badge-blue' : 'badge-red'}">${g.blueTeamId === teamId ? 'BÊN XANH' : 'BÊN ĐỎ'}</span>
        </div>
        <div class="ref-field-lbl" style="margin-top:8px;color:var(--amber);">Đã dùng ở ván trước:</div>
        <div class="hero-chip-list">${usedHtml}</div>
        ${buildRow('bans', bans || [], 4)}
        ${buildRow('picks', picks || [], 5)}
      </div>
    `;
  };

  root.innerHTML = `
    <datalist id="refHeroesDl">${AOV_HEROES.map(h => `<option value="${escHtml(h)}">`).join('')}</datalist>
    <div class="ref-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <strong style="font-size:12.5px;">GLOBAL BAN/PICK — ${escHtml(m.id)}</strong>
        <button type="button" class="btn btn-xs" onclick="refSwapGameSides()">Đổi bên Xanh/Đỏ</button>
      </div>
      <div class="ref-game-tabs">${gamePills}</div>
      ${gbp.hasConflict ? `
        <div class="alert-banner alert-danger" style="margin-top:10px;margin-bottom:0;">
          <strong>CẢNH BÁO TRÙNG TƯỚNG GLOBAL BAN/PICK!</strong>
          ${gbp.conflictsA.map(c => `Đội A trùng ${escHtml(c.hero)} (V${c.prevGame})`).join(' | ')}
          ${gbp.conflictsB.map(c => ` Đội B trùng ${escHtml(c.hero)} (V${c.prevGame})`).join(' | ')}
        </div>
      ` : (gbp.freeDecider ? `<div class="alert-banner alert-gold" style="margin-top:10px;margin-bottom:0;">Ván quyết định: Mở khóa Chọn Tự Do.</div>` : '')}
    </div>
    ${buildSideBox('A', m.teamAId, 'var(--blue-side)', gbp.usedByA, g.bansA, g.picksA, gbp.conflictsA)}
    ${buildSideBox('B', m.teamBId, 'var(--red-side)', gbp.usedByB, g.bansB, g.picksB, gbp.conflictsB)}
  `;
}

function refAddHero(side, kind) {
  const m = getActiveRefMatch();
  if (!m) return;
  const inp = document.getElementById(`refHero-${side}-${kind}`);
  const val = (inp?.value || '').trim();
  if (!val) return;
  const key = `${kind}${side}`;
  const g = m.games[REF_GAME_IDX];
  if (!Array.isArray(g[key])) g[key] = [];
  if (g[key].includes(val)) { showToast(`${val} đã có trong danh sách.`, 'warn'); return; }
  g[key].push(val);
  saveState();
  renderRefBody();
}

function refRemoveHero(side, kind, idx) {
  const m = getActiveRefMatch();
  if (!m) return;
  m.games[REF_GAME_IDX][`${kind}${side}`].splice(idx, 1);
  saveState();
  renderRefBody();
}

function refSwapGameSides() {
  const m = getActiveRefMatch();
  if (!m) return;
  const g = m.games[REF_GAME_IDX];
  const tmp = g.blueTeamId; g.blueTeamId = g.redTeamId; g.redTeamId = tmp;
  saveState();
  renderRefBody();
}

/* ==================== 8. TAB 4: QUICK PENALTY & DISPUTE WITH CAMERA ==================== */
function renderRefIncidentTab(root, st, m) {
  const rules = getPenaltyRules();
  const teamOpts = [m.teamAId, m.teamBId].filter(Boolean).map(tid =>
    `<option value="${escHtml(tid)}">${escHtml(getTeamDisplay(tid))}</option>`
  ).join('');

  const modeTabs = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">
      <button type="button" class="btn ${REF_INCIDENT_MODE === 'penalty' ? 'btn-red' : ''}" style="padding:10px;" onclick="REF_INCIDENT_MODE='penalty';refEvidenceDataUrl=null;renderRefBody();">Lập Xử phạt nhanh</button>
      <button type="button" class="btn ${REF_INCIDENT_MODE === 'dispute' ? 'btn-gold' : ''}" style="padding:10px;" onclick="REF_INCIDENT_MODE='dispute';refEvidenceDataUrl=null;renderRefBody();">Báo Sự cố / Khiếu nại</button>
    </div>
  `;

  if (REF_INCIDENT_MODE === 'penalty') {
    root.innerHTML = `
      <div class="ref-card">
        ${modeTabs}
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div>
            <label class="ref-field-lbl">Đội vi phạm (tại ${escHtml(st.name)})</label>
            <select id="refViolTeam" class="select-inline ref-inp" onchange="refRefreshViolPreview()">${teamOpts}</select>
          </div>
          <div>
            <label class="ref-field-lbl">Lỗi vi phạm</label>
            <select id="refViolRule" class="select-inline ref-inp" onchange="refRefreshViolPreview()">
              ${rules.map((r, i) => `<option value="${escHtml(r.code)}">${i + 1}. ${escHtml(r.title)}</option>`).join('')}
            </select>
          </div>
          <div id="refViolLateWrap" style="display:none;">
            <label class="ref-field-lbl">Tình huống đi muộn / thiếu người</label>
            <select id="refViolLateType" class="select-inline ref-inp" onchange="refRefreshViolPreview()">
              <option value="bo1_10_15">BO1: Muộn 10–15p (Trừ 50k)</option>
              <option value="bo1_over15">BO1: Muộn >15p / thiếu người (Thua trận)</option>
              <option value="bo3_10_15">BO3/BO5: Muộn 10–15p (20k/TV tối đa 50k + thua 1 ván)</option>
              <option value="bo3_over20">BO3/BO5: Muộn >20p (Thua trận; tái phạm DQ)</option>
              <option value="bo3_repeat_dq">BO3/BO5: Tái phạm muộn >20p (DQ + 100% cọc)</option>
            </select>
          </div>
          <div id="refViolDupWrap" style="display:none;">
            <label class="ref-field-lbl">Thời điểm phát hiện trùng tướng</label>
            <select id="refViolDupTiming" class="select-inline ref-inp" onchange="refRefreshViolPreview()">
              <option value="before_load">Trước khi vào trận (Lần 1: 50k)</option>
              <option value="in_map">Đã load vào bản đồ (Thua ván + 100k)</option>
            </select>
          </div>
          <div id="refViolMemWrap" style="display:none;">
            <label class="ref-field-lbl">Số thành viên vi phạm</label>
            <select id="refViolMemCnt" class="select-inline ref-inp" onchange="refRefreshViolPreview()">
              <option value="1">1 thành viên</option><option value="2">2 thành viên</option><option value="3">3 thành viên</option><option value="4">4 thành viên</option><option value="5">5 thành viên</option>
            </select>
          </div>
          <div id="refViolPreviewBox"></div>
          <div>
            <label class="ref-field-lbl">Ghi chú chi tiết</label>
            <input type="text" id="refViolNote" class="input-inline ref-inp" placeholder="VD: Trận ${escHtml(m.id)} Ván ${REF_GAME_IDX + 1}...">
          </div>
          <div>
            <input type="file" id="refEvidCam" accept="image/*" capture="environment" style="display:none" onchange="if(this.files[0]) refPickEvidencePhoto(this.files[0]); this.value='';">
            <button type="button" class="btn btn-cyan ref-big-btn" style="width:100%;" onclick="document.getElementById('refEvidCam').click()">Chụp ảnh bằng chứng (Tùy chọn)</button>
            <div id="refEvidPreview" style="margin-top:6px;"></div>
          </div>
          <button type="button" class="btn btn-red ref-big-btn" style="width:100%;padding:12px;" onclick="refSubmitPenalty()">Xác nhận lập Biên bản Xử phạt</button>
        </div>
      </div>
    `;
    refRefreshViolPreview();
  } else {
    root.innerHTML = `
      <div class="ref-card">
        ${modeTabs}
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div>
            <label class="ref-field-lbl">Loại sự cố / Khiếu nại (Trận ${escHtml(m.id)})</label>
            <select id="refDispCat" class="select-inline ref-inp">
              <option value="Lỗi mạng / Pause kỹ thuật">Lỗi mạng / Pause kỹ thuật</option>
              <option value="Vi phạm Global Ban/Pick">Vi phạm Global Ban/Pick</option>
              <option value="Nghi vấn Hack / Mod / Giả lập">Nghi vấn Hack / Mod / Giả lập</option>
              <option value="Sai tài khoản / Thi đấu hộ">Sai tài khoản / Thi đấu hộ</option>
              <option value="Hành vi phi thể thao / Chat All">Hành vi phi thể thao / Chat All</option>
              <option value="Khiếu nại tỷ số / Kết quả">Khiếu nại tỷ số / Kết quả</option>
              <option value="Khác">Khác</option>
            </select>
          </div>
          <div>
            <label class="ref-field-lbl">Đội báo cáo</label>
            <select id="refDispRep" class="select-inline ref-inp"><option value="">-- Trọng tài tự ghi nhận --</option>${teamOpts}</select>
          </div>
          <div>
            <label class="ref-field-lbl">Đội bị khiếu nại (nếu có)</label>
            <select id="refDispTgt" class="select-inline ref-inp"><option value="">-- Không xác định --</option>${teamOpts}</select>
          </div>
          <div>
            <label class="ref-field-lbl">Mô tả sự cố gửi Trọng tài chính *</label>
            <textarea id="refDispDesc" class="textarea-inline" rows="3" placeholder="Mô tả diễn biến tại ${escHtml(st.name)}..."></textarea>
          </div>
          <div>
            <input type="file" id="refDispCam" accept="image/*" capture="environment" style="display:none" onchange="if(this.files[0]) refPickEvidencePhoto(this.files[0]); this.value='';">
            <button type="button" class="btn btn-cyan ref-big-btn" style="width:100%;" onclick="document.getElementById('refDispCam').click()">Chụp ảnh minh chứng</button>
            <div id="refEvidPreview" style="margin-top:6px;"></div>
          </div>
          <button type="button" class="btn btn-gold ref-big-btn" style="width:100%;padding:12px;" onclick="refSubmitDispute()">Gửi Khiếu nại lên Trọng tài chính</button>
        </div>
      </div>
    `;
  }
}

async function refPickEvidencePhoto(file) {
  try {
    refEvidenceDataUrl = await compressImageFile(file, 1280, 0.8);
    const box = document.getElementById('refEvidPreview');
    if (box) box.innerHTML = `<img src="${refEvidenceDataUrl}" style="max-height:110px;border-radius:6px;border:1px solid var(--border);">`;
  } catch (e) { showToast('Lỗi đọc ảnh: ' + e.message, 'error'); }
}

function refRefreshViolPreview() {
  const tid = document.getElementById('refViolTeam')?.value;
  const code = document.getElementById('refViolRule')?.value;
  if (!tid || !code) return;
  const lw = document.getElementById('refViolLateWrap');
  const dw = document.getElementById('refViolDupWrap');
  const mw = document.getElementById('refViolMemWrap');
  if (lw) lw.style.display = code === 'LATE' ? 'block' : 'none';
  if (dw) dw.style.display = code === 'DUP_HERO' ? 'block' : 'none';
  const lateType = document.getElementById('refViolLateType')?.value || 'bo1_10_15';
  const prevTaunt = (STATE?.violations || []).filter(v => v.teamId === tid && v.ruleCode === 'TAUNT_EMOTE').length;
  if (mw) mw.style.display = ((code === 'LATE' && lateType === 'bo3_10_15') || (code === 'TAUNT_EMOTE' && prevTaunt === 0)) ? 'block' : 'none';

  const opts = {
    lateType,
    dupInMap: code === 'DUP_HERO' && document.getElementById('refViolDupTiming')?.value === 'in_map',
    memberCount: Number(document.getElementById('refViolMemCnt')?.value || 1)
  };
  const out = evaluateTeamViolation(tid, code, opts);
  const sum = getTeamViolationSummary(tid);
  const rem = out.finePercent === 100 ? 0 : Math.max(0, sum.depositRemaining - out.fineAmount);
  const box = document.getElementById('refViolPreviewBox');
  if (box) {
    box.innerHTML = `
      <div class="alert-banner ${out.disqualify ? 'alert-danger' : 'alert-warn'}" style="margin:0;">
        <div><strong>Lần ${out.offenseCount}:</strong> ${escHtml(out.actionSummary)}</div>
        <div style="font-size:11.5px;margin-top:3px;">Cọc còn: <strong>${formatVnd(sum.depositRemaining)}</strong> → Sau phạt: <strong>${formatVnd(rem)}</strong></div>
      </div>
    `;
  }
}

async function refSubmitPenalty() {
  const tid = document.getElementById('refViolTeam')?.value;
  const code = document.getElementById('refViolRule')?.value;
  if (!tid || !code) return;
  const opts = {
    lateType: document.getElementById('refViolLateType')?.value || 'bo1_10_15',
    dupInMap: code === 'DUP_HERO' && document.getElementById('refViolDupTiming')?.value === 'in_map',
    memberCount: Number(document.getElementById('refViolMemCnt')?.value || 1)
  };
  const out = evaluateTeamViolation(tid, code, opts);
  if (out.disqualify && !confirm(`XÁC NHẬN LOẠI ĐỘI ${getTeamDisplay(tid)} KHỎI GIẢI?`)) return;

  let evidenceUrl = refEvidenceDataUrl || null, evidenceFileId = null;
  if (refEvidenceDataUrl && getDriveScriptUrl()) {
    showToast('Đang tải ảnh bằng chứng lên Drive...', 'info');
    const up = await uploadImageToDrive({ category: 'evidence', fileName: `VIOL_${tid}_${Date.now()}.jpg`, dataUrl: refEvidenceDataUrl });
    if (up && up.imageUrl) { evidenceUrl = up.imageUrl; evidenceFileId = up.fileId; }
  }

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
    note: (document.getElementById('refViolNote')?.value || '').trim(),
    referee: REF_SESSION?.name || 'Trọng tài'
  });
  if (out.disqualify && STATE.teams[tid]) STATE.teams[tid].status = 'dq';
  addAudit('PENALTY', `[${REF_SESSION?.name || 'TT'}] Xử phạt ${getTeamDisplay(tid)}: ${out.actionSummary}`);
  refEvidenceDataUrl = null;
  saveState();
  renderRefBody();
  showToast(`Đã lập biên bản xử phạt ${getTeamDisplay(tid)}.`, out.disqualify ? 'error' : 'warn');
}

async function refSubmitDispute() {
  const m = getActiveRefMatch();
  const desc = (document.getElementById('refDispDesc')?.value || '').trim();
  if (!desc) { showToast('Vui lòng nhập mô tả sự cố.', 'warn'); return; }
  let evidenceUrl = refEvidenceDataUrl || null, evidenceFileId = null;
  if (refEvidenceDataUrl && getDriveScriptUrl()) {
    showToast('Đang tải ảnh minh chứng lên Drive...', 'info');
    const up = await uploadImageToDrive({ category: 'evidence', fileName: `DISP_${m?.id || 'TBL'}_${Date.now()}.jpg`, dataUrl: refEvidenceDataUrl });
    if (up && up.imageUrl) { evidenceUrl = up.imageUrl; evidenceFileId = up.fileId; }
  }
  STATE.disputes.unshift({
    id: 'D' + Date.now(),
    ts: nowTimeStr(),
    matchId: m?.id || '',
    category: document.getElementById('refDispCat')?.value || 'Khác',
    reporterTeamId: document.getElementById('refDispRep')?.value || '',
    targetTeamId: document.getElementById('refDispTgt')?.value || '',
    description: `[${REF_SESSION?.name || 'TT'}] ${desc}`,
    ruling: '',
    status: 'open',
    evidenceUrl,
    evidenceFileId
  });
  addAudit('DISPUTE', `[${REF_SESSION?.name || 'TT'}] Gửi khiếu nại trận ${m?.id || ''}`);
  refEvidenceDataUrl = null;
  saveState();
  renderRefBody();
  showToast('Đã gửi báo cáo sự cố lên Trọng tài chính!', 'success');
}

/* ==================== 9. REALTIME SYNC BOOTSTRAP ==================== */
function reloadRefPortal(fromRemote = false) {
  const raw = localStorage.getItem(STORAGE_KEY) || '';
  if (fromRemote && raw === refLastRaw) return;
  refLastRaw = raw;
  loadState();
  // Avoid interrupting mobile referee mid-typing inside an input/textarea/select
  const tag = document.activeElement?.tagName;
  if (fromRemote && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')) {
    updateRefClocks();
    return;
  }
  if (REF_SESSION) renderRefShell();
}

window.addEventListener('DOMContentLoaded', () => {
  loadState();
  refLastRaw = localStorage.getItem(STORAGE_KEY) || '';
  REF_SESSION = loadRefSession();
  if (REF_SESSION) bootstrapRefApp();
  else showRefLoginGate();

  if (syncChannel) syncChannel.onmessage = () => reloadRefPortal(true);
  window.addEventListener('storage', e => { if (e.key === STORAGE_KEY) reloadRefPortal(true); });
  setInterval(() => {
    updateRefClocks();
    const cur = localStorage.getItem(STORAGE_KEY) || '';
    if (cur !== refLastRaw) reloadRefPortal(true);
  }, 1000);

  const hasSync = typeof hasCloudSyncConfigured === 'function' ? hasCloudSyncConfigured() : !!getFirebaseEndpoint();
  if (typeof pullCloudState === 'function' && hasSync) {
    pullCloudState(() => reloadRefPortal(true));
    setInterval(() => pullCloudState(() => reloadRefPortal(true)), getFirebaseEndpoint() ? 3000 : 7000);
  }
});
