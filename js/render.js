/* ============================================================================
   DAINAM GAMES 2026 — LIÊN QUÂN MOBILE — REFEREE UI & GLOBAL BAN/PICK ENGINE
   Bracket Viewer | Match Control Modal | Global Ban/Pick Validator | Proofs
   ============================================================================ */

let bracketSearchQuery = '';
let bracketStatusFilter = 'all'; // 'all' | 'ready' | 'live' | 'completed'
let bracketDisplayMode = 'tree'; // 'tree' | 'list'
let bracketZoom = 1; // 0.42 .. 1.35
let bracketZoomUserSet = false;
let proofFilterMode = 'uploaded'; // 'uploaded' | 'missing'
let activeMatchModalId = null;
let activeMatchGameIdx = 0;

function navigateView(view) {
  STATE.activeView = view;
  closeMobileSidebar();
  saveState();
  renderAll();
}

function selectBracketTab(tab) {
  STATE.activeView = 'bracket';
  STATE.activeBracketTab = tab;
  saveState();
  renderAll();
}

function selectBracketGroup(g) {
  STATE.activeGroup = g;
  if (STATE.activeBracketTab === 'grand_final' || STATE.activeBracketTab === 'live') {
    STATE.activeBracketTab = 'all';
  }
  saveState();
  renderAll();
}

function countAllMatchProofs() {
  let c = 0;
  Object.values(STATE.matches || {}).forEach(m => {
    (m.games || []).forEach(g => { if (g.proofUrl) c++; });
  });
  return c;
}

function countMissingGameProofs() {
  let c = 0;
  Object.values(STATE.matches || {}).forEach(m => {
    (m.games || []).forEach(g => { if (g.winnerTeamId && !g.proofUrl) c++; });
  });
  return c;
}

function renderAll() {
  renderSidebar();
  renderTopbarTitle();
  if (typeof updatePinButtonUI === 'function') updatePinButtonUI();
  renderKpiStrip();
  renderView();
  updateHistoryButtons();
}

function renderSidebar() {
  const nav = document.getElementById('sidebarNav');
  if (!nav) return;
  const av = STATE.activeView;
  const isAct = v => av === v ? 'active' : '';
  const allM = Object.values(STATE.matches || {});
  const doneM = allM.filter(m => m.status === 'completed').length;
  const liveM = allM.filter(m => m.status === 'live').length;
  const totalTeams = Object.keys(STATE.teams || {}).length;
  const proofCount = countAllMatchProofs();
  const violCount = (STATE.violations || []).length;
  const openDisputes = (STATE.disputes || []).filter(d => d.status === 'open' || d.status === 'investigating').length;
  const refCount = (STATE.referees || []).length;

  const brandSub = document.querySelector('.brand-sub');
  if (brandSub) brandSub.textContent = `${totalTeams} Đội · 4 Bảng (A16·B16·C14·D13) · DE`;

  nav.innerHTML = `
    <div class="nav-section-label">Tổng quan &amp; Điều hành (${totalTeams} Đội)</div>
    <button class="nav-item ${isAct('dashboard')}" onclick="navigateView('dashboard')">
      <span class="nav-label">Tổng quan Giải đấu</span>
      ${STATE.announcement?.active ? '<span class="nav-badge badge-alert">TB</span>' : ''}
    </button>
    <button class="nav-item ${isAct('bracket')}" onclick="navigateView('bracket')">
      <span class="nav-label">Nhánh đấu 4 Bảng A/B/C/D</span>
      <span class="nav-badge ${liveM ? 'badge-alert' : ''}">${liveM ? liveM + ' LIVE' : doneM + '/' + allM.length}</span>
    </button>
    <button class="nav-item ${isAct('seating')}" onclick="navigateView('seating')">
      <span class="nav-label">Sơ đồ Chỗ ngồi (HT1 &amp; HT2)</span>
      <span class="nav-badge">${typeof getSeatingFilledCount === 'function' ? getSeatingFilledCount() : 0}/88</span>
    </button>
    <button class="nav-item ${isAct('teams')}" onclick="navigateView('teams')">
      <span class="nav-label">Đội tuyển &amp; Check-in (5+2)</span>
      <span class="nav-badge">${totalTeams}</span>
    </button>

    <div class="nav-section-label">Trọng tài &amp; Xử lý</div>
    <button class="nav-item ${isAct('disputes')}" onclick="navigateView('disputes')">
      <span class="nav-label">Khiếu nại &amp; Tranh chấp</span>
      ${openDisputes ? `<span class="nav-badge badge-alert">${openDisputes}</span>` : `<span class="nav-badge">${(STATE.disputes || []).length}</span>`}
    </button>
    <button class="nav-item ${isAct('proofs')}" onclick="navigateView('proofs')">
      <span class="nav-label">Kho ảnh Tổng kết trận</span>
      <span class="nav-badge">${proofCount}</span>
    </button>
    <button class="nav-item ${isAct('penalties')}" onclick="navigateView('penalties')">
      <span class="nav-label">Xử phạt &amp; Quyết toán Cọc</span>
      ${violCount ? `<span class="nav-badge badge-alert">${violCount}</span>` : ''}
    </button>
    <button class="nav-item ${isAct('referees')}" onclick="navigateView('referees')">
      <span class="nav-label">Tổ Trọng tài &amp; Phân công</span>
      <span class="nav-badge">${refCount}</span>
    </button>

    <div class="nav-section-label">Thống kê &amp; Kế hoạch</div>
    <button class="nav-item ${isAct('awards')}" onclick="navigateView('awards')">
      <span class="nav-label">BXH, MVP &amp; Meta Tướng</span>
    </button>
    <button class="nav-item ${isAct('schedule')}" onclick="navigateView('schedule')">
      <span class="nav-label">Lịch trình &amp; Thông tin giải</span>
    </button>

    <div class="nav-section-label">Trình chiếu &amp; Hệ thống</div>
    <button class="nav-item" onclick="openLedModal()">
      <span class="nav-label">Trang Màn hình LED</span>
      <span class="nav-badge">LINK</span>
    </button>
    <button class="nav-item" onclick="openRefereePortal()">
      <span class="nav-label">Trang Trọng tài bàn (ĐT)</span>
      <span class="nav-badge">MOBILE</span>
    </button>
    <button class="nav-item" onclick="openPlayerPortal()">
      <span class="nav-label">Trang dành cho Player</span>
      <span class="nav-badge">LINK</span>
    </button>
    <button class="nav-item" onclick="openExportModal()">
      <span class="nav-label">Xuất Excel / Sao lưu JSON</span>
    </button>
    <button class="nav-item" onclick="openAuditModal()">
      <span class="nav-label">Nhật ký Trọng tài</span>
    </button>
    <button class="nav-item" onclick="openSettingsModal()">
      <span class="nav-label">Cài đặt &amp; Cloud Sync</span>
    </button>
  `;
}

function renderTopbarTitle() {
  const el = document.getElementById('topbarViewTitle');
  if (!el) return;
  const n = Object.keys(STATE.teams || {}).length;
  const map = {
    dashboard: `TRUNG TÂM ĐIỀU HÀNH GIẢI ĐẤU LIÊN QUÂN MOBILE (${n} ĐỘI)`,
    bracket: `SƠ ĐỒ NHÁNH ĐẤU 4 BẢNG A/B/C/D — ${n} ĐỘI LIÊN QUÂN MOBILE`,
    seating: 'SƠ ĐỒ CHỖ NGỒI HỘI TRƯỜNG HT1-GD2 & HT2-GD2',
    teams: `QUẢN LÝ ${n} ĐỘI TUYỂN, ĐỘI HÌNH (5 CHÍNH + 2 DỰ BỊ) & CHECK-IN`,
    disputes: 'TIẾP NHẬN KHIẾU NẠI, TRANH CHẤP & SỰ CỐ KỸ THUẬT',
    proofs: 'KHO ẢNH MINH CHỨNG TỔNG KẾT TỪNG VÁN ĐẤU',
    penalties: 'XỬ PHẠT VI PHẠM & QUYẾT TOÁN TIỀN CỌC ĐỘI',
    referees: 'QUẢN LÝ TỔ TRỌNG TÀI, KỸ THUẬT & PHÂN CÔNG BÀN ĐẤU',
    awards: 'BẢNG XẾP HẠNG CHUNG CUỘC, MVP / FMVP & THỐNG KÊ META TƯỚNG',
    schedule: 'LỊCH TRÌNH THI ĐẤU, THÔNG TIN GIẢI & THỂ THỨC'
  };
  el.textContent = map[STATE.activeView] || STATE.eventInfo?.title || EVENT_INFO.title;
}

function renderKpiStrip() {
  const strip = document.getElementById('kpiStrip');
  if (!strip) return;
  const teams = Object.values(STATE.teams || {});
  const readyTeams = teams.filter(t => getTeamCheckinCounts(t.id).ready && t.status !== 'dq').length;
  const matches = Object.values(STATE.matches || {});
  const liveMatches = matches.filter(m => m.status === 'live').length;
  const doneMatches = matches.filter(m => m.status === 'completed').length;
  const gf = STATE.matches?.GF;
  const champTxt = gf?.winnerId ? getTeamDisplay(gf.winnerId) : 'Đang tranh tài';
  const violCount = (STATE.violations || []).length;
  const openDisputes = (STATE.disputes || []).filter(d => d.status === 'open' || d.status === 'investigating').length;

  strip.innerHTML = `
    <div class="kpi-card kpi-emerald" onclick="navigateView('teams')">
      <div class="kpi-label">Đội đủ Check-in (5/5)</div>
      <div class="kpi-value">${readyTeams} / ${teams.length}</div>
      <div class="kpi-sub">4 Bảng (A:16 · B:16 · C:14 · D:13)</div>
    </div>
    <div class="kpi-card kpi-cyan" onclick="navigateView('bracket')">
      <div class="kpi-label">Tiến độ Trận đấu (${matches.length} Trận)</div>
      <div class="kpi-value">${doneMatches} / ${matches.length}</div>
      <div class="kpi-sub">Đang diễn ra (LIVE): ${liveMatches} trận</div>
    </div>
    <div class="kpi-card kpi-gold" onclick="openMatchModal('GF')">
      <div class="kpi-label">Nhà Vô Địch / Chung Kết Tổng</div>
      <div class="kpi-value" style="font-size:17px;color:var(--gold-bright);">${escHtml(champTxt)}</div>
      <div class="kpi-sub">Global Ban/Pick: ${STATE.settings.globalBanPick ? 'ĐANG BẬT' : 'Tắt'}</div>
    </div>
    <div class="kpi-card ${(violCount || openDisputes) ? 'kpi-red' : 'kpi-emerald'}" onclick="navigateView('${openDisputes ? 'disputes' : 'penalties'}')">
      <div class="kpi-label">Xử phạt &amp; Khiếu nại</div>
      <div class="kpi-value" style="color:${(violCount || openDisputes) ? 'var(--red)' : 'var(--emerald)'};">${violCount} Phạt · ${openDisputes} KN</div>
      <div class="kpi-sub">Ảnh tổng kết đã lưu: ${countAllMatchProofs()} ván</div>
    </div>
  `;
}

function renderView() {
  const root = document.getElementById('viewRoot');
  if (!root) return;
  if (STATE.activeView === 'dashboard') { renderDashboardView(root); return; }
  if (STATE.activeView === 'seating') { if (typeof renderSeatingView === 'function') renderSeatingView(root, true); return; }
  if (STATE.activeView === 'teams') { renderTeamsManagerView(root); return; }
  if (STATE.activeView === 'disputes') { if (typeof renderDisputesView === 'function') renderDisputesView(root); return; }
  if (STATE.activeView === 'proofs') { renderProofArchiveView(root); return; }
  if (STATE.activeView === 'penalties') { renderPenaltiesView(root); return; }
  if (STATE.activeView === 'referees') { if (typeof renderRefereesView === 'function') renderRefereesView(root); return; }
  if (STATE.activeView === 'awards') { renderAwardsView(root); return; }
  if (STATE.activeView === 'schedule') { renderScheduleView(root); return; }
  renderBracketView(root, true);
}

