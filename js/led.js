/* ============================================================================
   DAINAM GAMES 2026 — LIÊN QUÂN MOBILE — STANDALONE LED STAGE CONTROLLER
   Live Sync: localStorage + BroadcastChannel + Firebase RTDB
   ============================================================================ */

let LED_SCENE = { mode: 'matchup', matchId: 'A-UB1-01', group: 'A', manualOverride: false };
let ledLastRaw = '';
let ledFwAnimId = null;

function parseLedParams() {
  const p = new URLSearchParams(window.location.search);
  if (p.get('scene')) {
    LED_SCENE.mode = p.get('scene');
    if (p.get('match')) LED_SCENE.matchId = p.get('match');
    if (p.get('group')) LED_SCENE.group = p.get('group');
  } else if (STATE?.ledScene) {
    LED_SCENE.mode = STATE.ledScene.mode || 'matchup';
    LED_SCENE.matchId = STATE.ledScene.matchId || 'A-UB1-01';
    LED_SCENE.group = STATE.activeGroup || 'A';
  }
}

function reloadLedState(fromRemote = false) {
  const raw = localStorage.getItem(STORAGE_KEY) || '';
  if (fromRemote && raw === ledLastRaw) return;
  ledLastRaw = raw;
  loadState();
  document.documentElement.setAttribute('data-theme', 'dark');
  if (fromRemote && !LED_SCENE.manualOverride && STATE?.ledScene) {
    LED_SCENE.mode = STATE.ledScene.mode || LED_SCENE.mode;
    LED_SCENE.matchId = STATE.ledScene.matchId || LED_SCENE.matchId;
  }
  renderLedStage();
}

function updateLedClock() {
  const t = STATE?.timer || { remainingSec: 300, running: false, targetTs: null };
  let sec = t.remainingSec ?? 300;
  if (t.running && t.targetTs) sec = Math.max(0, Math.ceil((t.targetTs - Date.now()) / 1000));
  const el = document.getElementById('ledBigClock');
  if (el) { el.textContent = formatTimer(sec); el.classList.toggle('urgent', sec <= 30); }
}

function ledSwitchScene(mode) {
  LED_SCENE.mode = mode;
  LED_SCENE.manualOverride = true;
  renderLedStage();
}

function ledSwitchMatch(mid) {
  LED_SCENE.matchId = mid;
  LED_SCENE.manualOverride = true;
  renderLedStage();
}

function ledSwitchGroup(g) {
  LED_SCENE.group = g;
  STATE.activeGroup = g;
  LED_SCENE.manualOverride = true;
  renderLedStage();
}

function ledToggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
}

