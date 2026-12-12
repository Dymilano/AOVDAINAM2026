/* ============================================================================
   DAINAM GAMES 2026 — LIÊN QUÂN MOBILE — STANDALONE PLAYER / TEAM PORTAL
   Read-Only Live View | Zero Room ID / Password | 59 Teams · 4 Groups Double Elimination
   ============================================================================ */

let PLAYER_TAB = 'bracket'; // 'bracket' | 'teams' | 'seating' | 'standings' | 'schedule' | 'rules' | 'penalties'
let PLAYER_QUERY = '';
let PLAYER_TEAM_SEARCH = '';
let playerLastRaw = '';
let playerViewGroup = 'A';
let playerViewBracketTab = 'all';

function playerToggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  const next = cur === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  const btn = document.getElementById('btnThemeToggle');
  if (btn) btn.textContent = next === 'light' ? 'Giao diện: Sáng' : 'Giao diện: Tối';
}

function updatePlayerClock() {
  const t = STATE?.timer || { remainingSec: 300, running: false, targetTs: null };
  let sec = t.remainingSec ?? 300;
  if (t.running && t.targetTs) sec = Math.max(0, Math.ceil((t.targetTs - Date.now()) / 1000));
  const el = document.getElementById('playerTimerDisplay');
  if (el) { el.textContent = formatTimer(sec); el.classList.toggle('urgent', sec <= 30); }
}