/* ==================== TOURNAMENT OVERVIEW DASHBOARD ==================== */
function renderDashboardView(root) {
  const allM = Object.values(STATE.matches || {});
  const allTeams = Object.values(STATE.teams || {});
  const readyTeams = allTeams.filter(t => getTeamCheckinCounts(t.id).ready && t.status !== 'dq').length;
  const readyQueue = allM.filter(m => m.status === 'scheduled' && m.teamAId && m.teamBId);
  const freeStations = (STATE.stations || []).filter(s => !s.matchId);
  const openDisputes = (STATE.disputes || []).filter(d => d.status === 'open' || d.status === 'investigating');
  const missingProofs = countMissingGameProofs();

  let sumBase = 0, sumFine = 0;
  allTeams.forEach(t => {
    const s = getTeamViolationSummary(t.id);
    sumBase += s.depositBase; sumFine += s.totalFine;
  });

  const stages = [
    { key: 'upper', label: 'Nhánh Thắng các Bảng (UB)', color: 'var(--emerald)', filter: m => m.bracket === 'upper' },
    { key: 'lower', label: 'Nhánh Thua các Bảng (LB)', color: 'var(--red)', filter: m => m.bracket === 'lower' },
    { key: 'group_final', label: 'Chung Kết 4 Bảng', color: 'var(--accent)', filter: m => m.bracket === 'group_final' },
    { key: 'grand_final', label: 'Bán Kết → Chung Kết Tổng', color: 'var(--gold)', filter: m => m.bracket === 'grand_final' }
  ].map(st => {
    const list = allM.filter(st.filter);
    const done = list.filter(m => m.status === 'completed').length;
    const pct = list.length ? Math.round((done / list.length) * 100) : 0;
    return { ...st, total: list.length, done, pct };
  }).filter(st => st.total > 0);

  const ann = STATE.announcement || { active: false, level: 'info', text: '' };
  const checkinPct = allTeams.length ? Math.round((readyTeams / allTeams.length) * 100) : 0;

  root.innerHTML = `
    <!-- Live Broadcast Announcement Controller -->
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">THÔNG BÁO KHẨN TOÀN GIẢI (ĐỒNG BỘ SANG LED &amp; TRANG PLAYER)</h2>
          <span class="badge ${ann.active ? 'badge-gold' : 'badge-neutral'}">${ann.active ? 'ĐANG PHÁT' : 'ĐANG TẮT'}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-xs btn-gold" onclick="openDisputeModal()">+ Tiếp nhận Khiếu nại</button>
        </div>
      </div>
      <div class="card-body">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <select id="dashAnnLevel" class="select-inline">
            <option value="info" ${ann.level === 'info' ? 'selected' : ''}>Thông báo thường</option>
            <option value="warn" ${ann.level === 'warn' ? 'selected' : ''}>Lưu ý / Gọi đội</option>
            <option value="urgent" ${ann.level === 'urgent' ? 'selected' : ''}>KHẨN CẤP / Tạm dừng</option>
          </select>
          <input type="text" id="dashAnnText" class="input-inline" style="flex:1;min-width:260px;"
            value="${escHtml(ann.text || '')}"
            placeholder="VD: Mời các đội Vòng 1/32 tập trung đúng vị trí bàn thi đấu trong 5 phút nữa...">
          <button class="btn btn-sm btn-gold" onclick="saveAnnouncementFromDashboard(true)">Phát thông báo</button>
          ${ann.active ? `<button class="btn btn-sm btn-red" onclick="saveAnnouncementFromDashboard(false)">Tắt thông báo</button>` : ''}
        </div>
      </div>
    </div>

    <!-- Stage Progress Bars -->
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">TIẾN ĐỘ CÁC VÒNG ĐẤU (${allM.filter(m => m.status === 'completed').length}/${allM.length} TRẬN)</h2>
        <button class="btn btn-xs btn-gold" onclick="navigateView('bracket')">Mở Sơ đồ Nhánh đấu</button>
      </div>
      <div class="card-body">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;">
          ${stages.map(st => `
            <div style="background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;padding:10px 12px;cursor:pointer;" onclick="selectBracketTab('${st.key === 'group_final' ? 'grand_final' : st.key}')">
              <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:6px;">
                <span>${escHtml(st.label)}</span>
                <span style="font-family:var(--font-mono);color:${st.color};">${st.done}/${st.total} (${st.pct}%)</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${st.pct}%;background:${st.color};"></div></div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>

    <!-- Clean 2-Column Operations Overview -->
    <div class="dash-grid">
      <div class="card" style="margin-bottom:0;">
        <div class="card-header">
          <h2 class="card-title">HÀNG ĐỢI TRẬN SẴN SÀNG (${readyQueue.length})</h2>
          <button class="btn btn-xs" onclick="navigateView('bracket')">Mở Nhánh đấu</button>
        </div>
        <div class="card-body">
          ${readyQueue.length ? `
            <div style="display:flex;flex-direction:column;gap:8px;max-height:340px;overflow-y:auto;">
              ${readyQueue.slice(0, 14).map(m => `
                <div class="dash-match-row" onclick="openMatchModal('${m.id}')">
                  <div>
                    <div style="font-size:11px;font-family:var(--font-mono);color:var(--accent);font-weight:800;">
                      ${escHtml(m.id)} · ${escHtml(m.roundName)} (BO${m.bo})${m.stationId ? ' · ' + escHtml(m.stationId) : ''}
                    </div>
                    <div style="font-size:12.5px;font-weight:600;margin-top:2px;">
                      ${escHtml(getTeamDisplay(m.teamAId))} vs ${escHtml(getTeamDisplay(m.teamBId))}
                    </div>
                  </div>
                  <button class="btn btn-xs btn-emerald" onclick="event.stopPropagation();quickStartMatch('${m.id}')">Bắt đầu</button>
                </div>
              `).join('')}
            </div>
          ` : `<div style="padding:20px;text-align:center;color:var(--text-muted);">Không có trận sẵn sàng trong hàng đợi.</div>`}
        </div>
      </div>

      <div class="card" style="margin-bottom:0;">
        <div class="card-header">
          <h2 class="card-title">TÌNH TRẠNG VẬN HÀNH &amp; NHẮC VIỆC TRỌNG TÀI</h2>
          <button class="btn btn-xs" onclick="navigateView('schedule')">Lịch trình</button>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:10px;">
          <div style="background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;padding:10px 12px;cursor:pointer;" onclick="navigateView('teams')">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:6px;">
              <span>Tiến độ Check-in Đội tuyển</span>
              <span style="font-family:var(--font-mono);color:var(--emerald);">${readyTeams}/${allTeams.length} đội (${checkinPct}%)</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${checkinPct}%;background:var(--emerald);"></div></div>
          </div>

          <div class="alert-banner ${openDisputes.length ? 'alert-danger' : 'alert-info'}" style="margin:0;cursor:pointer;" onclick="navigateView('disputes')">
            <strong>Khiếu nại đang chờ xử lý:</strong> ${openDisputes.length} vụ việc
            <div style="font-size:11.5px;margin-top:2px;">Bấm để xem hồ sơ khiếu nại và ra phán quyết trọng tài.</div>
          </div>

          <div class="alert-banner ${missingProofs ? 'alert-warn' : 'alert-info'}" style="margin:0;cursor:pointer;" onclick="proofFilterMode='missing';navigateView('proofs')">
            <strong>Ván đã xong thiếu ảnh tổng kết:</strong> ${missingProofs} ván
            <div style="font-size:11.5px;margin-top:2px;">Kiểm tra đối soát minh chứng trước khi khóa giải.</div>
          </div>

          <div class="alert-banner alert-info" style="margin:0;cursor:pointer;" onclick="navigateView('penalties')">
            <strong>Quyết toán Cọc &amp; Xử phạt:</strong> Đã trừ <strong>${formatVnd(sumFine)}</strong> / Tổng cọc ${formatVnd(sumBase)}
            <div style="font-size:11.5px;margin-top:2px;">Bấm để xem bảng xử phạt và đối soát tiền cọc hoàn trả.</div>
          </div>

          <div class="alert-banner alert-info" style="margin:0;cursor:pointer;" onclick="navigateView('seating')">
            <strong>Sơ đồ Chỗ ngồi (HT1 &amp; HT2):</strong> ${typeof getSeatingFilledCount === 'function' ? getSeatingFilledCount() : 0}/88 ô đã xếp chỗ
            <div style="font-size:11.5px;margin-top:2px;">Bấm để xem hoặc điền chỗ ngồi cho các đội tại HT1-GD2 và HT2-GD2.</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function saveAnnouncementFromDashboard(enable) {
  if (!requirePinUnlocked()) return;
  const text = (document.getElementById('dashAnnText')?.value || '').trim();
  const level = document.getElementById('dashAnnLevel')?.value || 'info';
  if (enable && !text) { showToast('Vui lòng nhập nội dung thông báo trước khi phát.', 'warn'); return; }
  STATE.announcement = { active: !!enable, level, text, updatedAt: nowTimeStr() };
  addAudit('BROADCAST', enable ? `Phát thông báo toàn giải: "${text}"` : 'Tắt thông báo toàn giải.');
  saveState();
  renderAll();
  showToast(enable ? 'Đã phát thông báo lên LED & Trang Player.' : 'Đã tắt thông báo toàn giải.', enable ? 'success' : 'info');
}

function quickStartMatch(matchId) {
  if (!requirePinUnlocked()) return;
  const m = STATE.matches?.[matchId];
  if (!m) return;
  pushUndoSnapshot();
  m.status = 'live';
  if (!m.stationId) {
    const freeSt = (STATE.stations || []).find(s => !s.matchId);
    if (freeSt) { freeSt.matchId = m.id; m.stationId = freeSt.id; }
  }
  addAudit('MATCH', `Bắt đầu trận ${m.id}${m.stationId ? ' tại ' + m.stationId : ''}.`);
  saveState();
  renderAll();
  showToast(`Trận ${m.id} đã chuyển sang trạng thái LIVE.`, 'success');
}

/* ==================== VISUAL DOUBLE-ELIMINATION BRACKET TREE ENGINE ==================== */
function setBracketZoom(z, editable = true, isUser = true) {
  if (isUser) bracketZoomUserSet = true;
  bracketZoom = Math.max(0.42, Math.min(1.35, Math.round(z * 100) / 100));
  document.querySelectorAll('.bracket-tree-zoom-inner').forEach(el => {
    const baseW = Number(el.dataset.baseW || 0);
    const baseH = Number(el.dataset.baseH || 0);
    el.style.transform = `scale(${bracketZoom})`;
    if (el.parentElement && baseW && baseH) {
      el.parentElement.style.width = `${Math.ceil(baseW * bracketZoom)}px`;
      el.parentElement.style.height = `${Math.ceil(baseH * bracketZoom)}px`;
    }
  });
  const lbl = document.getElementById('bracketZoomLabel');
  if (lbl) lbl.textContent = `${Math.round(bracketZoom * 100)}%`;
}

function fitBracketToWidth(isUser = true) {
  const scrollers = document.querySelectorAll('.bracket-canvas-scroll');
  let maxBaseW = 0;
  let minAvailW = Infinity;
  scrollers.forEach(sc => {
    const inner = sc.querySelector('.bracket-tree-zoom-inner');
    if (!inner) return;
    const bw = Number(inner.dataset.baseW || 0);
    const aw = Math.max(260, sc.clientWidth - 24);
    if (bw > maxBaseW) maxBaseW = bw;
    if (aw < minAvailW) minAvailW = aw;
  });
  if (!maxBaseW || !isFinite(minAvailW)) return;
  const fitZ = Math.min(1.1, Math.max(0.42, Math.floor((minAvailW / maxBaseW) * 100) / 100));
  setBracketZoom(fitZ, true, isUser);
}

function applyResponsiveBracketZoom(root) {
  if (bracketZoomUserSet || !root) return;
  const scroller = root.querySelector('.bracket-canvas-scroll');
  const inners = root.querySelectorAll('.bracket-tree-zoom-inner');
  if (!scroller || !inners.length) return;
  let maxBaseW = 0;
  inners.forEach(el => {
    const bw = Number(el.dataset.baseW || 0);
    if (bw > maxBaseW) maxBaseW = bw;
  });
  const availW = Math.max(260, scroller.clientWidth - 24);
  if (!maxBaseW) return;
  let targetZ = 1;
  if (availW >= maxBaseW) {
    targetZ = 1;
  } else if (availW >= 700) {
    // Laptop / iPad / PC: floor to 2 decimals so all columns fit cleanly inside container width
    targetZ = Math.max(0.55, Math.floor((availW / maxBaseW) * 100) / 100);
  } else {
    // Mobile phones (iOS / Android): keep text legible and enable smooth horizontal touch swipe
    targetZ = Math.max(0.64, Math.min(0.85, Math.floor((availW / 520) * 100) / 100));
  }
  setBracketZoom(targetZ, true, false);
}

let bracketResizeTimer = null;
window.addEventListener('resize', () => {
  if (bracketZoomUserSet) return;
  clearTimeout(bracketResizeTimer);
  bracketResizeTimer = setTimeout(() => {
    const host = document.getElementById('playerBracketHost') || document.getElementById('ledBracketHost') || document.getElementById('viewRoot');
    if (host && host.querySelector('.bracket-tree-zoom-inner')) applyResponsiveBracketZoom(host);
  }, 120);
});

function highlightBracketTeam(teamId) {
  if (!teamId) return;
  document.querySelectorAll(`.bt-slot[data-tid="${teamId}"]`).forEach(el => el.classList.add('team-trace-hit'));
  document.querySelectorAll(`.bt-edge[data-win-tid="${teamId}"]`).forEach(el => el.classList.add('edge-trace-hit'));
}

function clearBracketTeamHighlight() {
  document.querySelectorAll('.bt-slot.team-trace-hit').forEach(el => el.classList.remove('team-trace-hit'));
  document.querySelectorAll('.bt-edge.edge-trace-hit').forEach(el => el.classList.remove('edge-trace-hit'));
}

function highlightBracketMatchLinks(matchId, nextWinId, nextLoseId) {
  if (nextWinId) {
    document.querySelector(`.bt-card[data-mid="${nextWinId}"]`)?.classList.add('bt-target-win');
  }
  if (nextLoseId) {
    document.querySelector(`.bt-card[data-mid="${nextLoseId}"]`)?.classList.add('bt-target-lose');
  }
  document.querySelectorAll(`.bt-edge[data-src-mid="${matchId}"]`).forEach(el => el.classList.add('edge-link-hover'));
}

function clearBracketMatchLinks() {
  document.querySelectorAll('.bt-card.bt-target-win').forEach(el => el.classList.remove('bt-target-win'));
  document.querySelectorAll('.bt-card.bt-target-lose').forEach(el => el.classList.remove('bt-target-lose'));
  document.querySelectorAll('.bt-edge.edge-link-hover').forEach(el => el.classList.remove('edge-link-hover'));
}

function initBracketDragPan(container) {
  if (!container || container.dataset.panReady === '1') return;
  container.dataset.panReady = '1';
  let isDown = false, startX = 0, startY = 0, scrollL = 0, scrollT = 0, moved = false;

  container.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    if (e.target.closest('select, input, button, a')) return;
    isDown = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    scrollL = container.scrollLeft;
    scrollT = container.scrollTop;
    container.classList.add('is-panning');
  });

  window.addEventListener('mousemove', e => {
    if (!isDown) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
    if (moved) {
      container.scrollLeft = scrollL - dx;
      container.scrollTop = scrollT - dy;
    }
  });

  window.addEventListener('mouseup', () => {
    if (!isDown) return;
    isDown = false;
    container.classList.remove('is-panning');
    if (moved) {
      container.dataset.justPanned = '1';
      setTimeout(() => { container.dataset.justPanned = ''; }, 120);
    }
  });
}

function onBracketCardClick(e, matchId, editable) {
  const scroller = e.currentTarget?.closest('.bracket-canvas-scroll');
  if (scroller && scroller.dataset.justPanned === '1') return;
  if (editable) openMatchModal(matchId);
  else openPlayerMatchDetail(matchId);
}

function buildTeamSlotInnerHtml(teamId, fallbackSource, score, isWinner, isLoser, slotSide) {
  const t = teamId ? STATE?.teams?.[teamId] : null;
  const cls = isWinner ? 'is-winner' : (isLoser ? 'is-loser' : '');
  const seedBadge = t
    ? `<span class="bt-seed">#${String(t.seed).padStart(2, '0')}</span>`
    : `<span class="bt-seed bt-seed-tbd">${slotSide}</span>`;
  const nameHtml = t
    ? `<span class="bt-tag">[${escHtml(t.tag || t.id)}]</span><span class="bt-name">${escHtml(t.name)}</span>`
    : `<span class="bt-name bt-tbd">${escHtml(fallbackSource || 'Chờ xác định')}</span>`;
  const hoverAttrs = teamId
    ? `data-tid="${escHtml(teamId)}" onmouseenter="highlightBracketTeam('${escHtml(teamId)}')" onmouseleave="clearBracketTeamHighlight()"`
    : '';
  return `
    <div class="bt-slot ${cls}" ${hoverAttrs}>
      <div class="bt-team-info">${seedBadge}${nameHtml}</div>
      <div class="bt-score">${score}</div>
    </div>
  `;
}