function renderLedStage() {
  updateLedClock();
  const sceneSel = document.getElementById('ledDockScene');
  const matchSel = document.getElementById('ledDockMatch');
  const groupSel = document.getElementById('ledDockGroup');
  if (LED_SCENE.mode === 'stations') LED_SCENE.mode = 'seating';
  if (sceneSel) sceneSel.value = LED_SCENE.mode;
  if (groupSel) {
    groupSel.style.display = (LED_SCENE.mode === 'bracket_ub' || LED_SCENE.mode === 'bracket_lb') ? 'inline-block' : 'none';
    groupSel.value = LED_SCENE.group || STATE.activeGroup || 'A';
  }
  if (matchSel) {
    matchSel.style.display = LED_SCENE.mode === 'matchup' ? 'inline-block' : 'none';
    const selectableMatches = Object.values(STATE.matches || {})
      .filter(m => m.teamAId || m.teamBId || ['GF', 'SF1', 'SF2', 'F3'].includes(m.id));
    matchSel.innerHTML = selectableMatches
      .map(m => `<option value="${m.id}" ${m.id === LED_SCENE.matchId ? 'selected' : ''}>${m.id} — ${escHtml(getTeamDisplay(m.teamAId))} vs ${escHtml(getTeamDisplay(m.teamBId))}</option>`)
      .join('');
  }

  const fw = document.getElementById('ledFireworksCanvas');
  if (LED_SCENE.mode !== 'celebration') {
    if (fw) fw.style.display = 'none';
    if (ledFwAnimId) { cancelAnimationFrame(ledFwAnimId); ledFwAnimId = null; }
  }

  const body = document.getElementById('ledStageBody');
  const sub = document.getElementById('ledStageSubtitle');
  if (!body) return;

  const ann = STATE?.announcement;
  const annHtml = (ann && ann.active && ann.text)
    ? `<div class="broadcast-banner level-${escHtml(ann.level || 'info')}" style="margin-bottom:18px;font-size:16px;"><strong>THÔNG BÁO BTC:</strong> ${escHtml(ann.text)}</div>`
    : '';

  if (LED_SCENE.mode === 'seating') {
    sub.textContent = 'SƠ ĐỒ CHỖ NGỒI HỘI TRƯỜNG HT1-GD2 & HT2-GD2 — LIÊN QUÂN MOBILE';
    body.innerHTML = `${annHtml}<div id="ledSeatingHost"></div>`;
    if (typeof renderSeatingView === 'function') renderSeatingView(document.getElementById('ledSeatingHost'), false);
  } else if (LED_SCENE.mode === 'bracket_ub') {
    const grp = LED_SCENE.group || STATE.activeGroup || 'A';
    sub.textContent = `SƠ ĐỒ CÂY NHÁNH THẮNG BẢNG ${grp} (UPPER BRACKET) — DAINAM GAMES 2026`;
    STATE.activeGroup = grp;
    STATE.activeBracketTab = 'upper';
    bracketDisplayMode = 'tree';
    bracketZoomUserSet = false;
    body.innerHTML = `${annHtml}<div id="ledBracketHost"></div>`;
    renderBracketView(document.getElementById('ledBracketHost'), false);
  } else if (LED_SCENE.mode === 'bracket_lb') {
    const grp = LED_SCENE.group || STATE.activeGroup || 'A';
    sub.textContent = `SƠ ĐỒ CÂY NHÁNH THUA BẢNG ${grp} (LOWER BRACKET) — DAINAM GAMES 2026`;
    STATE.activeGroup = grp;
    STATE.activeBracketTab = 'lower';
    bracketDisplayMode = 'tree';
    bracketZoomUserSet = false;
    body.innerHTML = `${annHtml}<div id="ledBracketHost"></div>`;
    renderBracketView(document.getElementById('ledBracketHost'), false);
  } else if (LED_SCENE.mode === 'bracket_gf') {
    sub.textContent = 'SƠ ĐỒ CHẶNG ĐUA CHUNG KẾT & TRANH NGÔI VÔ ĐỊCH — DAINAM GAMES 2026';
    STATE.activeBracketTab = 'grand_final';
    bracketDisplayMode = 'tree';
    bracketZoomUserSet = false;
    body.innerHTML = `${annHtml}<div id="ledBracketHost"></div>`;
    renderBracketView(document.getElementById('ledBracketHost'), false);
  } else if (LED_SCENE.mode === 'standings') {
    sub.textContent = 'BẢNG XẾP HẠNG CHUNG CUỘC & THỐNG KÊ META TƯỚNG LIÊN QUÂN';
    const st = computeFinalStandings().slice(0, 10);
    const meta = computeHeroMetaStats();
    body.innerHTML = `
      ${annHtml}
      <div class="led-split-grid">
        <div style="background:#0c1528;border:1px solid #24385e;border-top:4px solid #eab308;border-radius:8px;padding:16px;">
          <div style="font-size:15px;font-weight:900;color:#facc15;margin-bottom:10px;text-transform:uppercase;">TOP BẢNG XẾP HẠNG GIẢI ĐẤU</div>
          <table class="esports-table" style="font-size:15px;">
            <thead><tr><th>Hạng</th><th class="text-left">Đội tuyển</th><th>W - L</th></tr></thead>
            <tbody>
              ${st.map(x => `<tr><td class="rank-cell ${x.rankNum <= 3 ? 'rank-' + x.rankNum : ''}">${escHtml(x.rankLabel)}</td><td class="text-left" style="font-weight:800;">${escHtml(getTeamDisplay(x.teamId))}</td><td style="font-family:var(--font-mono);color:#38bdf8;font-weight:800;">${x.mWin} - ${x.mLose}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
        <div style="background:#0c1528;border:1px solid #24385e;border-top:4px solid #38bdf8;border-radius:8px;padding:16px;">
          <div style="font-size:15px;font-weight:900;color:#38bdf8;margin-bottom:10px;text-transform:uppercase;">TOP META TƯỚNG (${meta.totalGames} VÁN)</div>
          <table class="esports-table" style="font-size:15px;">
            <thead><tr><th>#</th><th class="text-left">Tướng</th><th>Pick</th><th>Ban</th><th>Tỷ lệ thắng</th></tr></thead>
            <tbody>
              ${meta.rows.length ? meta.rows.slice(0, 10).map((r, i) => `<tr><td class="rank-cell">${i + 1}</td><td class="text-left" style="font-weight:800;">${escHtml(r.hero)}</td><td style="color:#38bdf8;font-weight:800;">${r.picks}</td><td style="color:#ef4444;font-weight:800;">${r.bans}</td><td style="color:#10b981;font-weight:800;">${r.picks ? r.winRate + '%' : '—'}</td></tr>`).join('') : '<tr><td colspan="5" style="padding:24px;color:#94a3b8;">Chưa có dữ liệu Ban/Pick.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (LED_SCENE.mode === 'mvp') {
    sub.textContent = 'BẢNG XẾP HẠNG MVP TOÀN GIẢI — LIÊN QUÂN MOBILE';
    const mvps = computeMvpLeaderboard();
    body.innerHTML = `
      ${annHtml}
      <div class="table-wrap" style="max-width:960px;margin:0 auto;background:#0c1528;">
        <table class="esports-table" style="font-size:18px;">
          <thead><tr><th>Hạng</th><th class="text-left">Tuyển thủ MVP</th><th>Số lần MVP</th></tr></thead>
          <tbody>
            ${mvps.length ? mvps.slice(0, 12).map((x, i) => `
              <tr><td class="rank-cell ${i < 3 ? 'rank-' + (i + 1) : ''}">#${i + 1}</td><td class="text-left" style="font-weight:800;">${escHtml(x.name)}</td><td style="font-family:var(--font-mono);font-size:22px;font-weight:900;color:#facc15;">${x.count}</td></tr>
            `).join('') : '<tr><td colspan="3" style="padding:40px;color:#94a3b8;">Chưa có dữ liệu MVP.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
  } else if (LED_SCENE.mode === 'celebration') {
    sub.textContent = 'LỄ VINH DANH NHÀ VÔ ĐỊCH LIÊN QUÂN MOBILE — DAINAM GAMES 2026';
    const gf = STATE.matches?.GF;
    const champ = gf?.winnerId ? getTeamDisplay(gf.winnerId) : 'CHƯA XÁC ĐỊNH';
    const runner = gf?.loserId ? getTeamDisplay(gf.loserId) : '—';
    const f3 = STATE.matches?.F3;
    const third = f3?.winnerId ? getTeamDisplay(f3.winnerId) : '—';
    const fourth = f3?.loserId ? getTeamDisplay(f3.loserId) : '—';
    body.innerHTML = `
      ${annHtml}
      <div style="position:relative;z-index:10;max-width:1200px;margin:24px auto;text-align:center;">
        <div style="font-size:15px;font-weight:800;letter-spacing:3px;color:#38bdf8;">CHÚC MỪNG CÁC ĐỘI TUYỂN XUẤT SẮC NHẤT</div>
        <h1 style="font-size:50px;font-weight:900;color:#facc15;margin:8px 0 28px;">VINH DANH LIÊN QUÂN MOBILE 2026</h1>
        <div class="led-podium-grid">
          <div style="background:rgba(12,21,40,0.9);border:1px solid #94a3b8;border-top:4px solid #94a3b8;border-radius:8px;padding:22px;">
            <div style="font-size:13px;color:#94a3b8;font-weight:800;">Á QUÂN — HẠNG 2</div>
            <div style="font-size:26px;font-weight:900;margin-top:10px;">${escHtml(runner)}</div>
          </div>
          <div style="background:rgba(12,21,40,0.94);border:1px solid #eab308;border-top:5px solid #eab308;border-radius:8px;padding:30px;">
            <div style="font-size:14px;color:#facc15;font-weight:800;letter-spacing:1.5px;">QUÁN QUÂN — NHÀ VÔ ĐỊCH</div>
            <div style="font-size:36px;font-weight:900;color:#ffffff;margin-top:12px;">${escHtml(champ)}</div>
          </div>
          <div style="background:rgba(12,21,40,0.9);border:1px solid #f59e0b;border-top:4px solid #f59e0b;border-radius:8px;padding:22px;">
            <div style="font-size:13px;color:#f59e0b;font-weight:800;">QUÝ QUÂN — HẠNG 3</div>
            <div style="font-size:26px;font-weight:900;margin-top:10px;">${escHtml(third)}</div>
            <div style="font-size:12px;color:#94a3b8;font-weight:700;margin-top:10px;">Hạng 4: ${escHtml(fourth)}</div>
          </div>
        </div>
      </div>
    `;
    startLedFireworks();
  } else {
    let m = STATE.matches?.[LED_SCENE.matchId];
    const allWithTeams = Object.values(STATE.matches || {}).filter(x => x.teamAId || x.teamBId);
    if ((!m || (!m.teamAId && !m.teamBId)) && !LED_SCENE.manualOverride) {
      m = allWithTeams.find(x => x.status === 'live')
        || allWithTeams.find(x => x.teamAId && x.teamBId && x.status !== 'completed')
        || allWithTeams[0]
        || m;
      if (m) LED_SCENE.matchId = m.id;
    }
    if (!m || (!m.teamAId && !m.teamBId && !allWithTeams.length)) {
      const teamTotal = Object.keys(STATE.teams || {}).length;
      sub.textContent = `CHỜ BỐC THĂM CHIA BẢNG — ${teamTotal} ĐỘI TUYỂN LIÊN QUÂN MOBILE`;
      body.innerHTML = `
        ${annHtml}
        <div style="max-width:980px;margin:32px auto;background:#0c1528;border:1px solid #2d436e;border-top:5px solid #eab308;border-radius:12px;padding:42px 28px;text-align:center;">
          <div style="font-size:13px;font-weight:800;letter-spacing:2.5px;color:#38bdf8;text-transform:uppercase;">DNU ESPORTS CLUB — DAINAM GAMES 2026</div>
          <h2 style="font-size:38px;font-weight:900;color:#facc15;margin:12px 0 10px;">CHUẨN BỊ BỐC THĂM &amp; XẾP NHÁNH ĐẤU</h2>
          <p style="font-size:16px;color:#cbd5e1;max-width:680px;margin:0 auto;">Hệ thống đã sẵn sàng <strong>${teamTotal} đội tuyển</strong> (4 Bảng A16 · B16 · C14 · D13 · Double Elimination). Cặp đấu tiêu điểm sẽ tự động cập nhật lên màn hình LED ngay khi BTC hoàn tất bốc thăm.</p>
        </div>
      `;
      return;
    }
    sub.textContent = `${m.id} — ${m.roundName.toUpperCase()} (BO${m.bo})${m.roomId ? ' | MÃ PHÒNG: ' + m.roomId : ''}${m.roomPass ? ' | PASS: ' + m.roomPass : ''}`;
    const tA = STATE.teams[m.teamAId];
    const tB = STATE.teams[m.teamBId];
    const seatA = typeof findTeamSeatingLocation === 'function' ? findTeamSeatingLocation(m.teamAId) : null;
    const seatB = typeof findTeamSeatingLocation === 'function' ? findTeamSeatingLocation(m.teamBId) : null;
    const listMembers = t => (t?.members || []).map((mem, i) => `<div style="font-size:15px;padding:3px 0;color:#cbd5e1;"><strong>${i + 1}. ${escHtml(mem.name || '-')}</strong>${mem.lop ? ` <span style="color:#94a3b8;font-size:13px;">(${escHtml(mem.lop)})</span>` : ''}</div>`).join('');

    // Display games summary + Global Ban/Pick draft of latest drafted/played game
    const gamesHtml = (m.games || []).filter(g => (g.picksA?.length || 0) + (g.picksB?.length || 0) + (g.bansA?.length || 0) + (g.bansB?.length || 0) > 0 || g.winnerTeamId).map((g, idx) => `
      <div style="background:#0c1528;border:1px solid #24385e;border-radius:8px;padding:12px 16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:13px;font-weight:800;flex-wrap:wrap;gap:6px;">
          <span style="color:#facc15;">VÁN ${idx + 1}${g.duration ? ' · ' + escHtml(g.duration) : ''}${(g.killsA !== '' && g.killsB !== '') ? ` · MẠNG: ${escHtml(g.killsA)} - ${escHtml(g.killsB)}` : ''}</span>
          <span style="color:#10b981;">${g.winnerTeamId ? 'THẮNG: ' + escHtml(getTeamDisplay(g.winnerTeamId)) : 'ĐANG ĐẤU'}${g.mvpPlayer ? ' | MVP: ' + escHtml(g.mvpPlayer) : ''}</span>
        </div>
        <div class="led-draft-row">
          <div>
            <span style="color:#60a5fa;font-weight:800;">Đội A Chọn:</span> ${(g.picksA || []).map(h => `<span class="hero-chip chip-pick">${escHtml(h)}</span>`).join(' ') || '<span style="color:#64748b;">—</span>'}
            ${g.bansA?.length ? `<div style="margin-top:4px;"><span style="color:#94a3b8;">Cấm:</span> ${g.bansA.map(h => `<span class="hero-chip chip-ban">${escHtml(h)}</span>`).join(' ')}</div>` : ''}
          </div>
          <div>
            <span style="color:#f87171;font-weight:800;">Đội B Chọn:</span> ${(g.picksB || []).map(h => `<span class="hero-chip chip-pick">${escHtml(h)}</span>`).join(' ') || '<span style="color:#64748b;">—</span>'}
            ${g.bansB?.length ? `<div style="margin-top:4px;"><span style="color:#94a3b8;">Cấm:</span> ${g.bansB.map(h => `<span class="hero-chip chip-ban">${escHtml(h)}</span>`).join(' ')}</div>` : ''}
          </div>
        </div>
      </div>
    `).join('');

    body.innerHTML = `
      ${annHtml}
      <div class="led-matchup-hero">
        <div class="led-team-box blue">
          <div style="font-size:12px;font-weight:800;color:#60a5fa;letter-spacing:1px;">ĐỘI XANH (SIDE A)${tA?.group ? ' · BẢNG ' + escHtml(tA.group) : ''}</div>
          <div style="font-size:28px;font-weight:900;margin:6px 0 4px;">${escHtml(getTeamDisplay(m.teamAId))}</div>
          ${(tA?.faculty || seatA) ? `<div style="font-size:12.5px;color:#94a3b8;margin-bottom:10px;">${escHtml(tA?.faculty || '')}${seatA ? `${tA?.faculty ? ' · ' : ''}<strong style="color:#facc15;">Ghế ${escHtml(seatA.hallLabel + ' ' + seatA.key)}</strong>` : ''}</div>` : '<div style="margin-bottom:10px;"></div>'}
          ${tA ? listMembers(tA) : ''}
        </div>
        <div class="led-score-center">
          <div style="font-size:13px;font-weight:800;color:#38bdf8;letter-spacing:1.2px;">${escHtml(m.id)} · BO${m.bo}</div>
          <div class="led-score-big">${m.scoreA} : ${m.scoreB}</div>
          <div style="margin-top:10px;font-family:var(--font-mono);font-size:14px;color:#cbd5e1;">
            ${m.stationId ? `${escHtml(m.stationId)} | ` : ''}ID: <strong style="color:#fff;">${escHtml(m.roomId || '—')}</strong> | PW: <strong style="color:#facc15;">${escHtml(m.roomPass || '—')}</strong>
          </div>
        </div>
        <div class="led-team-box red">
          <div style="font-size:12px;font-weight:800;color:#f87171;letter-spacing:1px;">ĐỘI ĐỎ (SIDE B)${tB?.group ? ' · BẢNG ' + escHtml(tB.group) : ''}</div>
          <div style="font-size:28px;font-weight:900;margin:6px 0 4px;">${escHtml(getTeamDisplay(m.teamBId))}</div>
          ${(tB?.faculty || seatB) ? `<div style="font-size:12.5px;color:#94a3b8;margin-bottom:10px;">${escHtml(tB?.faculty || '')}${seatB ? `${tB?.faculty ? ' · ' : ''}<strong style="color:#facc15;">Ghế ${escHtml(seatB.hallLabel + ' ' + seatB.key)}</strong>` : ''}</div>` : '<div style="margin-bottom:10px;"></div>'}
          ${tB ? listMembers(tB) : ''}
        </div>
      </div>
      ${gamesHtml ? `<div style="max-width:1440px;margin:0 auto;display:flex;flex-direction:column;gap:10px;">${gamesHtml}</div>` : ''}
    `;
  }
}

function startLedFireworks() {
  const c = document.getElementById('ledFireworksCanvas');
  if (!c) return;
  c.style.display = 'block';
  const ctx = c.getContext('2d');
  c.width = window.innerWidth; c.height = window.innerHeight;
  const cols = ['#facc15', '#38bdf8', '#10b981', '#ffffff', '#f59e0b'];
  const pts = [];
  const burst = (x, y) => {
    const col = cols[Math.floor(Math.random() * cols.length)];
    for (let i = 0; i < 40; i++) {
      const a = (Math.PI * 2 * i) / 40, sp = 2 + Math.random() * 4.5;
      pts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a: 1, d: 0.015 + Math.random() * 0.01, col });
    }
  };
  let f = 0;
  burst(c.width * 0.25, c.height * 0.25); burst(c.width * 0.75, c.height * 0.25);
  const loop = () => {
    ctx.clearRect(0, 0, c.width, c.height);
    if (f % 45 === 0) burst(c.width * (0.15 + Math.random() * 0.7), c.height * (0.15 + Math.random() * 0.35));
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.a -= p.d;
      if (p.a <= 0) { pts.splice(i, 1); continue; }
      ctx.globalAlpha = p.a; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1; f++;
    ledFwAnimId = requestAnimationFrame(loop);
  };
  if (ledFwAnimId) cancelAnimationFrame(ledFwAnimId);
  loop();
}

window.addEventListener('DOMContentLoaded', () => {
  loadState();
  document.documentElement.setAttribute('data-theme', 'dark');
  parseLedParams();
  ledLastRaw = localStorage.getItem(STORAGE_KEY) || '';
  renderLedStage();
  if (syncChannel) syncChannel.onmessage = () => reloadLedState(true);
  window.addEventListener('storage', e => { if (e.key === STORAGE_KEY) reloadLedState(true); });
  setInterval(() => {
    updateLedClock();
    const cur = localStorage.getItem(STORAGE_KEY) || '';
    if (cur !== ledLastRaw) reloadLedState(true);
  }, 500);
  const hasSync = typeof hasCloudSyncConfigured === 'function' ? hasCloudSyncConfigured() : !!getFirebaseEndpoint();
  if (typeof pullCloudState === 'function' && hasSync) {
    pullCloudState(() => reloadLedState(true));
    setInterval(() => pullCloudState(() => reloadLedState(true)), getFirebaseEndpoint() ? 3000 : 7000);
  }
});