function switchPlayerTab(tab) {
  PLAYER_TAB = tab;
  document.querySelectorAll('#playerMainTabs .player-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  renderPlayerView();
}

function switchPlayerBracketTab(tab) {
  playerViewBracketTab = tab;
  STATE.activeBracketTab = tab;
  renderPlayerView();
}

function switchPlayerBracketGroup(g) {
  playerViewGroup = g;
  STATE.activeGroup = g;
  if (STATE.activeBracketTab === 'grand_final' || STATE.activeBracketTab === 'live') {
    STATE.activeBracketTab = 'all';
    playerViewBracketTab = 'all';
  }
  renderPlayerView();
}

function onPlayerLookup(val) {
  PLAYER_QUERY = val || '';
  renderPlayerLookup();
}

function clearPlayerLookup() {
  PLAYER_QUERY = '';
  const inp = document.getElementById('playerLookupInput');
  if (inp) inp.value = '';
  renderPlayerLookup();
}

function renderPlayerLookup() {
  const box = document.getElementById('playerLookupResult');
  if (!box) return;
  const q = normalizeVN(PLAYER_QUERY);
  if (q.length < 2) { box.innerHTML = ''; return; }

  const matches = Object.values(STATE.teams || {}).filter(t => {
    const mStr = (t.members || []).map(m => `${m.name} ${m.studentId} ${m.lop || ''} ${m.khoa || ''} ${m.className || ''}`).join(' ');
    return normalizeVN(`${t.id} ${t.name} ${t.tag} ${t.faculty} ${t.captainName || ''} ${mStr}`).includes(q);
  }).slice(0, 4);

  if (!matches.length) {
    box.innerHTML = `<div style="margin-top:8px;font-size:12.5px;color:var(--text-muted);">Không tìm thấy đội hoặc thành viên khớp "${escHtml(PLAYER_QUERY)}".</div>`;
    return;
  }

  box.innerHTML = matches.map(t => {
    const ck = getTeamCheckinCounts(t.id);
    const vSum = getTeamViolationSummary(t.id);
    const curM = findTeamActiveMatch(t.id);
    const oppId = curM ? (curM.teamAId === t.id ? curM.teamBId : curM.teamAId) : null;
    const seatLoc = typeof findTeamSeatingLocation === 'function' ? findTeamSeatingLocation(t.id) : null;
    const memberTableHtml = typeof buildTeamMemberRosterTableHtml === 'function'
      ? buildTeamMemberRosterTableHtml(t, false, PLAYER_QUERY)
      : '';
    return `
      <div style="margin-top:10px;padding:12px 14px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <div>
            ${t.group ? `<span class="badge badge-playing" style="margin-right:6px;">Bảng ${escHtml(t.group)}</span>` : ''}
            <strong style="font-size:15px;">${escHtml(getTeamDisplay(t.id))}</strong>
            <span style="font-size:11.5px;color:var(--text-muted);margin-left:6px;">Seed #${t.seed}${t.faculty ? ' | ' + escHtml(t.faculty) : ''}</span>
          </div>
          <span class="badge ${t.status === 'dq' ? 'badge-elim' : (ck.ready ? 'badge-pass' : 'badge-pending')}">
            ${t.status === 'dq' ? 'BỊ LOẠI (DQ)' : `Check-in: ${ck.checkedIn}/5`}
          </span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin-bottom:10px;">
          <div style="padding:8px 10px;background:var(--bg-card);border:1px solid var(--border);border-radius:5px;">
            <div style="font-size:10.5px;color:var(--text-muted);font-weight:700;text-transform:uppercase;">Trận đấu hiện tại / tiếp theo</div>
            <div style="font-weight:800;margin-top:2px;">${curM ? `${escHtml(curM.id)} — ${escHtml(curM.roundName)} (BO${curM.bo})` : 'Chưa có lịch'}</div>
            <div style="font-size:12px;color:var(--accent);margin-top:2px;">Đối thủ: ${escHtml(getTeamDisplay(oppId, 'Chờ xác định'))}</div>
          </div>
          <div style="padding:8px 10px;background:var(--bg-card);border:1px solid var(--border);border-radius:5px;">
            <div style="font-size:10.5px;color:var(--text-muted);font-weight:700;text-transform:uppercase;">Vị trí chỗ ngồi Hội trường</div>
            <div style="font-weight:800;color:var(--gold);margin-top:2px;">${seatLoc ? `${escHtml(seatLoc.hallLabel)} · Dãy ${escHtml(seatLoc.col)} · Hàng ${seatLoc.row}` : 'Chờ BTC xếp chỗ'}</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">Tỷ số trận: ${curM ? `${curM.scoreA} - ${curM.scoreB}` : '0 - 0'}</div>
          </div>
          <div style="padding:8px 10px;background:var(--bg-card);border:1px solid var(--border);border-radius:5px;">
            <div style="font-size:10.5px;color:var(--text-muted);font-weight:700;text-transform:uppercase;">Cọc đội &amp; Xử phạt</div>
            <div style="font-family:var(--font-mono);font-weight:800;color:${vSum.totalFine ? 'var(--red)' : 'var(--emerald)'};margin-top:2px;">Còn lại: ${formatVnd(vSum.depositRemaining)}</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">Vi phạm: ${vSum.count}${vSum.totalFine ? ` | Trừ: -${formatVnd(vSum.totalFine)}` : ''}</div>
          </div>
        </div>
        ${memberTableHtml}
      </div>
    `;
  }).join('');
}

function openPlayerMatchDetail(matchId) {
  const m = STATE.matches?.[matchId];
  if (!m) return;
  const gRows = (m.games || []).map((g, i) => {
    const winName = g.winnerTeamId ? getTeamDisplay(g.winnerTeamId) : 'Chưa đấu';
    return `
      <tr>
        <td class="rank-cell">Ván ${i + 1}</td>
        <td>${escHtml(winName)}</td>
        <td>${escHtml((g.picksA || []).join(', ') || '-')}</td>
        <td>${escHtml((g.picksB || []).join(', ') || '-')}</td>
        <td>${escHtml(g.mvpPlayer || '-')}</td>
      </tr>
    `;
  }).join('');
  showToast(`${m.id} (${m.roundName}): ${getTeamDisplay(m.teamAId)} ${m.scoreA}-${m.scoreB} ${getTeamDisplay(m.teamBId)}${m.stationId ? ' | ' + m.stationId : ''}`, 'info');
  const box = document.getElementById('playerMatchQuickDetail');
  if (box) {
    box.innerHTML = `
      <div class="card" style="margin-bottom:14px;border-left:4px solid var(--gold);">
        <div class="card-header">
          <h2 class="card-title">CHI TIẾT TRẬN ${escHtml(m.id)} — ${escHtml(m.roundName)} (BO${m.bo})</h2>
          <button class="btn btn-xs" onclick="document.getElementById('playerMatchQuickDetail').innerHTML='';">Đóng</button>
        </div>
        <div class="card-body">
          <div style="font-size:14px;font-weight:800;margin-bottom:10px;">
            ${escHtml(getTeamDisplay(m.teamAId))} <span style="color:var(--gold);margin:0 8px;">${m.scoreA} - ${m.scoreB}</span> ${escHtml(getTeamDisplay(m.teamBId))}
            ${m.stationId ? `<span class="badge badge-playing" style="margin-left:8px;">${escHtml(m.stationId)}</span>` : ''}
          </div>
          <div class="table-wrap">
            <table class="esports-table">
              <thead><tr><th>Ván</th><th>Đội thắng</th><th>Chọn tướng Đội A</th><th>Chọn tướng Đội B</th><th>MVP</th></tr></thead>
              <tbody>${gRows}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function renderPlayerAnnouncement() {
  const host = document.getElementById('playerAnnouncementBanner');
  if (!host) return;
  const ann = STATE?.announcement;
  if (ann && ann.active && ann.text) {
    host.innerHTML = `<div class="broadcast-banner level-${escHtml(ann.level || 'info')}" style="margin-top:14px;"><strong>THÔNG BÁO BTC:</strong> ${escHtml(ann.text)} ${ann.updatedAt ? `<span style="opacity:0.75;font-size:11.5px;margin-left:8px;">(${escHtml(ann.updatedAt)})</span>` : ''}</div>`;
  } else {
    host.innerHTML = '';
  }
}

function buildPlayerTeamsListHtml() {
  const allTeams = Object.values(STATE.teams || {}).sort((a, b) => (a.seed || 99) - (b.seed || 99));
  const q = normalizeVN(PLAYER_TEAM_SEARCH);
  const list = allTeams.filter(t => {
    if (!q) return true;
    const mStr = (t.members || []).map(m => `${m.name} ${m.studentId} ${m.lop || ''} ${m.khoa || ''} ${m.className || ''}`).join(' ');
    return normalizeVN(`${t.id} ${t.name} ${t.tag} ${t.faculty} ${t.captainName || ''} ${mStr}`).includes(q);
  });
  const html = list.length ? list.map(t => {
    const ck = getTeamCheckinCounts(t.id);
    const curM = findTeamActiveMatch(t.id);
    const ckBadge = t.status === 'dq'
      ? '<span class="badge badge-elim">BỊ LOẠI (DQ)</span>'
      : (ck.ready ? `<span class="badge badge-pass">Đủ ${ck.checkedIn}/5</span>` : `<span class="badge badge-pending">Check-in ${ck.checkedIn}/5</span>`);
    return `
      <div class="team-roster-card ${t.status === 'dq' ? 'is-dq' : (ck.ready ? 'is-ready' : '')}">
        <div class="tr-card-head" style="cursor:default;">
          <div class="tr-card-left">
            <span class="tr-seed-pill">#${String(t.seed).padStart(2, '0')}</span>
            <div>
              <div class="tr-team-title">
                ${t.group ? `<span class="badge badge-playing" style="font-size:10.5px;">Bảng ${escHtml(t.group)}</span>` : ''}
                <span class="team-tag">[${escHtml(t.tag || t.id)}]</span>
                <strong>${escHtml(t.name)}</strong>
                ${ckBadge}
              </div>
              <div class="tr-team-meta">
                ${t.faculty ? `<span><strong>Khoa:</strong> ${escHtml(t.faculty)}</span>` : ''}
                ${curM ? `<span><strong>Trận hiện tại:</strong> <strong style="color:var(--gold);">${escHtml(curM.id)}</strong> (${escHtml(curM.roundName)})</span>` : ''}
              </div>
            </div>
          </div>
        </div>
        <div class="tr-card-body">${buildTeamMemberRosterTableHtml(t, false, PLAYER_TEAM_SEARCH)}</div>
      </div>
    `;
  }).join('') : '<div style="padding:24px;text-align:center;color:var(--text-muted);">Không tìm thấy đội phù hợp.</div>';
  return { count: list.length, total: allTeams.length, html };
}

function onPlayerTeamSearchInput(val) {
  PLAYER_TEAM_SEARCH = val || '';
  const res = buildPlayerTeamsListHtml();
  const host = document.getElementById('playerTeamsListHost');
  const title = document.getElementById('playerTeamsCountTitle');
  if (title) title.textContent = `DANH SÁCH ĐỘI TUYỂN & CHI TIẾT THÀNH VIÊN (${res.count}/${res.total} ĐỘI)`;
  if (host) host.innerHTML = res.html;
  else renderPlayerView();
}

function renderPlayerView() {
  const root = document.getElementById('playerViewRoot');
  if (!root) return;
  renderPlayerAnnouncement();
  renderPlayerLookup();

  if (PLAYER_TAB === 'teams') {
    const res = buildPlayerTeamsListHtml();
    root.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title" id="playerTeamsCountTitle">DANH SÁCH ĐỘI TUYỂN &amp; CHI TIẾT THÀNH VIÊN (${res.count}/${res.total} ĐỘI)</h2>
          <input type="text" id="playerTeamSearchInput" class="input-inline" style="min-width:250px;" placeholder="Lọc theo Tên đội, Khoa, Lớp, Họ tên hoặc Mã SV..."
            value="${escHtml(PLAYER_TEAM_SEARCH)}" oninput="onPlayerTeamSearchInput(this.value);">
        </div>
        <div class="card-body">
          <div id="playerTeamsListHost" class="team-roster-list">
            ${res.html}
          </div>
        </div>
      </div>
    `;
  } else if (PLAYER_TAB === 'seating') {
    if (typeof renderSeatingView === 'function') renderSeatingView(root, false);
  } else if (PLAYER_TAB === 'standings') {
    const standings = computeFinalStandings();
    const mvps = computeMvpLeaderboard();
    const meta = computeHeroMetaStats();
    root.innerHTML = `
      <div class="card">
        <div class="card-header"><h2 class="card-title">BẢNG XẾP HẠNG CHUNG CUỘC</h2></div>
        <div class="card-body">
          <div class="table-wrap">
            <table class="esports-table">
              <thead><tr><th>Thứ hạng</th><th class="text-left">Đội tuyển</th><th class="text-left">Thành tích</th><th>Trận (W-L)</th><th>Ván (W-L)</th></tr></thead>
              <tbody>
                ${standings.slice(0, 32).map(s => `
                  <tr class="${s.rankNum <= 3 ? 'row-pass' : ''}">
                    <td class="rank-cell ${s.rankNum <= 3 ? 'rank-' + s.rankNum : ''}">${escHtml(s.rankLabel)}</td>
                    <td class="text-left"><strong>${escHtml(getTeamDisplay(s.teamId))}</strong></td>
                    <td class="text-left">${escHtml(s.stageLabel)}</td>
                    <td style="font-family:var(--font-mono);font-weight:700;">${s.mWin} - ${s.mLose}</td>
                    <td style="font-family:var(--font-mono);">${s.gWin} - ${s.gLose}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div class="dash-grid">
        <div class="card">
          <div class="card-header"><h2 class="card-title">BẢNG XẾP HẠNG MVP</h2></div>
          <div class="card-body">
            <div class="table-wrap">
              <table class="esports-table">
                <thead><tr><th>#</th><th class="text-left">Tuyển thủ</th><th>MVP</th></tr></thead>
                <tbody>
                  ${mvps.length ? mvps.slice(0, 15).map((x, i) => `<tr><td class="rank-cell ${i < 3 ? 'rank-' + (i + 1) : ''}">#${i + 1}</td><td class="text-left"><strong>${escHtml(x.name)}</strong></td><td style="font-family:var(--font-mono);font-weight:800;color:var(--gold);">${x.count}</td></tr>`).join('') : '<tr><td colspan="3" style="padding:18px;color:var(--text-muted);">Chưa có dữ liệu MVP.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h2 class="card-title">TOP META TƯỚNG (${meta.totalGames} VÁN)</h2></div>
          <div class="card-body">
            <div class="table-wrap">
              <table class="esports-table">
                <thead><tr><th>#</th><th class="text-left">Tướng</th><th>Pick</th><th>Ban</th><th>Thắng %</th></tr></thead>
                <tbody>
                  ${meta.rows.length ? meta.rows.slice(0, 15).map((r, i) => `<tr><td class="rank-cell">${i + 1}</td><td class="text-left"><strong>${escHtml(r.hero)}</strong></td><td style="color:var(--accent);font-weight:700;">${r.picks}</td><td style="color:var(--red);font-weight:700;">${r.bans}</td><td style="color:var(--emerald);font-weight:700;">${r.picks ? r.winRate + '%' : '—'}</td></tr>`).join('') : '<tr><td colspan="5" style="padding:18px;color:var(--text-muted);">Chưa có dữ liệu Ban/Pick.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  } else if (PLAYER_TAB === 'schedule') {
    root.innerHTML = `
      <div class="card">
        <div class="card-header"><h2 class="card-title">LỊCH TRÌNH THI ĐẤU LIÊN QUÂN MOBILE — DAINAM GAMES 2026</h2></div>
        <div class="card-body">
          <div class="table-wrap">
            <table class="esports-table">
              <thead><tr><th>Khung giờ</th><th class="text-left">Nội dung</th><th>Trạng thái</th></tr></thead>
              <tbody>
                ${(STATE.schedule || []).map(s => `
                  <tr>
                    <td style="font-family:var(--font-mono);font-weight:700;color:var(--accent);">${escHtml(s.time)}</td>
                    <td class="text-left" style="font-weight:600;">${escHtml(s.title)}</td>
                    <td><span class="badge ${s.status === 'done' ? 'badge-pass' : (s.status === 'live' ? 'badge-gold' : 'badge-playing')}">${s.status === 'done' ? 'Hoàn thành' : (s.status === 'live' ? 'Đang diễn ra' : 'Sắp diễn ra')}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } else if (PLAYER_TAB === 'rules') {
    root.innerHTML = `
      <div class="rule-block">
        <h3>1. Thể thức 59 Đội — 4 Bảng A/B/C/D (Double Elimination)</h3>
        <ul class="rule-list">
          <li><strong>Chế độ thi đấu:</strong> 5v5 Đấu Giải (Tùy chọn Cấm/Chọn), OFFLINE trên điện thoại di động (Android / iOS).</li>
          <li><strong>Quy mô:</strong> 59 đội tuyển nhập từ danh sách chính thức, chia 4 bảng: <strong>Bảng A (16 đội)</strong>, <strong>Bảng B (16 đội)</strong>, <strong>Bảng C (14 đội)</strong>, <strong>Bảng D (13 đội)</strong>; mỗi đội gồm <strong>5 thành viên chính + tối đa 2 dự bị</strong>.</li>
          <li><strong>Cấu trúc nhánh:</strong> Mỗi bảng đấu <strong>Double Elimination</strong> (Nhánh Thắng UB + Nhánh Thua LB — thua ở Nhánh Thắng rớt xuống Nhánh Thua, thua thêm trận nữa mới bị loại; bảng 14 và 13 đội áp dụng miễn vòng 1 cho các hạt giống cao nhất). Đội <strong>vô địch từng bảng</strong> tiến vào Bán Kết Tổng: A×B và C×D (loại trực tiếp), rồi Tranh Hạng Ba &amp; Chung Kết Tổng.</li>
          <li><strong>Luật Cấm/Chọn Quốc Tế (Global Ban/Pick):</strong> Trong loạt BO3 / BO5 / BO7, tướng mà một đội đã sử dụng ở ván trước sẽ <strong>không được chọn lại ở các ván tiếp theo của đội đó</strong> (riêng ván quyết định cuối cùng của BO5/BO7 mở khóa Chọn Tự Do theo quy định BTC).</li>
        </ul>
      </div>
      <div class="rule-block">
        <h3>2. Thiết bị, Tài khoản &amp; Điểm danh</h3>
        <ul class="rule-list">
          <li>VĐV tự chuẩn bị điện thoại di động (cấm máy tính bảng, PC, giả lập) và mạng 4G/5G ổn định.</li>
          <li>Mang theo <strong>Thẻ sinh viên</strong> (hoặc Giấy xác nhận SV + CCCD photo) để điểm danh trước giờ đấu ít nhất 10 phút.</li>
          <li>Cấm tuyệt đối thi đấu hộ, maphack, mod skin, phần mềm thứ 3 và chat tổng khiêu khích.</li>
        </ul>
      </div>
      <div class="card">
        <div class="card-header"><h2 class="card-title">CƠ CẤU GIẢI THƯỞNG — LIÊN QUÂN MOBILE 2026</h2></div>
        <div class="card-body">
          <div class="table-wrap">
            <table class="esports-table">
              <thead><tr><th>TT</th><th class="text-left">Giải</th><th>SL</th><th class="text-left">Phần thưởng</th></tr></thead>
              <tbody>
                ${(STATE.prizes || DEFAULT_PRIZES).map((pr, i) => `
                  <tr><td class="rank-cell">${i + 1}</td><td class="text-left" style="font-weight:700;color:var(--gold);">${escHtml(pr.rankLabel)}</td><td>${pr.qty || 1}</td><td class="text-left" style="font-weight:700;">${escHtml(pr.reward)}</td></tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } else if (PLAYER_TAB === 'penalties') {
    const violations = STATE.violations || [];
    root.innerHTML = `
      <div class="card">
        <div class="card-header"><h2 class="card-title">BẢNG QUY ĐỊNH XỬ PHẠT — LIÊN QUÂN MOBILE</h2></div>
        <div class="card-body">
          <div class="table-wrap">
            <table class="esports-table">
              <thead><tr><th>STT</th><th class="text-left">Lỗi vi phạm</th><th class="text-left">Hình thức xử phạt chính thức</th></tr></thead>
              <tbody>
                ${getPenaltyRules().map((r, idx) => `
                  <tr>
                    <td class="rank-cell" style="vertical-align:top;">${idx + 1}</td>
                    <td class="text-left" style="vertical-align:top;"><strong>${escHtml(r.title)}</strong>${r.subDesc ? ` <span style="font-style:italic;color:var(--text-muted);">(${escHtml(r.subDesc)})</span>` : ''}</td>
                    <td class="text-left" style="vertical-align:top;color:var(--text-secondary);">${(r.lines || [r.summary]).map(l => `<div style="padding:2px 0;">${escHtml(l)}</div>`).join('')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <div class="alert-banner alert-gold" style="margin-top:12px;margin-bottom:0;font-style:italic;">${escHtml(AOV_PENALTY_FOOTNOTE)}</div>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h2 class="card-title">THÔNG BÁO XỬ PHẠT ĐÃ BAN HÀNH (${violations.length})</h2></div>
        <div class="card-body">
          <div class="table-wrap">
            <table class="esports-table">
              <thead><tr><th>Thời gian</th><th class="text-left">Đội vi phạm</th><th class="text-left">Lỗi</th><th class="text-left">Quyết định</th><th>Trừ cọc</th></tr></thead>
              <tbody>
                ${violations.length ? violations.map(v => {
                  const fine = (v.disqualified && !v.fineAmount) ? getTeamDepositBase(v.teamId) : Number(v.fineAmount || 0);
                  return `<tr class="${v.disqualified ? 'row-elim' : ''}"><td>${escHtml(v.ts)}</td><td class="text-left"><strong>${escHtml(getTeamDisplay(v.teamId))}</strong></td><td class="text-left">#${v.ruleStt}. ${escHtml(v.ruleTitle)}</td><td class="text-left" style="color:${v.disqualified ? 'var(--red)' : 'var(--gold)'};font-weight:700;">${escHtml(v.actionSummary)}</td><td style="font-family:var(--font-mono);color:var(--red);font-weight:700;">${fine ? '-' + formatVnd(fine) : '0đ'}</td></tr>`;
                }).join('') : '<tr><td colspan="5" style="padding:20px;color:var(--text-muted);">Chưa có quyết định xử phạt nào.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } else {
    root.innerHTML = `<div id="playerMatchQuickDetail"></div><div id="playerBracketHost"></div>`;
    renderBracketView(document.getElementById('playerBracketHost'), false);
  }
}

function reloadPlayerPortal(fromRemote = false) {
  const raw = localStorage.getItem(STORAGE_KEY) || '';
  if (fromRemote && raw === playerLastRaw) return;
  playerLastRaw = raw;
  loadState();
  if (fromRemote) {
    STATE.activeGroup = playerViewGroup || STATE.activeGroup || 'A';
    STATE.activeBracketTab = playerViewBracketTab || STATE.activeBracketTab || 'all';
  } else {
    playerViewGroup = STATE?.activeGroup || 'A';
    playerViewBracketTab = STATE?.activeBracketTab || 'all';
  }
  updatePlayerClock();
  const activeEl = document.activeElement;
  if (fromRemote && activeEl && (activeEl.id === 'playerTeamSearchInput' || activeEl.id === 'playerLookupInput' || activeEl.classList?.contains('bt-search-input'))) {
    renderPlayerAnnouncement();
    renderPlayerLookup();
    if (activeEl.id === 'playerTeamSearchInput') {
      const host = document.getElementById('playerTeamsListHost');
      if (host) host.innerHTML = buildPlayerTeamsListHtml().html;
    }
    return;
  }
  renderPlayerView();
}

window.addEventListener('DOMContentLoaded', () => {
  reloadPlayerPortal(false);
  if (syncChannel) syncChannel.onmessage = () => reloadPlayerPortal(true);
  window.addEventListener('storage', e => { if (e.key === STORAGE_KEY) reloadPlayerPortal(true); });
  setInterval(() => {
    updatePlayerClock();
    const cur = localStorage.getItem(STORAGE_KEY) || '';
    if (cur !== playerLastRaw) reloadPlayerPortal(true);
  }, 600);
  const hasSync = typeof hasCloudSyncConfigured === 'function' ? hasCloudSyncConfigured() : !!getFirebaseEndpoint();
  if (typeof pullCloudState === 'function' && hasSync) {
    pullCloudState(() => reloadPlayerPortal(true));
    setInterval(() => pullCloudState(() => reloadPlayerPortal(true)), getFirebaseEndpoint() ? 3000 : 7000);
  }
});