function buildVisualTreeSection({ title, subtitle, accentClass, cols, editable, searchQ, statusFilter, showChampion = false }) {
  if (!cols || !cols.length) return '';

  const CARD_W = 286;
  const CARD_H = 104;
  const COL_GAP = 64;
  const ROW_GAP = 18;
  const HEAD_H = 62;
  const PAD_X = 20;
  const PAD_BOTTOM = 24;

  // Determine densest base column (usually UB1 or LB2)
  let baseColIdx = 0;
  let maxCount = 0;
  cols.forEach((c, idx) => {
    c.list.sort((a, b) => a.order - b.order);
    if (c.list.length > maxCount) {
      maxCount = c.list.length;
      baseColIdx = idx;
    }
  });

  // Compute absolute coordinates for every match
  const pos = {}; // matchId -> { x, yTop, yCenter, colIdx, match }
  const pitch = CARD_H + ROW_GAP;

  // 1. Place base column evenly
  const baseCol = cols[baseColIdx];
  baseCol.list.forEach((m, i) => {
    const x = PAD_X + baseColIdx * (CARD_W + COL_GAP);
    const yTop = HEAD_H + i * pitch;
    pos[m.id] = { x, yTop, yCenter: yTop + CARD_H / 2, colIdx: baseColIdx, match: m };
  });

  // 2. Place columns to the LEFT of base column (e.g. LB1) aligned directly to their target match
  for (let c = baseColIdx - 1; c >= 0; c--) {
    const col = cols[c];
    const x = PAD_X + c * (CARD_W + COL_GAP);
    col.list.forEach((m, i) => {
      const targetPos = m.nextWinMatchId ? pos[m.nextWinMatchId] : null;
      const yTop = targetPos ? targetPos.yTop : (HEAD_H + i * pitch);
      pos[m.id] = { x, yTop, yCenter: yTop + CARD_H / 2, colIdx: c, match: m };
    });
  }

  // 3. Place columns to the RIGHT of base column centered between their feeder matches
  for (let c = baseColIdx + 1; c < cols.length; c++) {
    const col = cols[c];
    const x = PAD_X + c * (CARD_W + COL_GAP);
    col.list.forEach((m, i) => {
      const feeders = cols[c - 1].list.filter(pm => pm.nextWinMatchId === m.id && pos[pm.id]);
      let yCenter;
      if (feeders.length >= 2) {
        const ys = feeders.map(f => pos[f.id].yCenter);
        yCenter = (Math.min(...ys) + Math.max(...ys)) / 2;
      } else if (feeders.length === 1) {
        yCenter = pos[feeders[0].id].yCenter;
      } else {
        const anyFeeders = Object.values(pos).filter(p => p.match.nextWinMatchId === m.id);
        if (anyFeeders.length) {
          const ys = anyFeeders.map(p => p.yCenter);
          yCenter = (Math.min(...ys) + Math.max(...ys)) / 2;
        } else {
          yCenter = HEAD_H + i * pitch + CARD_H / 2;
        }
      }
      const yTop = yCenter - CARD_H / 2;
      pos[m.id] = { x, yTop, yCenter, colIdx: c, match: m };
    });
  }

  // Optional Champion Trophy Card to the right of Grand Final
  let champHtml = '';
  let extraChampW = 0;
  const gfPos = pos['GF'];
  if (showChampion && gfPos) {
    const champX = gfPos.x + CARD_W + COL_GAP;
    const champY = gfPos.yCenter - 58;
    const gf = gfPos.match;
    const champName = gf.winnerId ? getTeamDisplay(gf.winnerId) : 'CHỜ NHÀ VÔ ĐỊCH';
    extraChampW = CARD_W + COL_GAP;
    champHtml = `
      <div class="bt-champ-card ${gf.winnerId ? 'has-champ' : ''}" style="left:${champX}px;top:${champY}px;width:${CARD_W}px;">
        <div class="bt-champ-kicker">QUÁN QUÂN GIẢI ĐẤU</div>
        <div class="bt-champ-name">${escHtml(champName)}</div>
        <div class="bt-champ-sub">${gf.winnerId ? 'Vô Địch DAINAM GAMES 2026' : 'Đội thắng Chung Kết Tổng (GF)'}</div>
      </div>
    `;
  }

  const totalW = PAD_X * 2 + cols.length * CARD_W + Math.max(0, cols.length - 1) * COL_GAP + extraChampW;
  let maxBottom = HEAD_H + CARD_H;
  Object.values(pos).forEach(p => { if (p.yTop + CARD_H > maxBottom) maxBottom = p.yTop + CARD_H; });
  const totalH = Math.ceil(maxBottom + PAD_BOTTOM);

  // Build smooth rounded orthogonal SVG connector paths
  const svgPaths = [];
  Object.values(pos).forEach(src => {
    const m = src.match;
    const dst = m.nextWinMatchId ? pos[m.nextWinMatchId] : null;
    if (!dst) return;
    const x1 = src.x + CARD_W;
    const y1 = src.yCenter;
    const x2 = dst.x;
    // Meta bar 26px + slot 39px -> Slot A center = 45.5px, Slot B center = 84.5px
    const y2 = dst.yTop + (m.nextWinSlot === 'B' ? 84.5 : 45.5);
    const midX = x1 + (x2 - x1) * 0.5;
    const isWin = m.status === 'completed' && m.winnerId;
    const isLive = m.status === 'live';
    const cls = isWin ? 'bt-edge edge-win' : (isLive ? 'bt-edge edge-live' : 'bt-edge');
    const winAttr = isWin ? `data-win-tid="${escHtml(m.winnerId)}"` : '';
    const srcAttr = `data-src-mid="${escHtml(m.id)}"`;
    let d;
    if (Math.abs(y1 - y2) < 2) {
      d = `M ${x1} ${y1} H ${x2}`;
    } else {
      const r = Math.min(8, Math.abs(y2 - y1) / 2, Math.abs(midX - x1));
      const sy = y2 > y1 ? 1 : -1;
      d = `M ${x1} ${y1} H ${midX - r} Q ${midX} ${y1} ${midX} ${y1 + sy * r} V ${y2 - sy * r} Q ${midX} ${y2} ${midX + r} ${y2} H ${x2}`;
    }
    svgPaths.push(`<path class="${cls}" ${srcAttr} ${winAttr} d="${d}" />`);
    svgPaths.push(`<circle class="bt-node-dot ${isWin ? 'dot-win' : (isLive ? 'dot-live' : '')}" cx="${x2}" cy="${y2}" r="3.2" />`);
  });

  if (showChampion && gfPos) {
    const gf = gfPos.match;
    const x1 = gfPos.x + CARD_W;
    const y1 = gfPos.yCenter;
    const x2 = x1 + COL_GAP;
    const cls = gf.winnerId ? 'bt-edge edge-gold' : 'bt-edge';
    svgPaths.push(`<path class="${cls}" data-src-mid="GF" d="M ${x1} ${y1} H ${x2}" />`);
  }

  // Build column headers
  const headersHtml = cols.map((col, cIdx) => {
    const x = PAD_X + cIdx * (CARD_W + COL_GAP);
    const headCls = col.bracket === 'lower' ? 'col-lb' : (col.bracket === 'grand_final' ? 'col-gf' : (col.bracket === 'group_final' ? 'col-gf' : ''));
    const boVal = col.list[0]?.bo || 1;
    const doneCnt = col.list.filter(m => m.status === 'completed').length;
    const boCtrl = editable ? `
      <select class="select-inline bt-bo-sel" title="Đổi BO cho cả vòng này"
        onchange="setRoundBo('${col.bracket}',${col.roundIndex},Number(this.value))">
        ${[1, 3, 5, 7].map(b => `<option value="${b}" ${boVal === b ? 'selected' : ''}>BO${b}</option>`).join('')}
      </select>
    ` : `<span class="badge badge-neutral">BO${boVal}</span>`;
    return `
      <div class="bt-col-head ${headCls}" style="left:${x}px;top:0;width:${CARD_W}px;">
        <div style="min-width:0;">
          <div class="bt-col-title">${escHtml(col.roundName)}</div>
          <div class="bt-col-sub">${doneCnt}/${col.list.length} trận xong</div>
        </div>
        ${boCtrl}
      </div>
    `;
  }).join('');

  // Build match cards positioned inside the tree
  const cardsHtml = Object.values(pos).map(p => {
    const m = p.match;
    const nameA = getTeamDisplay(m.teamAId, m.sourceA || 'Chờ xác định');
    const nameB = getTeamDisplay(m.teamBId, m.sourceB || 'Chờ xác định');
    const hay = normalizeVN(`${m.id} ${nameA} ${nameB} ${m.stationId} ${m.refereeName || ''}`);
    const matchSearch = !searchQ || hay.includes(searchQ);
    let matchStatus = true;
    if (statusFilter === 'ready') matchStatus = (m.status === 'scheduled' && m.teamAId && m.teamBId);
    else if (statusFilter === 'live') matchStatus = (m.status === 'live');
    else if (statusFilter === 'completed') matchStatus = (m.status === 'completed');

    const isDimmed = (searchQ && !matchSearch) || (statusFilter !== 'all' && !matchStatus);
    const isHit = (searchQ && matchSearch) || (statusFilter !== 'all' && matchStatus);
    const isReady = m.status === 'scheduled' && m.teamAId && m.teamBId;

    const stCls = m.status === 'live' ? 'st-live' : (m.status === 'completed' ? 'st-done' : (isReady ? 'st-ready' : ''));
    const brCls = m.bracket === 'lower' ? 'br-lb' : (m.bracket === 'group_final' || m.bracket === 'grand_final' ? 'br-gf' : 'br-ub');
    const stTxt = m.status === 'live' ? 'LIVE' : (m.status === 'completed' ? (m.walkover ? 'W.O.' : 'XONG') : (isReady ? `SẴN · BO${m.bo}` : `BO${m.bo}`));
    const stBadge = m.status === 'live' ? 'badge-gold' : (m.status === 'completed' ? 'badge-pass' : (isReady ? 'badge-playing' : 'badge-neutral'));
    const dropTip = m.nextLoseMatchId ? `Thua → ${m.nextLoseMatchId}` : (m.bracket === 'lower' ? 'Thua → Loại' : '');

    return `
      <div class="bt-card ${brCls} ${stCls} ${isHit && searchQ ? 'match-highlight' : ''} ${isDimmed ? 'bt-dimmed' : ''}"
        data-mid="${escHtml(m.id)}"
        style="left:${p.x}px;top:${p.yTop}px;width:${CARD_W}px;height:${CARD_H}px;"
        title="${escHtml(m.id)} (${escHtml(m.roundName)})${dropTip ? ' · ' + dropTip : ''}"
        onmouseenter="highlightBracketMatchLinks('${escHtml(m.id)}','${escHtml(m.nextWinMatchId || '')}','${escHtml(m.nextLoseMatchId || '')}')"
        onmouseleave="clearBracketMatchLinks()"
        onclick="onBracketCardClick(event,'${m.id}',${editable})">
        <div class="bt-card-meta">
          <span class="bt-card-id">
            <strong>${escHtml(m.id)}</strong>${m.stationId ? ` · <span class="bt-st">${escHtml(m.stationId)}</span>` : ''}${dropTip ? ` <span class="bt-drop-pill">${escHtml(dropTip)}</span>` : ''}
          </span>
          <span class="badge ${stBadge}" style="padding:1px 6px;font-size:9.5px;">${stTxt}</span>
        </div>
        ${buildTeamSlotInnerHtml(m.teamAId, m.sourceA, m.scoreA, m.winnerId && m.winnerId === m.teamAId, m.loserId && m.loserId === m.teamAId, 'A')}
        ${buildTeamSlotInnerHtml(m.teamBId, m.sourceB, m.scoreB, m.winnerId && m.winnerId === m.teamBId, m.loserId && m.loserId === m.teamBId, 'B')}
      </div>
    `;
  }).join('');

  const scaledW = Math.ceil(totalW * bracketZoom);
  const scaledH = Math.ceil(totalH * bracketZoom);

  return `
    <div class="bt-section ${accentClass || ''}">
      <div class="bt-section-head">
        <div>
          <span class="bt-section-title">${escHtml(title)}</span>
          ${subtitle ? `<span class="bt-section-sub">${escHtml(subtitle)}</span>` : ''}
        </div>
      </div>
      <div class="bracket-canvas-scroll">
        <div class="bracket-tree-stage" style="width:${scaledW}px;height:${scaledH}px;">
          <div class="bracket-tree-zoom-inner" data-base-w="${totalW}" data-base-h="${totalH}"
            style="width:${totalW}px;height:${totalH}px;transform:scale(${bracketZoom});">
            <svg class="bracket-tree-svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
              ${svgPaths.join('')}
            </svg>
            ${headersHtml}
            ${cardsHtml}
            ${champHtml}
          </div>
        </div>
      </div>
    </div>
  `;
}

function groupBracketMatchesByCols(matchList) {
  const byRound = {};
  const bOrder = { upper: 1, lower: 2, group_final: 3, grand_final: 4 };
  matchList.forEach(m => {
    const key = `${m.bracket}-${m.roundIndex}`;
    if (!byRound[key]) byRound[key] = { bracket: m.bracket, roundIndex: m.roundIndex, roundName: m.roundName, list: [] };
    byRound[key].list.push(m);
  });
  return Object.values(byRound).sort((a, b) => (bOrder[a.bracket] ?? 9) - (bOrder[b.bracket] ?? 9) || a.roundIndex - b.roundIndex);
}

function toggleBracketFullscreen() {
  const card = document.getElementById('bracketMainCard');
  if (!card) return;
  const isFs = document.fullscreenElement === card || card.classList.contains('bracket-card-fs');
  if (isFs) {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    card.classList.remove('bracket-card-fs');
  } else {
    if (card.requestFullscreen) {
      card.requestFullscreen().catch(() => card.classList.add('bracket-card-fs'));
    } else {
      card.classList.add('bracket-card-fs');
    }
  }
  setTimeout(updateBracketFsButtonLabel, 60);
}

function updateBracketFsButtonLabel() {
  const card = document.getElementById('bracketMainCard');
  const btn = document.getElementById('btnBracketFullscreen');
  if (!btn || !card) return;
  const isFs = document.fullscreenElement === card || card.classList.contains('bracket-card-fs');
  btn.textContent = isFs ? 'Thoát toàn màn hình' : 'Toàn màn hình';
}

document.addEventListener('fullscreenchange', updateBracketFsButtonLabel);

function getActiveGroupSizes() {
  const n = Object.keys(STATE?.teams || {}).length;
  if (n === 64) return { A: 16, B: 16, C: 16, D: 16 };
  return { ...GROUP_CONFIG };
}

function renderBracketView(root, editable = true) {
  const allM = Object.values(STATE.matches || {});
  let tab = STATE.activeBracketTab || 'all';
  if (!['all', 'upper', 'lower', 'grand_final', 'live'].includes(tab)) tab = 'all';
  const group = ['A', 'B', 'C', 'D'].includes(STATE.activeGroup) ? STATE.activeGroup : 'A';
  const q = normalizeVN(bracketSearchQuery);
  const totalTeams = Object.keys(STATE.teams || {}).length;
  const sizes = getActiveGroupSizes();

  const inGroup = m => (tab === 'grand_final' || tab === 'live' ? true : m.group === group);
  const groupM = allM.filter(inGroup);
  const countBy = fn => groupM.filter(fn).length;
  const liveCount = countBy(m => m.status === 'live');
  const ubCount = countBy(m => m.bracket === 'upper');
  const lbCount = countBy(m => m.bracket === 'lower');
  const gfCount = allM.filter(m => m.bracket === 'grand_final' || m.bracket === 'group_final').length;
  const tabClick = t => editable ? `selectBracketTab('${t}')` : `switchPlayerBracketTab('${t}')`;
  const groupClick = g => editable ? `selectBracketGroup('${g}')` : `switchPlayerBracketGroup('${g}')`;
  const rerender = editable ? 'renderView()' : 'renderPlayerView()';

  const groupChipsHtml = tab !== 'live' ? `
    <div class="bt-group-bar">
      ${['A', 'B', 'C', 'D'].map(g => {
        const gMatches = allM.filter(m => m.group === g);
        const gHasTeams = gMatches.some(m => m.teamAId || m.teamBId);
        const gAssigned = Object.values(STATE.teams || {}).filter(t => t.group === g).length;
        const gDone = gMatches.filter(m => m.status === 'completed').length;
        const gChamp = STATE.matches?.[`${g}-GF`]?.winnerId;
        const isGroupActive = tab !== 'grand_final' && group === g;
        const subText = gChamp
          ? 'Vô địch: ' + escHtml(getTeamDisplay(gChamp))
          : (gHasTeams ? `${gDone}/${gMatches.length} trận xong` : `Chưa xếp nhánh (${gAssigned}/${sizes[g]} vào bảng)`);
        return `
          <button type="button" class="bt-group-pill ${isGroupActive ? 'active' : ''}" onclick="${groupClick(g)}">
            <div class="bt-gp-top">
              <strong>BẢNG ${g}</strong>
              <span>${sizes[g]} đội</span>
            </div>
            <div class="bt-gp-sub">${subText}</div>
          </button>
        `;
      }).join('')}
      <button type="button" class="bt-group-pill gp-gf ${tab === 'grand_final' ? 'active' : ''}" onclick="${tabClick('grand_final')}">
        <div class="bt-gp-top">
          <strong>CHUNG KẾT TỔNG</strong>
          <span>4 bảng</span>
        </div>
        <div class="bt-gp-sub">${STATE.matches?.GF?.winnerId ? 'Quán quân: ' + escHtml(getTeamDisplay(STATE.matches.GF.winnerId)) : 'Bán kết → Chung kết'}</div>
      </button>
    </div>
  ` : '';

  const chipsHtml = `
    ${groupChipsHtml}
    <div class="chip-bar">
      <button class="subtab-chip ${tab === 'all' ? 'active' : ''}" onclick="${tabClick('all')}">
        Toàn cảnh Bảng ${group} (UB + LB)
      </button>
      <button class="subtab-chip ${tab === 'upper' ? 'active' : ''}" onclick="${tabClick('upper')}">
        Nhánh Thắng — UB (${ubCount})
      </button>
      <button class="subtab-chip ${tab === 'lower' ? 'active' : ''}" onclick="${tabClick('lower')}">
        Nhánh Thua — LB (${lbCount})
      </button>
      <button class="subtab-chip ${tab === 'grand_final' ? 'active' : ''}" onclick="${tabClick('grand_final')}">
        Vòng Chung Kết (${gfCount})
      </button>
      <button class="subtab-chip ${tab === 'live' ? 'active' : ''}" onclick="${tabClick('live')}">
        Đang Đấu (${liveCount})
      </button>

      <div class="bt-toolbar-right">
        <div class="bt-seg">
          <button class="btn btn-xs ${bracketDisplayMode === 'tree' ? 'btn-gold' : ''}" onclick="bracketDisplayMode='tree';${rerender}">Sơ đồ cây</button>
          <button class="btn btn-xs ${bracketDisplayMode === 'list' ? 'btn-gold' : ''}" onclick="bracketDisplayMode='list';${rerender}">Danh sách</button>
        </div>
        ${bracketDisplayMode === 'tree' && tab !== 'live' ? `
          <div class="bt-zoom-group" title="Phóng to / Thu nhỏ sơ đồ nhánh đấu">
            <button class="btn btn-xs" onclick="setBracketZoom(bracketZoom-0.1,${editable})">−</button>
            <span id="bracketZoomLabel" class="bt-zoom-lbl">${Math.round(bracketZoom * 100)}%</span>
            <button class="btn btn-xs" onclick="setBracketZoom(bracketZoom+0.1,${editable})">+</button>
            <button class="btn btn-xs" onclick="fitBracketToWidth()">Vừa khung</button>
            <button class="btn btn-xs" onclick="setBracketZoom(1,${editable})">100%</button>
          </div>
        ` : ''}
        <select class="select-inline" style="font-size:11.5px;" onchange="bracketStatusFilter=this.value;${rerender}">
          <option value="all" ${bracketStatusFilter === 'all' ? 'selected' : ''}>Mọi trạng thái</option>
          <option value="ready" ${bracketStatusFilter === 'ready' ? 'selected' : ''}>Sẵn sàng đấu</option>
          <option value="live" ${bracketStatusFilter === 'live' ? 'selected' : ''}>Đang đấu (LIVE)</option>
          <option value="completed" ${bracketStatusFilter === 'completed' ? 'selected' : ''}>Đã xong</option>
        </select>
        <input type="text" id="bracketSearchInput" class="input-inline bt-search-input"
          placeholder="Tìm mã trận hoặc tên đội..."
          value="${escHtml(bracketSearchQuery)}"
          oninput="onBracketSearchInput(this.value,${editable})">
      </div>
    </div>
  `;

  let bodyContent = '';
  const groupHasTeams = groupM.some(m => m.teamAId || m.teamBId);
  const anyBracketTeam = allM.some(m => m.teamAId || m.teamBId);
  const showEmptyNotice = (tab === 'grand_final' && !anyBracketTeam) || (tab !== 'grand_final' && tab !== 'live' && !groupHasTeams);
  const useTree = !showEmptyNotice && bracketDisplayMode === 'tree' && tab !== 'live';

  if (showEmptyNotice) {
    const cap = sizes[group] || 16;
    const grpTeams = Object.values(STATE.teams || {}).filter(t => t.group === group);
    const grpPlaced = grpTeams.filter(t => Number(t.groupPos) >= 1 && Number(t.groupPos) <= cap);
    const allPlaced = Object.values(STATE.teams || {}).filter(t => ['A', 'B', 'C', 'D'].includes(t.group) && Number(t.groupPos) >= 1);
    const titleEmpty = tab === 'grand_final'
      ? 'CHƯA CÓ ĐỘI NÀO ĐƯỢC GÁN BẢNG & VỊ TRÍ ĐẤU'
      : `BẢNG ${group} (${cap} ĐỘI) CHƯA GÁN ĐỘI & VỊ TRÍ ĐẤU`;
    const descEmpty = editable
      ? (tab === 'grand_final'
        ? `Hiện có ${allPlaced.length}/${totalTeams} đội đã được gán vào các bảng. Bấm Chỉnh sửa đội trong bảng để đưa các đội vào nhánh.`
        : `Hiện có ${grpTeams.length}/${cap} đội trong Bảng ${group} (${grpPlaced.length}/${cap} vị trí). Bấm "Chỉnh sửa các đội Bảng ${group}" để thêm hoặc chỉnh sửa đội trực tiếp.`)
      : `BTC đang cập nhật danh sách đội cho ${tab === 'grand_final' ? 'Vòng Chung Kết' : 'Bảng ' + group}. Sơ đồ sẽ hiển thị ngay sau khi hoàn tất.`;
    bodyContent = `
      <div style="padding:44px 20px;text-align:center;background:var(--bg-surface);border:1px dashed var(--border-strong);border-radius:var(--radius);">
        <div style="font-size:15px;font-weight:900;color:var(--gold);letter-spacing:0.4px;text-transform:uppercase;">${titleEmpty}</div>
        <div style="font-size:13px;color:var(--text-secondary);max-width:620px;margin:8px auto 16px;">${descEmpty}</div>
        ${editable ? `
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-gold" onclick="openEditGroupTeamsModal('${group}')">Chỉnh sửa các đội Bảng ${group}</button>
            ${grpPlaced.length > 0 ? `<button type="button" class="btn btn-sm btn-emerald" onclick="rebuildBracketFromGroups()">Đưa ${grpPlaced.length} vị trí đã chọn vào nhánh</button>` : ''}
            <button type="button" class="btn btn-sm" onclick="navigateView('teams')">Đi tới Danh sách Đội tuyển</button>
          </div>
        ` : ''}
      </div>
    `;
  } else if (useTree) {
    if (tab === 'all') {
      const ubCols = groupBracketMatchesByCols(groupM.filter(m => m.bracket === 'upper' || m.bracket === 'group_final'));
      const lbCols = groupBracketMatchesByCols(groupM.filter(m => m.bracket === 'lower'));
      bodyContent =
        buildVisualTreeSection({
          title: `BẢNG ${group} — NHÁNH THẮNG (UPPER BRACKET) → CHUNG KẾT BẢNG`,
          subtitle: 'Đội thắng đi tiếp · Đội thua rớt xuống Nhánh Thua · Đội thắng Chung Kết Bảng vào Bán Kết Tổng',
          accentClass: 'bt-sec-ub',
          cols: ubCols, editable, searchQ: q, statusFilter: bracketStatusFilter, showChampion: false
        }) +
        buildVisualTreeSection({
          title: `BẢNG ${group} — NHÁNH THUA (LOWER BRACKET)`,
          subtitle: 'Cơ hội thứ hai · Đội thắng Chung kết Nhánh Thua vào Chung Kết Bảng · Thua bị loại',
          accentClass: 'bt-sec-lb',
          cols: lbCols, editable, searchQ: q, statusFilter: bracketStatusFilter, showChampion: false
        });
    } else if (tab === 'upper') {
      const ubCols = groupBracketMatchesByCols(groupM.filter(m => m.bracket === 'upper' || m.bracket === 'group_final'));
      bodyContent = buildVisualTreeSection({
        title: `BẢNG ${group} — NHÁNH THẮNG (UPPER BRACKET)`,
        subtitle: 'Đội thắng đi thẳng theo đường nối xanh · Đội thua rớt xuống nhánh thua theo mã ghi trên thẻ trận',
        accentClass: 'bt-sec-ub',
        cols: ubCols, editable, searchQ: q, statusFilter: bracketStatusFilter, showChampion: false
      });
    } else if (tab === 'lower') {
      const lbCols = groupBracketMatchesByCols(groupM.filter(m => m.bracket === 'lower'));
      bodyContent = buildVisualTreeSection({
        title: `BẢNG ${group} — NHÁNH THUA (LOWER BRACKET)`,
        subtitle: 'Các vòng lẻ ghép cặp nội bộ Nhánh Thua · Các vòng chẵn đón đội rớt từ Nhánh Thắng',
        accentClass: 'bt-sec-lb',
        cols: lbCols, editable, searchQ: q, statusFilter: bracketStatusFilter, showChampion: false
      });
    } else if (tab === 'grand_final') {
      // Finals: 4 group finals -> SF1/SF2 -> GF + F3 -> Champion
      const gOrd = { A: 1, B: 2, C: 3, D: 4 };
      const groupFinList = allM
        .filter(m => m.bracket === 'group_final')
        .sort((a, b) => (gOrd[a.group] || a.order) - (gOrd[b.group] || b.order));
      const colGroupFin = { bracket: 'group_final', roundIndex: 0, roundName: 'Chung Kết 4 Bảng', list: groupFinList };
      const colSf = { bracket: 'grand_final', roundIndex: 1, roundName: 'Bán Kết Tổng', list: allM.filter(m => m.bracket === 'grand_final' && m.roundIndex === 1) };
      const colFinals = { bracket: 'grand_final', roundIndex: 2, roundName: 'Chung Kết Tổng & Tranh Hạng Ba', list: allM.filter(m => m.bracket === 'grand_final' && m.roundIndex === 2) };
      bodyContent = buildVisualTreeSection({
        title: 'VÒNG CHUNG KẾT — 4 VÔ ĐỊCH BẢNG TRANH NGÔI VÔ ĐỊCH',
        subtitle: 'Chung Kết Bảng → Bán Kết Tổng (A×B, C×D) → Chung Kết Tổng & Tranh Hạng Ba',
        accentClass: 'bt-sec-gf',
        cols: [colGroupFin, colSf, colFinals].filter(c => c.list.length),
        editable, searchQ: q, statusFilter: bracketStatusFilter, showChampion: true
      });
    }
  } else {
    // Compact Column List mode (also used for 'live' tab)
    let filtered = groupM;
    if (tab === 'live') {
      filtered = allM.filter(m => m.status === 'live' || (m.teamAId && m.teamBId && m.status !== 'completed'));
    } else if (tab === 'upper') {
      filtered = groupM.filter(m => m.bracket === 'upper' || m.bracket === 'group_final');
    } else if (tab !== 'all') {
      filtered = groupM.filter(m => m.bracket === tab);
    }
    if (bracketStatusFilter === 'ready') filtered = filtered.filter(m => m.status === 'scheduled' && m.teamAId && m.teamBId);
    else if (bracketStatusFilter === 'live') filtered = filtered.filter(m => m.status === 'live');
    else if (bracketStatusFilter === 'completed') filtered = filtered.filter(m => m.status === 'completed');

    const cols = groupBracketMatchesByCols(filtered);
    const colsHtml = cols.length ? cols.map(col => {
      col.list.sort((a, b) => a.order - b.order);
      const headCls = col.bracket === 'lower' ? 'col-lb' : (col.bracket === 'grand_final' ? 'col-gf' : (col.bracket === 'group_final' ? 'col-gf' : ''));
      const boVal = col.list[0]?.bo || 1;
      const cardsHtml = col.list.map(m => {
        const nameA = getTeamDisplay(m.teamAId, m.sourceA || 'Chờ xác định');
        const nameB = getTeamDisplay(m.teamBId, m.sourceB || 'Chờ xác định');
        const hay = normalizeVN(`${m.id} ${nameA} ${nameB} ${m.stationId} ${m.refereeName || ''}`);
        const isHit = q && hay.includes(q);
        if (q && !isHit) return '';
        const stCls = m.status === 'live' ? 'st-live' : (m.status === 'completed' ? 'st-done' : '');
        const stTxt = m.status === 'live' ? 'LIVE' : (m.status === 'completed' ? (m.walkover ? 'W.O.' : 'XONG') : `BO${m.bo}`);
        const stBadge = m.status === 'live' ? 'badge-gold' : (m.status === 'completed' ? 'badge-pass' : 'badge-neutral');
        const clickAttr = editable ? `onclick="openMatchModal('${m.id}')"` : `onclick="openPlayerMatchDetail('${m.id}')"`;
        return `
          <div class="match-card ${stCls} ${isHit ? 'match-highlight' : ''}" ${clickAttr}>
            <div class="match-card-meta">
              <span><strong>${escHtml(m.id)}</strong>${m.stationId ? ' · ' + escHtml(m.stationId) : ''}${m.scheduledTime ? ' · ' + escHtml(m.scheduledTime) : ''}</span>
              <span class="badge ${stBadge}">${stTxt}</span>
            </div>
            ${buildTeamSlotInnerHtml(m.teamAId, m.sourceA, m.scoreA, m.winnerId && m.winnerId === m.teamAId, m.loserId && m.loserId === m.teamAId, 'A')}
            ${buildTeamSlotInnerHtml(m.teamBId, m.sourceB, m.scoreB, m.winnerId && m.winnerId === m.teamBId, m.loserId && m.loserId === m.teamBId, 'B')}
          </div>
        `;
      }).join('');
      const boSelect = editable ? `
        <select class="select-inline" style="padding:2px 6px;font-size:11px;" title="Đổi BO cho cả vòng này"
          onchange="setRoundBo('${col.bracket}',${col.roundIndex},Number(this.value))">
          ${[1, 3, 5, 7].map(b => `<option value="${b}" ${boVal === b ? 'selected' : ''}>BO${b}</option>`).join('')}
        </select>
      ` : `<span class="badge badge-neutral">BO${boVal}</span>`;
      return `
        <div class="bracket-col">
          <div class="bracket-col-head ${headCls}">
            <div class="bracket-col-title">${escHtml(col.roundName)} (${col.list.length})</div>
            ${boSelect}
          </div>
          ${cardsHtml || '<div style="padding:12px;font-size:12px;color:var(--text-muted);text-align:center;">Không khớp bộ lọc</div>'}
        </div>
      `;
    }).join('') : `<div style="padding:32px;text-align:center;color:var(--text-muted);">Chưa có trận đấu trong mục này.</div>`;

    bodyContent = `<div class="bracket-scroll"><div class="bracket-columns">${colsHtml}</div></div>`;
  }

  const legendHtml = useTree ? `
    <div class="bt-legend">
      <span><i class="bt-leg-line leg-win"></i> Thắng đi tiếp</span>
      <span><i class="bt-leg-line leg-live"></i> Đang đấu (LIVE)</span>
      <span><i class="bt-leg-line leg-def"></i> Chưa thi đấu</span>
      <span><i class="bt-leg-dot dot-win"></i> Trận nhận đội thắng</span>
      <span><i class="bt-leg-dot dot-lose"></i> Trận rớt nhánh thua</span>
      <span style="margin-left:auto;color:var(--text-muted);">Mẹo: Di chuột vào trận/đội để soi đường đi tiếp &amp; rớt nhánh · Giữ chuột kéo để cuộn</span>
    </div>
  ` : '';

  const fsBtnHtml = `<button class="btn btn-sm" id="btnBracketFullscreen" onclick="toggleBracketFullscreen()">Toàn màn hình</button>`;
  const groupsLocked = typeof isGroupsLocked === 'function' && isGroupsLocked();
  const actionButtons = editable ? `
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
      ${fsBtnHtml}
      <span class="badge ${groupsLocked ? 'badge-pass' : 'badge-gold'}" style="align-self:center;">${groupsLocked ? 'Đã chốt cứng Bảng &amp; Vị trí' : 'Đang mở khóa sửa bảng'}</span>
      <button class="btn btn-sm btn-gold" onclick="openEditGroupTeamsModal(STATE.activeGroup || 'A')">Sửa bảng đấu</button>
      <button class="btn btn-sm btn-emerald" onclick="saveAndLockGroupsRealtime()">Lưu &amp; Chốt bảng đấu (Realtime)</button>
      ${groupsLocked ? `<button class="btn btn-sm" onclick="toggleGroupsLock()">Mở khóa sửa bảng</button>` : ''}
    </div>
  ` : `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">${fsBtnHtml}<span class="badge badge-playing">4 Bảng A(${sizes.A}) · B(${sizes.B}) · C(${sizes.C}) · D(${sizes.D}) · Double Elimination</span></div>`;

  root.innerHTML = `
    <div class="card" id="bracketMainCard">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">SƠ ĐỒ NHÁNH ĐẤU 4 BẢNG A/B/C/D — ${totalTeams} ĐỘI (${allM.length} TRẬN)</h2>
        </div>
        ${actionButtons}
      </div>
      <div class="card-body">
        ${chipsHtml}
        <div id="bracketBodyHost">
          ${bodyContent}
          ${legendHtml}
        </div>
      </div>
    </div>
  `;

  root.querySelectorAll('.bracket-canvas-scroll').forEach(initBracketDragPan);
  applyResponsiveBracketZoom(root);
  updateBracketFsButtonLabel();
}

function onBracketSearchInput(val, editable = true) {
  bracketSearchQuery = val || '';
  const bodyHost = document.getElementById('bracketBodyHost');
  const root = editable ? document.getElementById('viewRoot') : document.getElementById('playerBracketHost');
  if (!bodyHost || !root) {
    if (editable) renderView(); else renderPlayerView();
    return;
  }
  const allM = Object.values(STATE.matches || {});
  let tab = STATE.activeBracketTab || 'all';
  if (!['all', 'upper', 'lower', 'grand_final', 'live'].includes(tab)) tab = 'all';
  const group = ['A', 'B', 'C', 'D'].includes(STATE.activeGroup) ? STATE.activeGroup : 'A';
  const q = normalizeVN(bracketSearchQuery);
  const groupM = allM.filter(m => m.group === group);
  const groupHasTeams = groupM.some(m => m.teamAId || m.teamBId);
  const anyBracketTeam = allM.some(m => m.teamAId || m.teamBId);
  const showEmptyNotice = (tab === 'grand_final' && !anyBracketTeam) || (tab !== 'grand_final' && tab !== 'live' && !groupHasTeams);
  if (showEmptyNotice) return;

  let html = '';
  const useTree = bracketDisplayMode === 'tree' && tab !== 'live';
  if (useTree) {
    if (tab === 'all') {
      const ubCols = groupBracketMatchesByCols(groupM.filter(m => m.bracket === 'upper' || m.bracket === 'group_final'));
      const lbCols = groupBracketMatchesByCols(groupM.filter(m => m.bracket === 'lower'));
      html =
        buildVisualTreeSection({
          title: `BẢNG ${group} — NHÁNH THẮNG (UPPER BRACKET) → CHUNG KẾT BẢNG`,
          subtitle: 'Đội thắng đi tiếp · Đội thua rớt xuống Nhánh Thua · Đội thắng Chung Kết Bảng vào Bán Kết Tổng',
          accentClass: 'bt-sec-ub',
          cols: ubCols, editable, searchQ: q, statusFilter: bracketStatusFilter, showChampion: false
        }) +
        buildVisualTreeSection({
          title: `BẢNG ${group} — NHÁNH THUA (LOWER BRACKET)`,
          subtitle: 'Cơ hội thứ hai · Đội thắng Chung kết Nhánh Thua vào Chung Kết Bảng · Thua bị loại',
          accentClass: 'bt-sec-lb',
          cols: lbCols, editable, searchQ: q, statusFilter: bracketStatusFilter, showChampion: false
        });
    } else if (tab === 'upper') {
      const ubCols = groupBracketMatchesByCols(groupM.filter(m => m.bracket === 'upper' || m.bracket === 'group_final'));
      html = buildVisualTreeSection({
        title: `BẢNG ${group} — NHÁNH THẮNG (UPPER BRACKET)`,
        subtitle: 'Đội thắng đi thẳng theo đường nối xanh · Đội thua rớt xuống nhánh thua theo mã ghi trên thẻ trận',
        accentClass: 'bt-sec-ub',
        cols: ubCols, editable, searchQ: q, statusFilter: bracketStatusFilter, showChampion: false
      });
    } else if (tab === 'lower') {
      const lbCols = groupBracketMatchesByCols(groupM.filter(m => m.bracket === 'lower'));
      html = buildVisualTreeSection({
        title: `BẢNG ${group} — NHÁNH THUA (LOWER BRACKET)`,
        subtitle: 'Các vòng lẻ ghép cặp nội bộ Nhánh Thua · Các vòng chẵn đón đội rớt từ Nhánh Thắng',
        accentClass: 'bt-sec-lb',
        cols: lbCols, editable, searchQ: q, statusFilter: bracketStatusFilter, showChampion: false
      });
    } else if (tab === 'grand_final') {
      const gOrd = { A: 1, B: 2, C: 3, D: 4 };
      const groupFinList = allM.filter(m => m.bracket === 'group_final').sort((a, b) => (gOrd[a.group] || a.order) - (gOrd[b.group] || b.order));
      const colGroupFin = { bracket: 'group_final', roundIndex: 0, roundName: 'Chung Kết 4 Bảng', list: groupFinList };
      const colSf = { bracket: 'grand_final', roundIndex: 1, roundName: 'Bán Kết Tổng', list: allM.filter(m => m.bracket === 'grand_final' && m.roundIndex === 1) };
      const colFinals = { bracket: 'grand_final', roundIndex: 2, roundName: 'Chung Kết Tổng & Tranh Hạng Ba', list: allM.filter(m => m.bracket === 'grand_final' && m.roundIndex === 2) };
      html = buildVisualTreeSection({
        title: 'VÒNG CHUNG KẾT — 4 VÔ ĐỊCH BẢNG TRANH NGÔI VÔ ĐỊCH',
        subtitle: 'Chung Kết Bảng → Bán Kết Tổng (A×B, C×D) → Chung Kết Tổng & Tranh Hạng Ba',
        accentClass: 'bt-sec-gf',
        cols: [colGroupFin, colSf, colFinals].filter(c => c.list.length),
        editable, searchQ: q, statusFilter: bracketStatusFilter, showChampion: true
      });
    }
    html += `
      <div class="bt-legend">
        <span><i class="bt-leg-line leg-win"></i> Thắng đi tiếp</span>
        <span><i class="bt-leg-line leg-live"></i> Đang đấu (LIVE)</span>
        <span><i class="bt-leg-line leg-def"></i> Chưa thi đấu</span>
        <span><i class="bt-leg-dot dot-win"></i> Trận nhận đội thắng</span>
        <span><i class="bt-leg-dot dot-lose"></i> Trận rớt nhánh thua</span>
        <span style="margin-left:auto;color:var(--text-muted);">Mẹo: Di chuột vào trận/đội để soi đường đi tiếp &amp; rớt nhánh · Giữ chuột kéo để cuộn</span>
      </div>
    `;
    bodyHost.innerHTML = html;
    bodyHost.querySelectorAll('.bracket-canvas-scroll').forEach(initBracketDragPan);
    applyResponsiveBracketZoom(root);
  } else {
    // Re-render list mode safely preserving input
    let filtered = groupM;
    if (tab === 'live') filtered = allM.filter(m => m.status === 'live' || (m.teamAId && m.teamBId && m.status !== 'completed'));
    else if (tab === 'upper') filtered = groupM.filter(m => m.bracket === 'upper' || m.bracket === 'group_final');
    else if (tab !== 'all') filtered = groupM.filter(m => m.bracket === tab);
    if (bracketStatusFilter === 'ready') filtered = filtered.filter(m => m.status === 'scheduled' && m.teamAId && m.teamBId);
    else if (bracketStatusFilter === 'live') filtered = filtered.filter(m => m.status === 'live');
    else if (bracketStatusFilter === 'completed') filtered = filtered.filter(m => m.status === 'completed');
    const cols = groupBracketMatchesByCols(filtered);
    const colsHtml = cols.length ? cols.map(col => {
      col.list.sort((a, b) => a.order - b.order);
      const headCls = col.bracket === 'lower' ? 'col-lb' : ((col.bracket === 'grand_final' || col.bracket === 'group_final') ? 'col-gf' : '');
      const boVal = col.list[0]?.bo || 1;
      const cardsHtml = col.list.map(m => {
        const nameA = getTeamDisplay(m.teamAId, m.sourceA || 'Chờ xác định');
        const nameB = getTeamDisplay(m.teamBId, m.sourceB || 'Chờ xác định');
        const hay = normalizeVN(`${m.id} ${nameA} ${nameB} ${m.stationId} ${m.refereeName || ''}`);
        const isHit = q && hay.includes(q);
        if (q && !isHit) return '';
        const stCls = m.status === 'live' ? 'st-live' : (m.status === 'completed' ? 'st-done' : '');
        const stTxt = m.status === 'live' ? 'LIVE' : (m.status === 'completed' ? (m.walkover ? 'W.O.' : 'XONG') : `BO${m.bo}`);
        const stBadge = m.status === 'live' ? 'badge-gold' : (m.status === 'completed' ? 'badge-pass' : 'badge-neutral');
        const clickAttr = editable ? `onclick="openMatchModal('${m.id}')"` : `onclick="openPlayerMatchDetail('${m.id}')"`;
        return `
          <div class="match-card ${stCls} ${isHit ? 'match-highlight' : ''}" ${clickAttr}>
            <div class="match-card-meta">
              <span><strong>${escHtml(m.id)}</strong>${m.stationId ? ' · ' + escHtml(m.stationId) : ''}${m.scheduledTime ? ' · ' + escHtml(m.scheduledTime) : ''}</span>
              <span class="badge ${stBadge}">${stTxt}</span>
            </div>
            ${buildTeamSlotInnerHtml(m.teamAId, m.sourceA, m.scoreA, m.winnerId && m.winnerId === m.teamAId, m.loserId && m.loserId === m.teamAId, 'A')}
            ${buildTeamSlotInnerHtml(m.teamBId, m.sourceB, m.scoreB, m.winnerId && m.winnerId === m.teamBId, m.loserId && m.loserId === m.teamBId, 'B')}
          </div>
        `;
      }).join('');
      const boSelect = editable ? `
        <select class="select-inline" style="padding:2px 6px;font-size:11px;" title="Đổi BO cho cả vòng này"
          onchange="setRoundBo('${col.bracket}',${col.roundIndex},Number(this.value))">
          ${[1, 3, 5, 7].map(b => `<option value="${b}" ${boVal === b ? 'selected' : ''}>BO${b}</option>`).join('')}
        </select>
      ` : `<span class="badge badge-neutral">BO${boVal}</span>`;
      return `
        <div class="bracket-col">
          <div class="bracket-col-head ${headCls}">
            <div class="bracket-col-title">${escHtml(col.roundName)} (${col.list.length})</div>
            ${boSelect}
          </div>
          ${cardsHtml || '<div style="padding:12px;font-size:12px;color:var(--text-muted);text-align:center;">Không khớp bộ lọc</div>'}
        </div>
      `;
    }).join('') : `<div style="padding:32px;text-align:center;color:var(--text-muted);">Chưa có trận đấu trong mục này.</div>`;
    bodyHost.innerHTML = `<div class="bracket-scroll"><div class="bracket-columns">${colsHtml}</div></div>`;
  }
}

function setRoundBo(bracket, roundIndex, bo) {
  if (!requirePinUnlocked()) { renderView(); return; }
  pushUndoSnapshot();
  Object.values(STATE.matches).forEach(m => {
    if (m.bracket === bracket && m.roundIndex === roundIndex) {
      m.bo = bo;
      recalculateMatchAndPropagate(m.id);
    }
  });
  addAudit('CONFIG', `Đổi thể thức ${bracket} vòng ${roundIndex} -> BO${bo}`);
  saveState();
  renderAll();
  showToast(`Đã đổi cả vòng sang BO${bo}.`, 'success');
}

function buildGroupBuckets() {
  const groups = ['A', 'B', 'C', 'D'];
  const sizes = getActiveGroupSizes();
  const buckets = {};
  groups.forEach(g => { buckets[g] = new Array(sizes[g] || 16).fill(null); });

  const allSorted = Object.values(STATE.teams || {}).sort((a, b) => (a.seed || 99) - (b.seed || 99));
  groups.forEach(g => {
    const cap = sizes[g] || 16;
    const usedPos = new Set();
    allSorted
      .filter(t => t.group === g)
      .forEach(t => {
        const p = Number(t.groupPos) || 0;
        if (p >= 1 && p <= cap && !usedPos.has(p)) {
          usedPos.add(p);
          buckets[g][p - 1] = t.id;
        }
      });
  });

  return buckets;
}

function applySingleGroupIntoBracket(groupCode, orderedTeamIds) {
  const groups = ['A', 'B', 'C', 'D'];
  const groupIdx = groups.indexOf(groupCode);
  if (groupIdx < 0) return false;
  const sizes = getActiveGroupSizes();
  const cap = sizes[groupCode] || 16;
  const sparseIds = new Array(cap).fill(null);
  const placedSet = new Set();
  for (let i = 0; i < cap; i++) {
    const tid = (orderedTeamIds || [])[i];
    if (tid && STATE.teams?.[tid] && !placedSet.has(tid)) {
      sparseIds[i] = tid;
      placedSet.add(tid);
    }
  }

  // Update group & groupPos only for teams placed into sparseIds; clear groupPos for unplaced
  Object.values(STATE.teams || {}).forEach(t => {
    if (t.group === groupCode && !placedSet.has(t.id)) {
      t.groupPos = 0;
    }
  });
  sparseIds.forEach((tid, idx) => {
    if (tid && STATE.teams?.[tid]) {
      STATE.teams[tid].group = groupCode;
      STATE.teams[tid].groupPos = idx + 1;
    }
  });

  // Free any stations assigned to matches in this group or downstream finals
  const prefix = `${groupCode}-`;
  const finalIds = new Set([groupIdx < 2 ? 'SF1' : 'SF2', 'F3', 'GF']);
  (STATE.stations || []).forEach(s => {
    if (s.matchId && (s.matchId.startsWith(prefix) || finalIds.has(s.matchId))) {
      s.matchId = null;
    }
  });

  // Remove old matches of this group and regenerate from sparseIds preserving slot indices 1..cap
  Object.keys(STATE.matches || {}).forEach(mid => {
    if (mid.startsWith(prefix)) delete STATE.matches[mid];
  });
  const sub = generateSingleGroupDoubleElim(groupCode, sparseIds, groupIdx, cap);
  Object.assign(STATE.matches, sub);

  // Clear downstream Grand Final chain linked to this group
  const sfId = groupIdx < 2 ? 'SF1' : 'SF2';
  const sfSlot = groupIdx % 2 === 0 ? 'teamAId' : 'teamBId';
  if (STATE.matches[sfId]) {
    STATE.matches[sfId][sfSlot] = null;
    recalculateMatchAndPropagate(sfId);
  }
  ['F3', 'GF'].forEach(fid => {
    const fm = STATE.matches[fid];
    if (!fm) return;
    fm.winnerId = null;
    fm.loserId = null;
    fm.walkover = false;
    fm.status = 'scheduled';
    fm.scoreA = 0;
    fm.scoreB = 0;
    (fm.games || []).forEach(gm => { gm.winnerTeamId = null; });
  });

  STATE.activeGroup = groupCode;
  STATE.activeBracketTab = 'all';
  if (STATE.ledScene) {
    STATE.ledScene.group = groupCode;
    if (!STATE.matches[STATE.ledScene.matchId]) {
      STATE.ledScene.matchId = STATE.matches[`${groupCode}-UB1-01`] ? `${groupCode}-UB1-01` : `${groupCode}-GF`;
    }
  }
  return true;
}

function rebuildBracketFromGroups() {
  if (!requirePinUnlocked()) return;
  const groups = ['A', 'B', 'C', 'D'];
  const sizes = getActiveGroupSizes();
  const buckets = buildGroupBuckets();
  const counts = {
    A: buckets.A.filter(Boolean).length,
    B: buckets.B.filter(Boolean).length,
    C: buckets.C.filter(Boolean).length,
    D: buckets.D.filter(Boolean).length
  };
  const totalPlaced = counts.A + counts.B + counts.C + counts.D;
  const n = Object.keys(STATE.teams).length;
  if (totalPlaced === 0) {
    if (!confirm('Hiện CHƯA CÓ đội nào được gán Bảng & Vị trí. Bạn có muốn đặt nhánh đấu về trạng thái TRỐNG (chưa gắn đội) không?\n(Mẹo: Dùng "Bốc thăm 2 lần & Xếp vị trí" để chia bảng và xếp đội vào nhánh).')) return;
  } else {
    if (!confirm(`Cập nhật nhánh đấu theo các đội ĐÃ GÁN BẢNG & VỊ TRÍ?\nBảng A: ${counts.A}/${sizes.A} · B: ${counts.B}/${sizes.B} · C: ${counts.C}/${sizes.C} · D: ${counts.D}/${sizes.D}\n(Đội chưa gán bảng hoặc chưa có vị trí sẽ KHÔNG bị tự đưa vào nhánh).`)) return;
  }
  pushUndoSnapshot();
  if (n === 58 || n === 59 || n === 64) {
    STATE.matches = generate4GroupDoubleElim(buckets, sizes);
  } else {
    const orderedIds = Object.values(STATE.teams)
      .filter(t => Number(t.groupPos) >= 1)
      .sort((a, b) => (Number(a.groupPos) || 999) - (Number(b.groupPos) || 999))
      .map(t => t.id);
    STATE.matches = generateDoubleEliminationBracket(orderedIds);
  }
  STATE.stations.forEach(s => { s.matchId = null; });
  STATE.activeGroup = STATE.activeGroup || 'A';
  STATE.activeBracketTab = 'all';
  STATE.ledScene.matchId = STATE.matches['A-UB1-01'] ? 'A-UB1-01' : (Object.keys(STATE.matches)[0] || 'GF');
  addAudit('BRACKET', `Cập nhật nhánh 4 Bảng từ vị trí đã gán (${totalPlaced}/${n} đội đã xếp vị trí).`);
  saveState();
  renderAll();
  showToast(totalPlaced ? `Đã đưa ${totalPlaced} đội có vị trí vào nhánh đấu.` : 'Đã đặt nhánh đấu về trạng thái trống chưa gán đội.', totalPlaced ? 'success' : 'info');
}

function randomDrawGroupsAndRebuild() {
  if (!requirePinUnlocked()) return;
  const n = Object.keys(STATE.teams || {}).length;
  const sizes = getActiveGroupSizes();
  if (!confirm(`Bốc thăm ngẫu nhiên ${n} đội vào 4 Bảng (A:${sizes.A} · B:${sizes.B} · C:${sizes.C} · D:${sizes.D}) và TẠO LẠI toàn bộ nhánh đấu?\n(Mẹo: dùng "Bốc thăm 2 lần & Xếp vị trí" nếu muốn bốc chia bảng trước rồi xáo trộn vị trí sau).`)) return;
  pushUndoSnapshot();

  const ids = Object.keys(STATE.teams);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  ids.forEach((tid, idx) => { STATE.teams[tid].seed = idx + 1; });

  if (n === 58 || n === 59 || n === 64) {
    const buckets = { A: [], B: [], C: [], D: [] };
    let cursor = 0;
    ['A', 'B', 'C', 'D'].forEach(g => {
      const slice = ids.slice(cursor, cursor + (sizes[g] || 0));
      slice.forEach((tid, posIdx) => {
        STATE.teams[tid].group = g;
        STATE.teams[tid].groupPos = posIdx + 1;
      });
      buckets[g] = slice;
      cursor += sizes[g] || 0;
    });
    STATE.matches = generate4GroupDoubleElim(buckets, sizes);
  } else {
    STATE.matches = generateDoubleEliminationBracket(ids);
  }

  STATE.stations.forEach(s => { s.matchId = null; });
  STATE.activeGroup = 'A';
  STATE.activeBracketTab = 'all';
  STATE.ledScene.matchId = STATE.matches['A-UB1-01'] ? 'A-UB1-01' : (Object.keys(STATE.matches)[0] || 'GF');
  addAudit('BRACKET', `Bốc thăm ngẫu nhiên chia 4 Bảng (${n} Đội, ${Object.keys(STATE.matches).length} trận).`);
  saveState();
  renderAll();
  showToast(`Đã bốc thăm ngẫu nhiên ${n} đội vào 4 bảng thành công.`, 'success');
}

/* ==================== MATCH CONTROL & GLOBAL BAN/PICK MODAL ==================== */
function openMatchModal(matchId, gameIdx = 0) {
  const m = STATE.matches?.[matchId];
  if (!m) return;
  activeMatchModalId = matchId;
  ensureMatchGamesLength(m);
  activeMatchGameIdx = Math.min(gameIdx, m.bo - 1);
  renderMatchModalBody();
  openModal('modalMatchControl');
}

function renderMatchModalBody() {
  const m = STATE.matches?.[activeMatchModalId];
  if (!m) return;
  ensureMatchGamesLength(m);
  const gIdx = activeMatchGameIdx;
  const g = m.games[gIdx];
  const gbp = getGlobalBanPickState(m, gIdx);

  const teamOptions = ['<option value="">-- Chưa xác định --</option>']
    .concat(Object.values(STATE.teams).map(t => `<option value="${t.id}">${escHtml(getTeamDisplay(t.id))}</option>`))
    .join('');

  const stationOpts = ['<option value="">-- Chưa phân bàn --</option>']
    .concat((STATE.stations || []).map(s => `<option value="${s.id}" ${m.stationId === s.id ? 'selected' : ''}>${escHtml(s.name)} (${escHtml(s.zone)})</option>`))
    .join('');

  const mvpCandidates = [];
  [m.teamAId, m.teamBId].forEach(tid => {
    const t = STATE.teams[tid];
    if (!t) return;
    (t.members || []).filter(mem => mem.name).forEach(mem => {
      mvpCandidates.push(`${mem.name} (${t.tag || t.name})`);
    });
  });

  const gameTabs = m.games.map((gm, i) => {
    const wTag = gm.winnerTeamId ? (gm.winnerTeamId === m.teamAId ? ' · A Thắng' : ' · B Thắng') : '';
    return `<button class="subtab-chip ${i === gIdx ? 'active' : ''}" onclick="activeMatchGameIdx=${i};renderMatchModalBody();">Ván ${i + 1}${wTag}</button>`;
  }).join('');

  const buildUsedChips = (usedMap, teamLabel) => {
    const entries = Object.entries(usedMap);
    if (!entries.length) return `<span style="font-size:11.5px;color:var(--text-dim);">Chưa dùng tướng nào ở các ván trước</span>`;
    return entries.map(([h, gn]) => `<span class="hero-chip chip-used">${escHtml(h)} (V${gn})</span>`).join('');
  };

  const buildHeroPicker = (side, kind, list, usedMap, conflictList) => {
    const maxLen = kind === 'bans' ? 4 : 5;
    const conflictSet = new Set((conflictList || []).map(x => x.hero));
    const chips = (list || []).map((h, i) => {
      const isDup = kind === 'picks' && conflictSet.has(h);
      const cls = kind === 'bans' ? 'chip-ban' : (isDup ? 'chip-dup' : '');
      return `<span class="hero-chip ${cls}">${escHtml(h)}${isDup ? ' [TRÙNG GBP!]' : ''}<button type="button" onclick="removeHeroDraft('${side}','${kind}',${i})">x</button></span>`;
    }).join('');

    const dlId = `dl-${side}-${kind}`;
    return `
      <div style="margin-top:8px;">
        <div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">
          ${kind === 'bans' ? `Cấm (${list.length}/${maxLen})` : `Chọn tướng (${list.length}/${maxLen})`}
        </div>
        <div class="hero-chip-list">${chips || '<span style="font-size:11.5px;color:var(--text-dim);">Chưa chọn</span>'}</div>
        ${list.length < maxLen ? `
          <div style="display:flex;gap:6px;margin-top:6px;">
            <input type="text" id="inp-${side}-${kind}" list="${dlId}" class="input-inline" style="flex:1;"
              placeholder="Gõ tên tướng (VD: Florentino, Nakroth, Hayate)..."
              onkeydown="if(event.key==='Enter'){event.preventDefault();addHeroDraft('${side}','${kind}');}">
            <datalist id="${dlId}">
              ${AOV_HEROES.map(h => `<option value="${escHtml(h)}">${usedMap[h] && kind === 'picks' ? `${h} [ĐÃ DÙNG V${usedMap[h]}]` : h}</option>`).join('')}
            </datalist>
            <button type="button" class="btn btn-xs btn-cyan" onclick="addHeroDraft('${side}','${kind}')">Thêm</button>
          </div>
        ` : ''}
      </div>
    `;
  };

  const conflictBanner = gbp.hasConflict ? `
    <div class="alert-banner alert-danger" style="margin-top:10px;">
      <strong>CẢNH BÁO VI PHẠM LUẬT GLOBAL BAN/PICK (CHỌN TRÙNG TƯỚNG):</strong>
      ${gbp.conflictsA.map(c => `Đội A trùng <strong>${escHtml(c.hero)}</strong> (đã dùng Ván ${c.prevGame})`).join(' | ')}
      ${gbp.conflictsB.map(c => ` Đội B trùng <strong>${escHtml(c.hero)}</strong> (đã dùng Ván ${c.prevGame})`).join(' | ')}
    </div>
  ` : (gbp.freeDecider ? `<div class="alert-banner alert-gold" style="margin-top:10px;"><strong>Ván quyết định (Ván ${gIdx + 1}):</strong> Đang bật chế độ Chọn Tự Do (mở khóa toàn bộ tướng đã dùng).</div>` : '');

  const buildSideRosterPreview = (teamId, sideLabel, sideColor) => {
    const t = teamId ? STATE.teams?.[teamId] : null;
    if (!t) return `<div style="padding:10px;font-size:12px;color:var(--text-muted);background:var(--bg-card);border:1px solid var(--border);border-radius:5px;">${sideLabel}: Chưa xác định đội</div>`;
    const ck = getTeamCheckinCounts(t.id);
    const rows = (t.members || []).map((mem, mIdx) => {
      const ckMeta = getMemberCheckinMeta(mem.status);
      const sp = (mem.lop || mem.khoa) ? { lop: mem.lop || '', khoa: mem.khoa || '' } : splitClassAndFaculty(mem.className, t.faculty);
      return `
        <tr>
          <td class="text-left" style="font-weight:700;font-size:11.5px;">${escHtml(mem.name || '—')}</td>
          <td class="text-left" style="font-size:11px;color:var(--accent);font-weight:600;">${escHtml(mem.ign || '—')}</td>
          <td style="font-family:var(--font-mono);font-size:10.5px;">${escHtml(mem.uid || '—')}</td>
          <td style="font-family:var(--font-mono);font-size:11px;">${escHtml(mem.studentId || '—')}</td>
          <td class="text-left" style="font-size:11px;">${escHtml(sp.lop || '—')}</td>
          <td class="text-left" style="font-size:11px;color:var(--text-secondary);">${escHtml(sp.khoa || '—')}</td>
          <td>
            <button type="button" class="badge ${ckMeta.badgeCls}" style="cursor:pointer;font-size:10px;" title="Bấm để chuyển nhanh Đã check-in / Chưa"
              onclick="updateMemberCheckinDirect('${t.id}',${mIdx},'${mem.status === 'checked_in' ? 'pending' : 'checked_in'}');renderMatchModalBody();">
              ${ckMeta.label}
            </button>
          </td>
        </tr>
      `;
    }).join('');
    return `
      <div style="background:var(--bg-card);border:1px solid var(--border);border-top:3px solid ${sideColor};border-radius:5px;padding:8px 10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;">
          <strong style="font-size:12px;">${sideLabel}: ${escHtml(getTeamDisplay(t.id))} (${(t.members || []).length} TV)</strong>
          <span class="badge ${ck.ready ? 'badge-pass' : 'badge-pending'}">Check-in ${ck.checkedIn}/5</span>
        </div>
        <div class="table-wrap">
          <table class="esports-table" style="font-size:11.5px;">
            <thead><tr><th class="text-left">Họ và tên</th><th class="text-left">Ingame</th><th>UID</th><th>Mã SV</th><th class="text-left">Lớp</th><th class="text-left">Khoa</th><th>Check-in</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `;
  };

  document.getElementById('matchModalTitle').textContent = `${m.id} — ${m.roundName} (BO${m.bo})`;
  document.getElementById('matchModalBody').innerHTML = `
    <!-- Match Top Header & Room Controls -->
    <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;padding:12px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;margin-bottom:12px;">
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--blue-side);text-transform:uppercase;display:block;margin-bottom:3px;">Đội A (Hạt giống trên)</label>
        <select class="select-inline" style="width:100%;" onchange="updateMatchField('teamAId',this.value)">
          ${teamOptions.replace(`value="${m.teamAId}"`, `value="${m.teamAId}" selected`)}
        </select>
      </div>
      <div style="text-align:center;padding:0 10px;">
        <div style="font-family:var(--font-mono);font-size:28px;font-weight:900;color:var(--gold-bright);">${m.scoreA} - ${m.scoreB}</div>
        <div style="font-size:11px;color:var(--text-muted);">BO${m.bo}</div>
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--red-side);text-transform:uppercase;display:block;margin-bottom:3px;">Đội B (Hạt giống dưới)</label>
        <select class="select-inline" style="width:100%;" onchange="updateMatchField('teamBId',this.value)">
          ${teamOptions.replace(`value="${m.teamBId}"`, `value="${m.teamBId}" selected`)}
        </select>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin-bottom:12px;">
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Thể thức (BO)</label>
        <select class="select-inline" style="width:100%;" onchange="updateMatchField('bo',Number(this.value))">
          ${[1, 3, 5, 7].map(b => `<option value="${b}" ${m.bo === b ? 'selected' : ''}>BO${b} (Chạm ${Math.floor(b / 2) + 1})</option>`).join('')}
        </select>
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Trạng thái trận</label>
        <select class="select-inline" style="width:100%;" onchange="updateMatchField('status',this.value)">
          <option value="scheduled" ${m.status === 'scheduled' ? 'selected' : ''}>Chưa đấu</option>
          <option value="live" ${m.status === 'live' ? 'selected' : ''}>Đang thi đấu (LIVE)</option>
          <option value="completed" ${m.status === 'completed' ? 'selected' : ''}>Đã kết thúc</option>
        </select>
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Bàn thi đấu 5v5</label>
        <select class="select-inline" style="width:100%;" onchange="assignMatchStation('${m.id}',this.value)">${stationOpts}</select>
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Mã phòng (Room ID)</label>
        <input type="text" class="input-inline" style="width:100%;" value="${escHtml(m.roomId || '')}" oninput="updateMatchField('roomId',this.value,true)">
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Mật khẩu phòng</label>
        <input type="text" class="input-inline" style="width:100%;" value="${escHtml(m.roomPass || '')}" oninput="updateMatchField('roomPass',this.value,true)">
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Giờ thi đấu</label>
        <input type="text" class="input-inline" style="width:100%;" placeholder="VD: 09:15" value="${escHtml(m.scheduledTime || '')}" oninput="updateMatchField('scheduledTime',this.value,true)">
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Trọng tài phụ trách</label>
        <input type="text" list="refereeNamesList" class="input-inline" style="width:100%;" placeholder="Chọn hoặc nhập tên TT..." value="${escHtml(m.refereeName || '')}" oninput="updateMatchField('refereeName',this.value,true)">
        <datalist id="refereeNamesList">
          ${(STATE.referees || []).map(r => `<option value="${escHtml(r.name)}">`).join('')}
        </datalist>
      </div>
    </div>

    <!-- Pause Counter & Quick Match Actions -->
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:14px;padding:8px 10px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;">
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button class="btn btn-xs btn-gold" onclick="openLedDirect('matchup','${m.id}')">Chiếu trận lên LED</button>
        <button class="btn btn-xs btn-cyan" onclick="copyMatchRoomAnnouncement('${m.id}')">Copy mời phòng</button>
        <button class="btn btn-xs" onclick="printMatchSheet('${m.id}')">In phiếu trận đấu</button>
        <button class="btn btn-xs btn-emerald" onclick="triggerMatchWalkover('${m.id}','A')" ${m.teamAId ? '' : 'disabled'}>Xử W.O. Đội A</button>
        <button class="btn btn-xs btn-emerald" onclick="triggerMatchWalkover('${m.id}','B')" ${m.teamBId ? '' : 'disabled'}>Xử W.O. Đội B</button>
        <button class="btn btn-xs btn-red" onclick="openDisputeModal('${m.id}')">Lập khiếu nại</button>
      </div>
      <div style="display:flex;gap:10px;align-items:center;font-size:11.5px;font-family:var(--font-mono);">
        <span>Pause A: <strong style="color:${(m.pauseCountA || 0) >= (STATE.settings.maxPausesPerTeam || 2) ? 'var(--red)' : 'var(--accent)'};">${m.pauseCountA || 0}/${STATE.settings.maxPausesPerTeam || 2}</strong>
          <button class="btn btn-xs" style="padding:1px 6px;" onclick="adjustMatchPause('${m.id}','A',1)">+</button>
          <button class="btn btn-xs" style="padding:1px 6px;" onclick="adjustMatchPause('${m.id}','A',-1)">-</button>
        </span>
        <span>Pause B: <strong style="color:${(m.pauseCountB || 0) >= (STATE.settings.maxPausesPerTeam || 2) ? 'var(--red)' : 'var(--accent)'};">${m.pauseCountB || 0}/${STATE.settings.maxPausesPerTeam || 2}</strong>
          <button class="btn btn-xs" style="padding:1px 6px;" onclick="adjustMatchPause('${m.id}','B',1)">+</button>
          <button class="btn btn-xs" style="padding:1px 6px;" onclick="adjustMatchPause('${m.id}','B',-1)">-</button>
        </span>
      </div>
    </div>

    <!-- Collapsible Side-by-Side Roster Verification (5 Main + Subs · MSV · Ingame · UID) -->
    <details style="margin-bottom:14px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;padding:8px 10px;">
      <summary style="cursor:pointer;font-size:12px;font-weight:800;color:var(--accent);text-transform:uppercase;">
        Đối chiếu Danh sách Thành viên 2 Đội (Họ và tên · Mã SV · Lớp · Khoa · Check-in nhanh)
      </summary>
      <div class="draft-grid" style="margin-top:10px;">
        ${buildSideRosterPreview(m.teamAId, 'Đội A', 'var(--blue-side)')}
        ${buildSideRosterPreview(m.teamBId, 'Đội B', 'var(--red-side)')}
      </div>
    </details>

    <!-- Per-Game Tabs + Result + Global Ban/Pick + Proof Screenshot -->
    <div style="border-top:1px solid var(--border);padding-top:12px;">
      <div class="chip-bar" style="margin-bottom:10px;">${gameTabs}</div>

      <div style="display:grid;grid-template-columns:1.3fr 1fr 130px 120px;gap:10px;align-items:end;margin-bottom:10px;">
        <div>
          <label style="font-size:11px;font-weight:700;color:var(--gold);text-transform:uppercase;display:block;margin-bottom:4px;">Đội thắng Ván ${gIdx + 1}</label>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-sm ${g.winnerTeamId && g.winnerTeamId === m.teamAId ? 'btn-emerald' : ''}" onclick="setGameWinner(${gIdx},'A')" ${m.teamAId ? '' : 'disabled'}>
              Thắng: ${escHtml(getTeamDisplay(m.teamAId, 'Đội A'))}
            </button>
            <button class="btn btn-sm ${g.winnerTeamId && g.winnerTeamId === m.teamBId ? 'btn-emerald' : ''}" onclick="setGameWinner(${gIdx},'B')" ${m.teamBId ? '' : 'disabled'}>
              Thắng: ${escHtml(getTeamDisplay(m.teamBId, 'Đội B'))}
            </button>
            ${g.winnerTeamId ? `<button class="btn btn-sm btn-red" onclick="setGameWinner(${gIdx},'')">Xóa KQ</button>` : ''}
          </div>
        </div>
        <div>
          <label style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;display:block;margin-bottom:4px;">MVP Ván ${gIdx + 1}</label>
          <input type="text" list="mvpCandidatesList" class="input-inline" style="width:100%;"
            value="${escHtml(g.mvpPlayer || '')}" placeholder="Nhập hoặc chọn MVP ván đấu..."
            onchange="updateGameField(${gIdx},'mvpPlayer',this.value)">
          <datalist id="mvpCandidatesList">
            ${mvpCandidates.map(c => `<option value="${escHtml(c)}">`).join('')}
          </datalist>
        </div>
        <div>
          <label style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;display:block;margin-bottom:4px;">Mạng hạ gục (A - B)</label>
          <div style="display:flex;align-items:center;gap:4px;">
            <input type="number" min="0" class="input-inline" style="width:54px;text-align:center;" value="${escHtml(g.killsA ?? '')}" placeholder="0" onchange="updateGameField(${gIdx},'killsA',this.value)">
            <span>-</span>
            <input type="number" min="0" class="input-inline" style="width:54px;text-align:center;" value="${escHtml(g.killsB ?? '')}" placeholder="0" onchange="updateGameField(${gIdx},'killsB',this.value)">
          </div>
        </div>
        <div>
          <label style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;display:block;margin-bottom:4px;">Thời lượng</label>
          <input type="text" class="input-inline" style="width:100%;" value="${escHtml(g.duration || '')}" placeholder="VD: 14:25"
            onchange="updateGameField(${gIdx},'duration',this.value)">
        </div>
      </div>

      ${conflictBanner}

      <!-- Global Ban/Pick Panels for Team A & Team B -->
      <div class="draft-grid" style="margin-top:10px;">
        <div class="draft-side-card side-blue">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${escHtml(getTeamDisplay(m.teamAId, 'Đội A'))}</strong>
            <span class="badge ${g.blueTeamId === m.teamAId ? 'badge-blue' : 'badge-red'}">${g.blueTeamId === m.teamAId ? 'BÊN XANH' : 'BÊN ĐỎ'}</span>
          </div>
          <div style="margin-top:6px;font-size:11px;color:var(--amber);font-weight:700;">Tướng đã dùng ở ván trước (Global Ban/Pick):</div>
          <div class="hero-chip-list">${buildUsedChips(gbp.usedByA, 'A')}</div>
          ${buildHeroPicker('A', 'bans', g.bansA || [], gbp.usedByA, [])}
          ${buildHeroPicker('A', 'picks', g.picksA || [], gbp.usedByA, gbp.conflictsA)}
        </div>

        <div class="draft-side-card side-red">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${escHtml(getTeamDisplay(m.teamBId, 'Đội B'))}</strong>
            <div style="display:flex;gap:6px;align-items:center;">
              <span class="badge ${g.blueTeamId === m.teamBId ? 'badge-blue' : 'badge-red'}">${g.blueTeamId === m.teamBId ? 'BÊN XANH' : 'BÊN ĐỎ'}</span>
              <button type="button" class="btn btn-xs" onclick="swapGameSides(${gIdx})">Đổi bên</button>
            </div>
          </div>
          <div style="margin-top:6px;font-size:11px;color:var(--amber);font-weight:700;">Tướng đã dùng ở ván trước (Global Ban/Pick):</div>
          <div class="hero-chip-list">${buildUsedChips(gbp.usedByB, 'B')}</div>
          ${buildHeroPicker('B', 'bans', g.bansB || [], gbp.usedByB, [])}
          ${buildHeroPicker('B', 'picks', g.picksB || [], gbp.usedByB, gbp.conflictsB)}
        </div>
      </div>

      <!-- End-Game Match Proof Screenshot -->
      <div style="margin-top:12px;padding:10px 12px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <strong style="font-size:12px;text-transform:uppercase;color:var(--accent);">Ảnh chụp màn hình tổng kết Ván ${gIdx + 1} (Lưu Google Drive)</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <input type="file" id="matchProofFileInput" accept="image/*" style="display:none"
              onchange="if(this.files[0]) uploadGameProof('${m.id}',${gIdx},this.files[0]); this.value='';">
            <button class="btn btn-xs btn-cyan" onclick="document.getElementById('matchProofFileInput').click()">${g.proofUrl ? 'Đổi ảnh' : 'Tải ảnh (hoặc Ctrl+V)'}</button>
            ${g.proofDriveUrl ? `<a class="btn btn-xs btn-gold" href="${escHtml(g.proofDriveUrl)}" target="_blank" rel="noopener">Mở trên Drive</a>` : ''}
            ${g.proofUrl ? `<button class="btn btn-xs btn-red" onclick="deleteGameProof('${m.id}',${gIdx})">Xóa ảnh</button>` : ''}
          </div>
        </div>
        ${g.proofUrl
          ? `<div style="text-align:center;background:#050912;padding:6px;border-radius:4px;"><img src="${g.proofUrl}" alt="Ảnh tổng kết Ván ${gIdx + 1}" style="max-width:100%;max-height:240px;border-radius:4px;cursor:zoom-in;" onclick="openLightboxImage('${escHtml(g.proofUrl)}','${escHtml(m.id)} — Ván ${gIdx + 1}')"></div>`
          : `<div style="font-size:12px;color:var(--text-muted);text-align:center;padding:14px;border:1px dashed var(--border);border-radius:4px;">Chưa có ảnh tổng kết Ván ${gIdx + 1}. Nhấn nút "Tải ảnh" hoặc nhấn <strong>Ctrl+V</strong> để dán trực tiếp.</div>`
        }
      </div>

      <div style="margin-top:10px;">
        <label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px;">Ghi chú trận đấu (Trọng tài)</label>
        <input type="text" class="input-inline" style="width:100%;" value="${escHtml(m.note || '')}" placeholder="Ghi chú sự cố mạng, đổi dự bị, xử thua W.O., biên bản..." oninput="updateMatchField('note',this.value,true)">
      </div>
    </div>
  `;
}

function triggerMatchWalkover(matchId, side) {
  if (!requirePinUnlocked()) return;
  const m = STATE.matches?.[matchId];
  if (!m) return;
  const winId = side === 'A' ? m.teamAId : m.teamBId;
  if (!winId) return;
  if (!confirm(`Xác nhận xử thắng W.O. (Walkover) trận ${m.id} cho ${getTeamDisplay(winId)}?`)) return;
  pushUndoSnapshot();
  applyMatchWalkover(matchId, side);
  addAudit('SCORE', `Xử thắng W.O. trận ${m.id} cho ${getTeamDisplay(winId)} (${m.scoreA}-${m.scoreB})`);
  saveState();
  renderMatchModalBody();
  renderAll();
  showToast(`Đã xử thắng W.O. cho ${getTeamDisplay(winId)}.`, 'warn');
}

function adjustMatchPause(matchId, side, delta) {
  if (!requirePinUnlocked()) return;
  const m = STATE.matches?.[matchId];
  if (!m) return;
  const key = side === 'A' ? 'pauseCountA' : 'pauseCountB';
  m[key] = Math.max(0, (Number(m[key]) || 0) + delta);
  const limit = STATE.settings.maxPausesPerTeam || 2;
  if (m[key] > limit) {
    showToast(`Cảnh báo: Đội ${side} đã vượt quá ${limit} lượt Pause cho phép!`, 'error');
  }
  saveState();
  renderMatchModalBody();
}

function updateMatchField(field, val, silentRender = false) {
  if (!requirePinUnlocked()) { renderMatchModalBody(); return; }
  const m = STATE.matches?.[activeMatchModalId];
  if (!m) return;
  if (!silentRender) pushUndoSnapshot();
  m[field] = val || null;
  if (field === 'bo' || field === 'teamAId' || field === 'teamBId') {
    recalculateMatchAndPropagate(m.id);
  }
  saveState();
  if (!silentRender) {
    renderMatchModalBody();
    renderAll();
  }
}

function assignMatchStation(matchId, stationId) {
  if (!requirePinUnlocked()) return;
  const m = STATE.matches?.[matchId];
  if (!m) return;
  pushUndoSnapshot();
  (STATE.stations || []).forEach(s => { if (s.matchId === matchId) s.matchId = null; });
  m.stationId = stationId || '';
  if (stationId) {
    const st = STATE.stations.find(s => s.id === stationId);
    if (st) st.matchId = matchId;
  }
  saveState();
  renderMatchModalBody();
  renderAll();
}

function setGameWinner(gameIdx, side) {
  if (!requirePinUnlocked()) return;
  const m = STATE.matches?.[activeMatchModalId];
  if (!m) return;
  pushUndoSnapshot();
  ensureMatchGamesLength(m);
  m.games[gameIdx].winnerTeamId = side === 'A' ? m.teamAId : (side === 'B' ? m.teamBId : null);
  recalculateMatchAndPropagate(m.id);
  addAudit('SCORE', `${m.id} Ván ${gameIdx + 1} -> ${side ? 'Đội ' + side + ' thắng' : 'Xóa KQ'} (Tỷ số ${m.scoreA}-${m.scoreB})`);
  saveState();
  renderMatchModalBody();
  renderAll();
}

function updateGameField(gameIdx, field, val) {
  if (!requirePinUnlocked()) return;
  const m = STATE.matches?.[activeMatchModalId];
  if (!m) return;
  ensureMatchGamesLength(m);
  m.games[gameIdx][field] = val;
  saveState();
  renderAll();
}

function swapGameSides(gameIdx) {
  if (!requirePinUnlocked()) return;
  const m = STATE.matches?.[activeMatchModalId];
  if (!m) return;
  const g = m.games[gameIdx];
  const tmp = g.blueTeamId;
  g.blueTeamId = g.redTeamId;
  g.redTeamId = tmp;
  saveState();
  renderMatchModalBody();
}

function addHeroDraft(side, kind) {
  if (!requirePinUnlocked()) return;
  const m = STATE.matches?.[activeMatchModalId];
  if (!m) return;
  const inp = document.getElementById(`inp-${side}-${kind}`);
  const val = (inp?.value || '').trim();
  if (!val) return;
  const g = m.games[activeMatchGameIdx];
  const key = `${kind}${side}`;
  if (!Array.isArray(g[key])) g[key] = [];
  if (g[key].includes(val)) { showToast(`${val} đã có trong danh sách này.`, 'warn'); return; }
  g[key].push(val);
  saveState();
  renderMatchModalBody();
}

function removeHeroDraft(side, kind, idx) {
  if (!requirePinUnlocked()) return;
  const m = STATE.matches?.[activeMatchModalId];
  if (!m) return;
  const key = `${kind}${side}`;
  m.games[activeMatchGameIdx][key].splice(idx, 1);
  saveState();
  renderMatchModalBody();
}

async function uploadGameProof(matchId, gameIdx, fileOrDataUrl) {
  if (!requirePinUnlocked()) return;
  const m = STATE.matches?.[matchId];
  if (!m) return;
  try {
    const compressed = await compressImageFile(fileOrDataUrl, 1280, 0.8);
    const g = m.games[gameIdx];
    const oldFileId = g.proofFileId;
    let finalUrl = compressed, driveUrl = null, fileId = null, storage = 'local';

    if (getDriveScriptUrl()) {
      showToast(`Đang tải ảnh ${m.id} Ván ${gameIdx + 1} lên Google Drive...`, 'info');
      const prefix = `${m.id}_Van${gameIdx + 1}`;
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
    addAudit('PROOF', `Tải ảnh tổng kết ${m.id} Ván ${gameIdx + 1}${storage === 'drive' ? ' [Google Drive]' : ''}`);
    saveState();
    renderMatchModalBody();
    renderAll();
    showToast(`Đã lưu ảnh tổng kết ${m.id} — Ván ${gameIdx + 1}.`, 'success');
  } catch (err) {
    showToast('Lỗi lưu ảnh: ' + err.message, 'error');
  }
}

function deleteGameProof(matchId, gameIdx) {
  if (!requirePinUnlocked()) return;
  const m = STATE.matches?.[matchId];
  if (!m) return;
  const g = m.games[gameIdx];
  if (g.proofFileId) deleteDriveFile(g.proofFileId);
  g.proofUrl = null; g.proofDriveUrl = null; g.proofFileId = null;
  saveState();
  renderMatchModalBody();
  renderAll();
  showToast('Đã xóa ảnh tổng kết.', 'warn');
}

function copyMatchRoomAnnouncement(matchId) {
  const m = STATE.matches?.[matchId];
  if (!m) return;
  const msg = [
    `[DAINAM GAMES 2026 — LIÊN QUÂN MOBILE | DNU ESPORTS CLUB]`,
    `THÔNG BÁO VÀO PHÒNG TRẬN ${m.id} (${m.roundName} — BO${m.bo})`,
    `Cặp đấu: ${getTeamDisplay(m.teamAId)} VS ${getTeamDisplay(m.teamBId)}`,
    m.stationId ? `Vị trí thi đấu: ${m.stationId}` : '',
    `Mã phòng (Room ID): ${m.roomId || 'Đang cập nhật'}`,
    `Mật khẩu: ${m.roomPass || 'Không có'}`,
    `Lưu ý: Đội trưởng chụp ảnh bảng tổng kết sau mỗi ván gửi Trọng tài đối soát & kiểm tra Global Ban/Pick.`
  ].filter(Boolean).join('\n');
  navigator.clipboard?.writeText(msg).then(() => showToast(`Đã copy thông báo phòng ${m.id}.`, 'success'));
}

/* ==================== PROOF ARCHIVE VIEW ==================== */
function renderProofArchiveView(root) {
  const uploaded = [];
  const missing = [];
  Object.values(STATE.matches || {}).forEach(m => {
    (m.games || []).forEach((g, gi) => {
      if (g.proofUrl) uploaded.push({ match: m, game: g, gi });
      else if (g.winnerTeamId) missing.push({ match: m, game: g, gi });
    });
  });

  const bodyHtml = proofFilterMode === 'missing'
    ? (missing.length ? `
        <div class="table-wrap">
          <table class="esports-table">
            <thead><tr><th>Mã trận</th><th>Ván</th><th class="text-left">Cặp đấu</th><th>Đội thắng</th><th>MVP</th><th>Thao tác</th></tr></thead>
            <tbody>
              ${missing.map(it => `
                <tr>
                  <td class="rank-cell">${escHtml(it.match.id)}</td>
                  <td>Ván ${it.gi + 1}</td>
                  <td class="text-left">${escHtml(getTeamDisplay(it.match.teamAId))} vs ${escHtml(getTeamDisplay(it.match.teamBId))}</td>
                  <td><strong style="color:var(--emerald);">${escHtml(getTeamDisplay(it.game.winnerTeamId))}</strong></td>
                  <td>${escHtml(it.game.mvpPlayer || '-')}</td>
                  <td><button class="btn btn-xs btn-cyan" onclick="openMatchModal('${it.match.id}',${it.gi})">Tải ảnh ngay</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `<div style="padding:32px;text-align:center;color:var(--emerald);font-weight:700;">Tuyệt vời! Tất cả các ván đã có kết quả đều đã lưu đầy đủ ảnh tổng kết.</div>`)
    : (uploaded.length ? `
        <div class="proof-grid">
          ${uploaded.map(it => `
            <div class="proof-card">
              <div class="proof-card-head">
                <span><strong>${escHtml(it.match.id)}</strong> · Ván ${it.gi + 1}</span>
                <span class="badge badge-pass">${it.game.storage === 'drive' ? 'Google Drive' : 'Đã lưu'}</span>
              </div>
              <div class="proof-thumb-area" onclick="openLightboxImage('${escHtml(it.game.proofUrl)}','${escHtml(it.match.id)} — Ván ${it.gi + 1}')">
                <img src="${it.game.proofUrl}" alt="${escHtml(it.match.id)} Ván ${it.gi + 1}">
              </div>
              <div class="proof-meta">
                <div><strong>${escHtml(getTeamDisplay(it.match.teamAId))}</strong> vs <strong>${escHtml(getTeamDisplay(it.match.teamBId))}</strong></div>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
                  <span>MVP: ${escHtml(it.game.mvpPlayer || 'Chưa nhập')} | ${escHtml(it.game.duration || '-')}</span>
                  <button class="btn btn-xs" onclick="openMatchModal('${it.match.id}',${it.gi})">Mở trận</button>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      ` : `<div style="padding:32px;text-align:center;color:var(--text-muted);">Chưa có ảnh tổng kết trận đấu nào. Bấm vào trận bất kỳ trên nhánh đấu để tải ảnh từng ván.</div>`);

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">KHO ẢNH TỔNG KẾT TRẬN ĐẤU (${uploaded.length} ẢNH)</h2>
          <span class="badge ${getDriveScriptUrl() ? 'badge-pass' : 'badge-pending'}">${getDriveScriptUrl() ? 'Đã nối Google Drive' : 'Chưa dán URL Drive'}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-sm btn-gold" onclick="backupStateToDrive(true)">Sao lưu Data lên Drive</button>
          <button class="btn btn-sm" onclick="openSettingsModal()">Cấu hình Drive</button>
        </div>
      </div>
      <div class="card-body">
        <div class="chip-bar">
          <button class="subtab-chip ${proofFilterMode === 'uploaded' ? 'active' : ''}" onclick="proofFilterMode='uploaded';renderView();">Ảnh đã lưu (${uploaded.length})</button>
          <button class="subtab-chip ${proofFilterMode === 'missing' ? 'active' : ''}" onclick="proofFilterMode='missing';renderView();">Ván đã đấu thiếu ảnh (${missing.length})</button>
        </div>
        ${bodyHtml}
      </div>
    </div>
  `;
}
