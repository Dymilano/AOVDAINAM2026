/* ============================================================================
   DAINAM GAMES 2026 — LIÊN QUÂN MOBILE — 4-GROUP (59 TEAM: A16·B16·C14·D13) DE ENGINE
   Group A (30) + B (30) + C (26) + D (24) + Finals SF1/SF2/F3/GF (4) = 114 Matches
   Includes Auto Winner/Loser Routing, Global Ban/Pick Validator, MVP & Penalties
   ============================================================================ */

const GROUP_PAIRS_16 = [
  [1, 16], [8, 9],
  [4, 13], [5, 12],
  [2, 15], [7, 10],
  [3, 14], [6, 11]
];

function createEmptyGame(blueTeamId = null, redTeamId = null) {
  return {
    blueTeamId,
    redTeamId,
    winnerTeamId: null,
    killsA: '',
    killsB: '',
    duration: '',
    mvpPlayer: '',
    bansA: [],
    bansB: [],
    picksA: [],
    picksB: [],
    proofUrl: null,
    proofDriveUrl: null,
    proofFileId: null,
    storage: 'local',
    note: ''
  };
}

function makeMatchObj({
  id, bracket, group = '', roundIndex, roundName, order, bo = 1,
  teamAId = null, teamBId = null, sourceA = '', sourceB = '',
  nextWinMatchId = null, nextWinSlot = null,
  nextLoseMatchId = null, nextLoseSlot = null
}) {
  const games = [];
  for (let i = 0; i < bo; i++) games.push(createEmptyGame(i % 2 === 0 ? teamAId : teamBId, i % 2 === 0 ? teamBId : teamAId));
  return {
    id,
    bracket,
    group,
    roundIndex,
    roundName,
    order,
    bo,
    teamAId,
    teamBId,
    sourceA,
    sourceB,
    scoreA: 0,
    scoreB: 0,
    winnerId: null,
    loserId: null,
    walkover: false,
    nextWinMatchId,
    nextWinSlot,
    nextLoseMatchId,
    nextLoseSlot,
    status: 'scheduled', // 'scheduled' | 'live' | 'completed'
    stationId: '',
    scheduledTime: '',
    roomId: `DNU-${id}`,
    roomPass: '2026',
    refereeName: '',
    pauseCountA: 0,
    pauseCountB: 0,
    note: '',
    games
  };
}

function generateDoubleEliminationBracket(teamIds) {
  const n = teamIds.length;
  if (n === 58 || n === 59) return generate4GroupDoubleElim(teamIds, GROUP_CONFIG);
  if (n === 64) return generate4GroupDoubleElim(teamIds, { A: 16, B: 16, C: 16, D: 16 });
  if (n === 68) return generate68DoubleElimMatches(teamIds);
  // Power-of-two Double Elimination generator (8, 16, 32)
  const validP2 = [8, 16, 32];
  const size = validP2.includes(n) ? n : 32;
  if (n > 64) return generate68DoubleElimMatches(teamIds);

  const pad2 = x => String(x).padStart(2, '0');
  const matches = {};
  const add = obj => { matches[obj.id] = makeMatchObj(obj); };
  const ubRounds = Math.log2(size); // 3 for 8, 4 for 16, 5 for 32, 6 for 64
  const lbRounds = (ubRounds - 1) * 2; // 4 for 8, 6 for 16, 8 for 32, 10 for 64

  const ubRoundName = (r, count) => {
    if (count === 1) return 'UB Chung Kết Nhánh Thắng';
    if (count === 2) return 'UB Bán Kết';
    if (count === 4) return 'UB Tứ Kết';
    return `UB Vòng 1/${count}`;
  };
  const lbRoundName = (r, total, count) => {
    if (r === total) return 'LB Chung Kết Nhánh Thua';
    if (r === total - 1) return 'LB Bán Kết Nhánh Thua';
    if (count === 4 && r % 2 === 0) return 'LB Tứ Kết Nhánh Thua';
    return `LB Vòng ${r}`;
  };

  // Upper Bracket R1..ubRounds
  for (let r = 1; r <= ubRounds; r++) {
    const count = size / Math.pow(2, r);
    const bo = count === 1 ? 5 : (count <= 8 ? 3 : 1);
    const lbDropR = r === 1 ? 1 : (r - 1) * 2;
    for (let i = 1; i <= count; i++) {
      const id = `UB${r}-${pad2(i)}`;
      const isFinalUb = r === ubRounds;
      const nextW = isFinalUb ? 'GF' : `UB${r + 1}-${pad2(Math.ceil(i / 2))}`;
      const nextWSlot = isFinalUb ? 'A' : (i % 2 === 1 ? 'A' : 'B');
      let nextL, nextLSlot;
      if (r === 1) {
        nextL = `LB1-${pad2(Math.ceil(i / 2))}`;
        nextLSlot = i % 2 === 1 ? 'A' : 'B';
      } else {
        const dropIdx = count - i + 1;
        nextL = `LB${lbDropR}-${pad2(dropIdx)}`;
        nextLSlot = 'B';
      }
      add({
        id,
        bracket: 'upper',
        roundIndex: r,
        roundName: ubRoundName(r, count),
        order: i,
        bo,
        teamAId: r === 1 ? (teamIds[i - 1] || null) : null,
        teamBId: r === 1 ? (teamIds[size - i] || null) : null,
        sourceA: r === 1 ? '' : `Thắng UB${r - 1}-${pad2(i * 2 - 1)}`,
        sourceB: r === 1 ? '' : `Thắng UB${r - 1}-${pad2(i * 2)}`,
        nextWinMatchId: nextW,
        nextWinSlot: nextWSlot,
        nextLoseMatchId: nextL,
        nextLoseSlot: nextLSlot
      });
    }
  }

  // Lower Bracket R1..lbRounds
  for (let r = 1; r <= lbRounds; r++) {
    const pairStep = Math.ceil(r / 2);
    const count = size / Math.pow(2, pairStep + 1);
    const halve = r % 2 === 0;
    const bo = r === lbRounds ? 5 : (count <= 8 && r >= lbRounds - 6 ? 3 : 1);
    for (let i = 1; i <= count; i++) {
      const id = `LB${r}-${pad2(i)}`;
      let nextW, nextWSlot;
      if (r === lbRounds) {
        nextW = 'GF'; nextWSlot = 'B';
      } else if (halve) {
        nextW = `LB${r + 1}-${pad2(Math.ceil(i / 2))}`;
        nextWSlot = i % 2 === 1 ? 'A' : 'B';
      } else {
        nextW = `LB${r + 1}-${pad2(i)}`;
        nextWSlot = 'A';
      }
      add({
        id,
        bracket: 'lower',
        roundIndex: r,
        roundName: lbRoundName(r, lbRounds, count),
        order: i,
        bo,
        sourceA: r === 1 ? `Thua UB1-${pad2(i * 2 - 1)}` : 'Nhánh Thua',
        sourceB: r === 1 ? `Thua UB1-${pad2(i * 2)}` : (halve ? 'Rớt từ Nhánh Thắng' : 'Nhánh Thua'),
        nextWinMatchId: nextW,
        nextWinSlot: nextWSlot
      });
    }
  }

  add({
    id: 'GF',
    bracket: 'grand_final',
    roundIndex: lbRounds + 1,
    roundName: 'CHUNG KẾT TỔNG',
    order: 1,
    bo: 5,
    sourceA: `Vô địch Nhánh Thắng (UB${ubRounds}-01)`,
    sourceB: `Vô địch Nhánh Thua (LB${lbRounds}-01)`
  });

  return matches;
}

function generateSingleGroupDoubleElim(groupCode, teamIds, groupIndex = 0, groupSize = null) {
  const pad2 = x => String(x).padStart(2, '0');
  const px = id => `${groupCode}-${id}`;
  const matches = {};
  const add = obj => {
    obj.group = groupCode;
    obj.roomId = `DNU-${obj.id}`;
    matches[obj.id] = makeMatchObj(obj);
  };

  const cap = groupSize || (typeof GROUP_CONFIG !== 'undefined' && GROUP_CONFIG[groupCode]) || 16;

  // Standard 16-seed bracket pairing; only slots beyond `cap` (C=14, D=13) are structural BYEs
  const pairs16 = GROUP_PAIRS_16;

  const isBye = {};
  const byeWinner = {};
  const ub1Data = {};

  for (let i = 1; i <= 8; i++) {
    const [sA, sB] = pairs16[i - 1];
    const aId = (sA <= cap && teamIds[sA - 1]) ? teamIds[sA - 1] : null;
    const bId = (sB <= cap && teamIds[sB - 1]) ? teamIds[sB - 1] : null;
    isBye[i] = (sA > cap) || (sB > cap);
    byeWinner[i] = isBye[i] ? (sA <= cap ? aId : bId) : null;
    ub1Data[i] = { aId, bId, sA, sB };
  }

  // Pair UB1 losers into LB1 (k=1..4) and fold BYEs directly into LB2 Slot A
  const lb2SourceA = {};
  for (let k = 1; k <= 4; k++) {
    const u1 = 2 * k - 1;
    const u2 = 2 * k;
    const real1 = !isBye[u1];
    const real2 = !isBye[u2];

    if (real1 && real2) {
      const lb1Id = px(`LB1-${pad2(k)}`);
      add({
        id: lb1Id,
        bracket: 'lower',
        roundIndex: 1,
        roundName: `Bảng ${groupCode} · LB Vòng 1`,
        order: k,
        bo: 1,
        sourceA: `Thua ${px(`UB1-${pad2(u1)}`)}`,
        sourceB: `Thua ${px(`UB1-${pad2(u2)}`)}`,
        nextWinMatchId: px(`LB2-${pad2(k)}`),
        nextWinSlot: 'A'
      });
      ub1Data[u1].nextLoseMatchId = lb1Id;
      ub1Data[u1].nextLoseSlot = 'A';
      ub1Data[u2].nextLoseMatchId = lb1Id;
      ub1Data[u2].nextLoseSlot = 'B';
      lb2SourceA[k] = `Thắng ${lb1Id}`;
    } else if (real1 || real2) {
      const realU = real1 ? u1 : u2;
      const lb2Id = px(`LB2-${pad2(k)}`);
      ub1Data[realU].nextLoseMatchId = lb2Id;
      ub1Data[realU].nextLoseSlot = 'A';
      lb2SourceA[k] = `Thua ${px(`UB1-${pad2(realU)}`)}`;
    } else {
      lb2SourceA[k] = 'Trống (BYE)';
    }
  }

  // 1. UB1 (real matches only)
  for (let i = 1; i <= 8; i++) {
    if (isBye[i]) continue;
    add({
      id: px(`UB1-${pad2(i)}`),
      bracket: 'upper',
      roundIndex: 1,
      roundName: `Bảng ${groupCode} · UB Vòng 1/8`,
      order: i,
      bo: 1,
      teamAId: ub1Data[i].aId,
      teamBId: ub1Data[i].bId,
      sourceA: ub1Data[i].aId ? '' : `Chờ gán VT #${ub1Data[i].sA}`,
      sourceB: ub1Data[i].bId ? '' : `Chờ gán VT #${ub1Data[i].sB}`,
      nextWinMatchId: px(`UB2-${pad2(Math.ceil(i / 2))}`),
      nextWinSlot: i % 2 === 1 ? 'A' : 'B',
      nextLoseMatchId: ub1Data[i].nextLoseMatchId || null,
      nextLoseSlot: ub1Data[i].nextLoseSlot || null
    });
  }

  // 2. UB2 (4 matches)
  for (let j = 1; j <= 4; j++) {
    const u1 = 2 * j - 1;
    const u2 = 2 * j;
    const dropIdx = 4 - j + 1;
    add({
      id: px(`UB2-${pad2(j)}`),
      bracket: 'upper',
      roundIndex: 2,
      roundName: `Bảng ${groupCode} · UB Tứ Kết`,
      order: j,
      bo: 3,
      teamAId: isBye[u1] ? byeWinner[u1] : null,
      teamBId: isBye[u2] ? byeWinner[u2] : null,
      sourceA: isBye[u1] ? 'Miễn vòng 1 (BYE)' : `Thắng ${px(`UB1-${pad2(u1)}`)}`,
      sourceB: isBye[u2] ? 'Miễn vòng 1 (BYE)' : `Thắng ${px(`UB1-${pad2(u2)}`)}`,
      nextWinMatchId: px(`UB3-${pad2(Math.ceil(j / 2))}`),
      nextWinSlot: j % 2 === 1 ? 'A' : 'B',
      nextLoseMatchId: px(`LB2-${pad2(dropIdx)}`),
      nextLoseSlot: 'B'
    });
  }

  // 3. UB3 (2 matches)
  for (let j = 1; j <= 2; j++) {
    const dropIdx = 2 - j + 1;
    add({
      id: px(`UB3-${pad2(j)}`),
      bracket: 'upper',
      roundIndex: 3,
      roundName: `Bảng ${groupCode} · UB Bán Kết`,
      order: j,
      bo: 3,
      sourceA: `Thắng ${px(`UB2-${pad2(j * 2 - 1)}`)}`,
      sourceB: `Thắng ${px(`UB2-${pad2(j * 2)}`)}`,
      nextWinMatchId: px('UB4-01'),
      nextWinSlot: j === 1 ? 'A' : 'B',
      nextLoseMatchId: px(`LB4-${pad2(dropIdx)}`),
      nextLoseSlot: 'B'
    });
  }

  // 4. UB4 (1 match — Upper Bracket Final)
  add({
    id: px('UB4-01'),
    bracket: 'upper',
    roundIndex: 4,
    roundName: `Bảng ${groupCode} · UB Chung Kết Nhánh Thắng`,
    order: 1,
    bo: 3,
    sourceA: `Thắng ${px('UB3-01')}`,
    sourceB: `Thắng ${px('UB3-02')}`,
    nextWinMatchId: px('GF'),
    nextWinSlot: 'A',
    nextLoseMatchId: px('LB6-01'),
    nextLoseSlot: 'B'
  });

  // 5. LB2 (4 matches)
  for (let k = 1; k <= 4; k++) {
    add({
      id: px(`LB2-${pad2(k)}`),
      bracket: 'lower',
      roundIndex: 2,
      roundName: `Bảng ${groupCode} · LB Vòng 2`,
      order: k,
      bo: 1,
      sourceA: lb2SourceA[k],
      sourceB: `Thua ${px(`UB2-${pad2(4 - k + 1)}`)}`,
      nextWinMatchId: px(`LB3-${pad2(Math.ceil(k / 2))}`),
      nextWinSlot: k % 2 === 1 ? 'A' : 'B'
    });
  }

  // 6. LB3 (2 matches)
  for (let k = 1; k <= 2; k++) {
    add({
      id: px(`LB3-${pad2(k)}`),
      bracket: 'lower',
      roundIndex: 3,
      roundName: `Bảng ${groupCode} · LB Vòng 3`,
      order: k,
      bo: 3,
      sourceA: `Thắng ${px(`LB2-${pad2(k * 2 - 1)}`)}`,
      sourceB: `Thắng ${px(`LB2-${pad2(k * 2)}`)}`,
      nextWinMatchId: px(`LB4-${pad2(k)}`),
      nextWinSlot: 'A'
    });
  }

  // 7. LB4 (2 matches)
  for (let k = 1; k <= 2; k++) {
    add({
      id: px(`LB4-${pad2(k)}`),
      bracket: 'lower',
      roundIndex: 4,
      roundName: `Bảng ${groupCode} · LB Tứ Kết Nhánh Thua`,
      order: k,
      bo: 3,
      sourceA: `Thắng ${px(`LB3-${pad2(k)}`)}`,
      sourceB: `Thua ${px(`UB3-${pad2(2 - k + 1)}`)}`,
      nextWinMatchId: px('LB5-01'),
      nextWinSlot: k === 1 ? 'A' : 'B'
    });
  }

  // 8. LB5 (1 match)
  add({
    id: px('LB5-01'),
    bracket: 'lower',
    roundIndex: 5,
    roundName: `Bảng ${groupCode} · LB Bán Kết Nhánh Thua`,
    order: 1,
    bo: 3,
    sourceA: `Thắng ${px('LB4-01')}`,
    sourceB: `Thắng ${px('LB4-02')}`,
    nextWinMatchId: px('LB6-01'),
    nextWinSlot: 'A'
  });

  // 9. LB6 (1 match — Lower Bracket Final)
  add({
    id: px('LB6-01'),
    bracket: 'lower',
    roundIndex: 6,
    roundName: `Bảng ${groupCode} · LB Chung Kết Nhánh Thua`,
    order: 1,
    bo: 3,
    sourceA: `Thắng ${px('LB5-01')}`,
    sourceB: `Thua ${px('UB4-01')}`,
    nextWinMatchId: px('GF'),
    nextWinSlot: 'B'
  });

  // 10. Group Final (Winner -> SF1/SF2, Loser eliminated as Top 5-8)
  add({
    id: px('GF'),
    bracket: 'group_final',
    roundIndex: 7,
    roundName: `Bảng ${groupCode} · Chung Kết Bảng`,
    order: groupIndex + 1,
    bo: 3,
    sourceA: `Vô địch Nhánh Thắng (${px('UB4-01')})`,
    sourceB: `Vô địch Nhánh Thua (${px('LB6-01')})`,
    nextWinMatchId: groupIndex < 2 ? 'SF1' : 'SF2',
    nextWinSlot: groupIndex % 2 === 0 ? 'A' : 'B'
  });

  return matches;
}

function generate4GroupDoubleElim(teamIdsOrBuckets, groupSizes = null) {
  const groups = ['A', 'B', 'C', 'D'];
  const all = {};
  let buckets = {};

  if (Array.isArray(teamIdsOrBuckets)) {
    const sizes = groupSizes || (teamIdsOrBuckets.length === 64 ? { A: 16, B: 16, C: 16, D: 16 } : GROUP_CONFIG);
    let cursor = 0;
    groups.forEach(g => {
      const sz = sizes[g] || 0;
      buckets[g] = teamIdsOrBuckets.slice(cursor, cursor + sz);
      cursor += sz;
    });
  } else {
    buckets = teamIdsOrBuckets || {};
  }

  groups.forEach((g, gi) => {
    const sz = (groupSizes && groupSizes[g]) || (typeof GROUP_CONFIG !== 'undefined' && GROUP_CONFIG[g]) || 16;
    const sub = generateSingleGroupDoubleElim(g, buckets[g] || [], gi, sz);
    Object.assign(all, sub);
  });

  const sf = (id, order, a, b, nextWinSlot, nextLoseSlot) => makeMatchObj({
    id, bracket: 'grand_final', roundIndex: 1, roundName: 'Bán Kết Tổng', order, bo: 3,
    sourceA: a, sourceB: b,
    nextWinMatchId: 'GF', nextWinSlot,
    nextLoseMatchId: 'F3', nextLoseSlot
  });
  all['SF1'] = sf('SF1', 1, 'Vô địch Bảng A', 'Vô địch Bảng B', 'A', 'A');
  all['SF2'] = sf('SF2', 2, 'Vô địch Bảng C', 'Vô địch Bảng D', 'B', 'B');
  all['F3'] = makeMatchObj({
    id: 'F3', bracket: 'grand_final', roundIndex: 2, roundName: 'Tranh Hạng Ba', order: 1, bo: 3,
    sourceA: 'Thua Bán Kết 1', sourceB: 'Thua Bán Kết 2'
  });
  all['GF'] = makeMatchObj({
    id: 'GF', bracket: 'grand_final', roundIndex: 2, roundName: 'CHUNG KẾT TỔNG', order: 2, bo: 5,
    sourceA: 'Thắng Bán Kết 1', sourceB: 'Thắng Bán Kết 2'
  });
  Object.values(all).forEach(m => { if (m.group === undefined) m.group = ''; });
  return all;
}

function generate68DoubleElimMatches(teamIds) {
  const pad2 = n => String(n).padStart(2, '0');
  const matches = {};
  const add = obj => { matches[obj.id] = makeMatchObj(obj); };

  // 1. PLAY-IN (4 matches: Seeds 61..68 -> 4 winners into UB1-01..04 slot B; 4 losers into LB0-01..04 slot A)
  for (let i = 1; i <= 4; i++) {
    const id = `PI-${pad2(i)}`;
    add({
      id,
      bracket: 'playin',
      roundIndex: 0,
      roundName: 'Vòng Sơ Loại (68→64)',
      order: i,
      bo: 1,
      teamAId: teamIds[60 + (i - 1)] || null, // Seed 61..64
      teamBId: teamIds[67 - (i - 1)] || null, // Seed 68..65
      nextWinMatchId: `UB1-${pad2(i)}`,
      nextWinSlot: 'B',
      nextLoseMatchId: `LB0-${pad2(i)}`,
      nextLoseSlot: 'A'
    });
  }

  // 2. UPPER BRACKET ROUND 1 (UB1: 32 matches, 64 -> 32)
  // Matches 1..4: Seed 1..4 vs Winner PI-01..04 -> Loser drops to LB0-01..04 slot B
  // Matches 5..32: Seeds 5..60 paired (5 vs 60, 6 vs 59, ..., 32 vs 33) -> 28 losers fill remaining 28 slots of LB1 (LB1-01..04 slot B + LB1-05..16 slots A & B)
  const lb1OpenSlots = [];
  for (let i = 1; i <= 4; i++) lb1OpenSlots.push({ mid: `LB1-${pad2(i)}`, slot: 'B' });
  for (let i = 5; i <= 16; i++) {
    lb1OpenSlots.push({ mid: `LB1-${pad2(i)}`, slot: 'A' });
    lb1OpenSlots.push({ mid: `LB1-${pad2(i)}`, slot: 'B' });
  }
  // Exact count check: 4 + 12*2 = 28 slots!

  let lb1Cursor = 0;
  for (let i = 1; i <= 32; i++) {
    const id = `UB1-${pad2(i)}`;
    const nextW = `UB2-${pad2(Math.ceil(i / 2))}`;
    const nextWSlot = i % 2 === 1 ? 'A' : 'B';

    let teamAId = null, teamBId = null, sourceB = '';
    let nextL = null, nextLSlot = null;

    if (i <= 4) {
      teamAId = teamIds[i - 1] || null; // Seed 1..4
      teamBId = null;
      sourceB = `Thắng PI-${pad2(i)}`;
      nextL = `LB0-${pad2(i)}`;
      nextLSlot = 'B';
    } else {
      const topSeedIdx = i - 1;       // 4..31 (Seeds 5..32)
      const botSeedIdx = 63 - i;      // 58..31? Wait: i=5 -> 59 (Seed 60), i=32 -> 32 (Seed 33)!
      teamAId = teamIds[topSeedIdx] || null;
      teamBId = teamIds[64 - i] || null; // i=5 -> idx 59 (Seed 60), i=32 -> idx 32 (Seed 33) -> exact 28 pairs!
      const dst = lb1OpenSlots[lb1Cursor++];
      nextL = dst.mid;
      nextLSlot = dst.slot;
    }

    add({
      id,
      bracket: 'upper',
      roundIndex: 1,
      roundName: 'UB Vòng 1/32',
      order: i,
      bo: 1,
      teamAId,
      teamBId,
      sourceB,
      nextWinMatchId: nextW,
      nextWinSlot: nextWSlot,
      nextLoseMatchId: nextL,
      nextLoseSlot: nextLSlot
    });
  }

  // 3. UPPER BRACKET ROUND 2..6
  const ubDefs = [
    { r: 2, count: 16, name: 'UB Vòng 1/16', bo: 1, lbDropRound: 2 },
    { r: 3, count: 8,  name: 'UB Vòng 1/8',  bo: 3, lbDropRound: 4 },
    { r: 4, count: 4,  name: 'UB Tứ Kết',    bo: 3, lbDropRound: 6 },
    { r: 5, count: 2,  name: 'UB Bán Kết',   bo: 3, lbDropRound: 8 },
    { r: 6, count: 1,  name: 'UB Chung Kết Nhánh Thắng', bo: 5, lbDropRound: 10 }
  ];

  ubDefs.forEach(def => {
    for (let i = 1; i <= def.count; i++) {
      const id = `UB${def.r}-${pad2(i)}`;
      const isFinalUb = def.r === 6;
      const nextW = isFinalUb ? 'GF' : `UB${def.r + 1}-${pad2(Math.ceil(i / 2))}`;
      const nextWSlot = isFinalUb ? 'A' : (i % 2 === 1 ? 'A' : 'B');
      // Reverse cross-seeding into LB to avoid instant rematches
      const lbDropIdx = def.count - i + 1;
      const nextL = `LB${def.lbDropRound}-${pad2(lbDropIdx)}`;

      add({
        id,
        bracket: 'upper',
        roundIndex: def.r,
        roundName: def.name,
        order: i,
        bo: def.bo,
        sourceA: `Thắng UB${def.r - 1}-${pad2(i * 2 - 1)}`,
        sourceB: `Thắng UB${def.r - 1}-${pad2(i * 2)}`,
        nextWinMatchId: nextW,
        nextWinSlot: nextWSlot,
        nextLoseMatchId: nextL,
        nextLoseSlot: 'B'
      });
    }
  });

  // 4. LOWER BRACKET ROUND 0 (LB0: 4 matches — PI losers vs UB1-01..04 losers -> Winners to LB1-01..04 slot A)
  for (let i = 1; i <= 4; i++) {
    add({
      id: `LB0-${pad2(i)}`,
      bracket: 'lower',
      roundIndex: 0,
      roundName: 'LB Sơ Loại',
      order: i,
      bo: 1,
      sourceA: `Thua PI-${pad2(i)}`,
      sourceB: `Thua UB1-${pad2(i)}`,
      nextWinMatchId: `LB1-${pad2(i)}`,
      nextWinSlot: 'A'
    });
  }

  // 5. LOWER BRACKET ROUNDS 1..10
  const lbDefs = [
    { r: 1,  count: 16, name: 'LB Vòng 1', bo: 1, halve: false },
    { r: 2,  count: 16, name: 'LB Vòng 2', bo: 1, halve: true  },
    { r: 3,  count: 8,  name: 'LB Vòng 3', bo: 1, halve: false },
    { r: 4,  count: 8,  name: 'LB Vòng 4', bo: 3, halve: true  },
    { r: 5,  count: 4,  name: 'LB Vòng 5', bo: 3, halve: false },
    { r: 6,  count: 4,  name: 'LB Tứ Kết Nhánh Thua', bo: 3, halve: true  },
    { r: 7,  count: 2,  name: 'LB Vòng 7', bo: 3, halve: false },
    { r: 8,  count: 2,  name: 'LB Vòng 8', bo: 3, halve: true  },
    { r: 9,  count: 1,  name: 'LB Bán Kết Nhánh Thua', bo: 3, halve: false },
    { r: 10, count: 1,  name: 'LB Chung Kết Nhánh Thua', bo: 5, halve: false }
  ];

  lbDefs.forEach(def => {
    for (let i = 1; i <= def.count; i++) {
      const id = `LB${def.r}-${pad2(i)}`;
      let nextW = null, nextWSlot = 'A';
      if (def.r === 10) {
        nextW = 'GF';
        nextWSlot = 'B';
      } else if (def.halve) {
        nextW = `LB${def.r + 1}-${pad2(Math.ceil(i / 2))}`;
        nextWSlot = i % 2 === 1 ? 'A' : 'B';
      } else {
        nextW = `LB${def.r + 1}-${pad2(i)}`;
        nextWSlot = 'A';
      }
      add({
        id,
        bracket: 'lower',
        roundIndex: def.r,
        roundName: def.name,
        order: i,
        bo: def.bo,
        sourceA: def.r === 1 && i <= 4 ? `Thắng LB0-${pad2(i)}` : `Nhánh Thua`,
        sourceB: def.r % 2 === 0 ? `Rớt từ Nhánh Thắng` : `Nhánh Thua`,
        nextWinMatchId: nextW,
        nextWinSlot: nextWSlot
      });
    }
  });

  // 6. GRAND FINAL (Chung Kết Tổng — BO5 / BO7)
  add({
    id: 'GF',
    bracket: 'grand_final',
    roundIndex: 11,
    roundName: 'CHUNG KẾT TỔNG',
    order: 1,
    bo: 5,
    sourceA: 'Vô địch Nhánh Thắng (UB6-01)',
    sourceB: 'Vô địch Nhánh Thua (LB10-01)'
  });

  return matches;
}

function getTeamDisplay(teamId, fallback = 'Chờ xác định') {
  if (!teamId || !STATE?.teams?.[teamId]) return fallback;
  const t = STATE.teams[teamId];
  return t.tag ? `[${t.tag}] ${t.name}` : t.name;
}

function ensureMatchGamesLength(match) {
  if (!match) return;
  const target = Math.max(1, Number(match.bo) || 1);
  if (!Array.isArray(match.games)) match.games = [];
  while (match.games.length < target) {
    const idx = match.games.length;
    match.games.push(createEmptyGame(idx % 2 === 0 ? match.teamAId : match.teamBId, idx % 2 === 0 ? match.teamBId : match.teamAId));
  }
  if (match.games.length > target) match.games.length = target;
}

function syncMatchGameSides(match) {
  if (!match || !Array.isArray(match.games)) return;
  match.games.forEach((g, idx) => {
    const validIds = [match.teamAId, match.teamBId].filter(Boolean);
    const blueValid = g.blueTeamId && validIds.includes(g.blueTeamId);
    const redValid = g.redTeamId && validIds.includes(g.redTeamId);
    if (!blueValid || !redValid || (g.blueTeamId && g.blueTeamId === g.redTeamId)) {
      g.blueTeamId = idx % 2 === 0 ? match.teamAId : match.teamBId;
      g.redTeamId = idx % 2 === 0 ? match.teamBId : match.teamAId;
    }
  });
}

function recalculateMatchAndPropagate(matchId, depth = 0) {
  if (depth > 25) return;
  const m = STATE?.matches?.[matchId];
  if (!m) return;
  ensureMatchGamesLength(m);
  syncMatchGameSides(m);

  let sA = 0, sB = 0;
  m.games.forEach(g => {
    if (g.winnerTeamId && g.winnerTeamId === m.teamAId) sA++;
    else if (g.winnerTeamId && g.winnerTeamId === m.teamBId) sB++;
  });
  m.scoreA = sA;
  m.scoreB = sB;

  const needWins = Math.floor((Number(m.bo) || 1) / 2) + 1;
  const oldWinner = m.winnerId;
  const oldLoser = m.loserId;

  if (m.teamAId && sA >= needWins) {
    m.winnerId = m.teamAId;
    m.loserId = m.teamBId;
    m.status = 'completed';
  } else if (m.teamBId && sB >= needWins) {
    m.winnerId = m.teamBId;
    m.loserId = m.teamAId;
    m.status = 'completed';
  } else {
    m.winnerId = null;
    m.loserId = null;
    m.walkover = false;
    if (sA > 0 || sB > 0) m.status = 'live';
    else if (m.status === 'completed') m.status = 'scheduled';
  }

  // Propagate winner to nextWinMatchId
  if (m.nextWinMatchId && STATE.matches[m.nextWinMatchId]) {
    const nm = STATE.matches[m.nextWinMatchId];
    const field = m.nextWinSlot === 'B' ? 'teamBId' : 'teamAId';
    const prevVal = nm[field];
    if (m.winnerId) {
      nm[field] = m.winnerId;
    } else if (oldWinner && nm[field] === oldWinner) {
      nm[field] = null;
    }
    if (nm[field] !== prevVal) {
      syncMatchGameSides(nm);
      recalculateMatchAndPropagate(nm.id, depth + 1);
    }
  }

  // Propagate loser to nextLoseMatchId (Double Elimination drop!)
  if (m.nextLoseMatchId && STATE.matches[m.nextLoseMatchId]) {
    const lm = STATE.matches[m.nextLoseMatchId];
    const field = m.nextLoseSlot === 'B' ? 'teamBId' : 'teamAId';
    const prevVal = lm[field];
    if (m.loserId) {
      lm[field] = m.loserId;
    } else if (oldLoser && lm[field] === oldLoser) {
      lm[field] = null;
    }
    if (lm[field] !== prevVal) {
      syncMatchGameSides(lm);
      recalculateMatchAndPropagate(lm.id, depth + 1);
    }
  }
}

function applyMatchWalkover(matchId, winningSide) {
  const m = STATE?.matches?.[matchId];
  if (!m) return false;
  const winId = winningSide === 'A' ? m.teamAId : m.teamBId;
  if (!winId) return false;
  ensureMatchGamesLength(m);
  const needWins = Math.floor((Number(m.bo) || 1) / 2) + 1;
  m.games.forEach((g, idx) => {
    g.winnerTeamId = idx < needWins ? winId : null;
  });
  m.walkover = true;
  m.note = (m.note ? m.note + ' | ' : '') + `Xử thắng W.O. cho ${getTeamDisplay(winId)}`;
  recalculateMatchAndPropagate(matchId);
  return true;
}

/* ==================== GLOBAL BAN / PICK VALIDATOR ==================== */
function getGlobalBanPickState(match, currentGameIdx) {
  const enabled = STATE?.settings?.globalBanPick !== false;
  const deciderFree = STATE?.settings?.deciderFreePick !== false;
  const isDeciderGame = match.bo >= 5 && currentGameIdx === match.bo - 1;
  const freeDecider = deciderFree && isDeciderGame;

  const usedByA = {}; // { heroName: gameNum }
  const usedByB = {};
  (match.games || []).forEach((g, idx) => {
    if (idx >= currentGameIdx) return;
    (g.picksA || []).forEach(h => { if (h && !usedByA[h]) usedByA[h] = idx + 1; });
    (g.picksB || []).forEach(h => { if (h && !usedByB[h]) usedByB[h] = idx + 1; });
  });

  const cur = match.games?.[currentGameIdx] || { picksA: [], picksB: [] };
  const conflictsA = [];
  const conflictsB = [];

  if (enabled && !freeDecider) {
    (cur.picksA || []).forEach(h => {
      if (usedByA[h]) conflictsA.push({ hero: h, prevGame: usedByA[h] });
    });
    (cur.picksB || []).forEach(h => {
      if (usedByB[h]) conflictsB.push({ hero: h, prevGame: usedByB[h] });
    });
  }

  return {
    enabled,
    freeDecider,
    usedByA,
    usedByB,
    conflictsA,
    conflictsB,
    hasConflict: conflictsA.length > 0 || conflictsB.length > 0
  };
}

/* ==================== TEAM CHECK-IN, ACTIVE MATCH, MVP & PENALTIES ==================== */
function getTeamCheckinCounts(teamId) {
  const t = STATE?.teams?.[teamId];
  if (!t) return { checkedIn: 0, totalMain: 5, ready: false };
  const main = (t.members || []).slice(0, 5);
  const subsChecked = (t.members || []).slice(5).filter(m => m.status === 'checked_in').length;
  const mainChecked = main.filter(m => m.status === 'checked_in').length;
  const totalReady = Math.min(5, mainChecked + subsChecked);
  return { checkedIn: totalReady, mainChecked, subsChecked, totalMain: 5, ready: totalReady >= 5 };
}

function findTeamActiveMatch(teamId) {
  const all = Object.values(STATE?.matches || {}).filter(m => m.teamAId === teamId || m.teamBId === teamId);
  const live = all.find(m => m.status === 'live');
  if (live) return live;
  const sched = all.find(m => m.status === 'scheduled');
  if (sched) return sched;
  return all[all.length - 1] || null;
}

function computeMvpLeaderboard() {
  const map = {};
  Object.values(STATE?.matches || {}).forEach(m => {
    (m.games || []).forEach(g => {
      const nm = (g.mvpPlayer || '').trim();
      if (!nm) return;
      map[nm] = (map[nm] || 0) + 1;
    });
  });
  return Object.entries(map)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi'));
}

function getTeamDepositBase(teamId) {
  const t = STATE?.teams?.[teamId];
  if (t && t.deposit !== null && t.deposit !== undefined && t.deposit !== '') return Number(t.deposit);
  return Number(STATE?.settings?.defaultDeposit ?? 200000);
}

function evaluateTeamViolation(teamId, ruleCode, opts = {}) {
  const rulesList = typeof getPenaltyRules === 'function' ? getPenaltyRules() : AOV_PENALTY_RULES;
  const rule = rulesList.find(r => r.code === ruleCode) || rulesList[0];
  const prevCount = (STATE?.violations || []).filter(v => v.teamId === teamId && v.ruleCode === ruleCode).length;
  const offenseCount = prevCount + 1;
  const baseDeposit = getTeamDepositBase(teamId);
  const lateType = opts.lateType || (opts.lateOver30 ? 'bo3_repeat_dq' : 'bo1_10_15');
  const memberCount = Math.max(1, Math.min(5, Number(opts.memberCount) || 1));
  const dupInMap = !!opts.dupInMap;

  let fineAmount = 0, finePercent = 0, disqualify = false, actionSummary = '';

  switch (ruleCode) {
    case 'LATE':
      if (lateType === 'bo1_10_15') {
        fineAmount = 50000;
        actionSummary = 'Đánh BO1 — Muộn 10–15 phút -> Trừ 50.000đ cọc';
      } else if (lateType === 'bo1_over15') {
        fineAmount = 0;
        actionSummary = 'Đánh BO1 — Muộn quá 15 phút / thiếu người -> Xử thua cả trận';
      } else if (lateType === 'bo3_10_15') {
        fineAmount = Math.min(50000, memberCount * 20000);
        actionSummary = `Đánh BO3/BO5 — Muộn 10–15 phút (${memberCount} TV) -> Trừ ${formatVnd(fineAmount)} (20k/TV, tối đa 50k) + Xử thua 1 ván`;
      } else if (lateType === 'bo3_over20') {
        if (offenseCount >= 2) {
          disqualify = true;
          actionSummary = `Đánh BO3/BO5 — Tái phạm muộn quá 20 phút (Lần ${offenseCount}) -> Loại khỏi giải (DQ)`;
        } else {
          fineAmount = 0;
          actionSummary = 'Đánh BO3/BO5 — Muộn quá 20 phút -> Xử thua cả trận';
        }
      } else {
        disqualify = true;
        actionSummary = 'Đánh BO3/BO5 — Tái phạm muộn quá 20 phút -> Loại khỏi giải (DQ)';
      }
      break;
    case 'DUP_HERO':
    case 'DUP_HERO_GBP':
      if (offenseCount === 1 && !dupInMap) {
        fineAmount = 50000;
        actionSummary = 'Lần 1 (phát hiện trước khi vào trận): Tạo lại phòng Ban/Pick + mất 1 lượt Cấm + Trừ 50.000đ cọc';
      } else {
        fineAmount = 100000;
        actionSummary = `${dupInMap ? 'Đã load vào bản đồ mới phát hiện' : `Lần ${offenseCount}`}: Xử thua ván đấu đó + Trừ 100.000đ cọc`;
      }
      break;
    case 'WRONG_PAUSE':
    case 'BAD_PAUSE':
      if (offenseCount === 1) {
        fineAmount = 30000;
        actionSummary = 'Lần 1: Cảnh cáo + Trừ 30.000đ từ cọc';
      } else if (offenseCount === 2) {
        fineAmount = 50000;
        actionSummary = 'Lần 2: Trừ 50.000đ từ cọc';
      } else {
        fineAmount = 100000;
        actionSummary = `Lần ${offenseCount}: Xử thua ván đấu đó + Trừ 100.000đ từ cọc`;
      }
      break;
    case 'WRONG_ACC':
      if (offenseCount === 1) {
        fineAmount = 50000;
        actionSummary = 'Lần 1: Cảnh cáo + Trừ 50.000đ từ cọc';
      } else if (offenseCount === 2) {
        fineAmount = 100000;
        actionSummary = 'Lần 2: Xử thua ván đấu + Trừ 100.000đ từ cọc';
      } else {
        disqualify = true;
        actionSummary = `Lần ${offenseCount}: Loại khỏi giải (DQ)`;
      }
      break;
    case 'CHAT_TOXIC':
    case 'TOXIC_CHAT':
      if (offenseCount === 1) {
        fineAmount = 50000;
        actionSummary = 'Lần 1: Cảnh cáo + Trừ 50.000đ từ cọc';
      } else if (offenseCount === 2) {
        fineAmount = 100000;
        actionSummary = 'Lần 2: Trừ 100.000đ từ cọc (xử thua ván đấu nếu thái độ nghiêm trọng)';
      } else {
        disqualify = true;
        actionSummary = `Lần ${offenseCount}: Loại khỏi giải (DQ)`;
      }
      break;
    case 'TAUNT_EMOTE':
      if (offenseCount === 1) {
        fineAmount = memberCount * 20000;
        actionSummary = `Lần 1 (${memberCount} TV vi phạm): Cảnh cáo + Trừ ${formatVnd(fineAmount)} (20k/thành viên)`;
      } else {
        fineAmount = 50000;
        actionSummary = `Lần ${offenseCount}: Trừ 50.000đ/lần từ cọc`;
      }
      break;
    case 'OFFLINE_DEVICE':
      if (offenseCount === 1) {
        fineAmount = 30000;
        actionSummary = 'Lần 1: Cảnh cáo + Trừ 30.000đ từ cọc';
      } else {
        fineAmount = 50000;
        actionSummary = `Lần ${offenseCount}: Trừ 50.000đ từ cọc (xử thua ván đấu nếu cố tình nghe lén/nhìn trộm màn hình)`;
      }
      break;
    case 'BUG_ABUSE':
      if (offenseCount === 1) {
        fineAmount = 100000;
        actionSummary = 'Lần 1: Xử thua ván đấu đó + Trừ 100.000đ từ cọc';
      } else {
        disqualify = true;
        actionSummary = `Lần ${offenseCount}: Loại cả đội khỏi giải (DQ)`;
      }
      break;
    case 'VIOLENCE_DAMAGE':
      disqualify = true;
      actionSummary = 'Loại cả đội khỏi giải ngay lập tức (DQ) + đội vi phạm tự chịu toàn bộ chi phí đền bù thiệt hại vật chất thực tế';
      break;
    case 'IMPERSONATE':
      disqualify = true;
      actionSummary = 'Loại cả đội khỏi giải ngay lập tức (DQ) + tước toàn bộ danh hiệu và giải thưởng nếu phát hiện sau giải';
      break;
    case 'CHEAT_TOOL':
    case 'CHEAT_MAPHACK':
      disqualify = true;
      actionSummary = 'Loại cả đội khỏi giải ngay lập tức (DQ) + cấm thi đấu các mùa giải tiếp theo của Dainam Games';
      break;
    case 'TEAMING':
    case 'MATCH_FIXING':
      disqualify = true;
      actionSummary = 'Loại cả đội khỏi giải ngay lập tức (DQ) + cấm thi đấu vĩnh viễn khỏi hệ thống giải';
      break;
    case 'QUIT':
    case 'QUIT_FORFEIT':
      disqualify = true;
      actionSummary = 'Tự ý bỏ giải / bỏ trận -> Loại khỏi giải (DQ)';
      break;
    default:
      disqualify = !!rule.defaultDisqualify;
      fineAmount = disqualify ? baseDeposit : Math.max(0, Number(rule.defaultFine ?? 50000));
      actionSummary = rule.lines?.[0] || rule.summary || `${rule.title} -> Xử phạt theo quyết định BTC`;
      break;
  }

  // Mọi trường hợp DQ tự động tịch thu 100% cọc (toàn bộ cọc còn lại)
  if (disqualify && fineAmount < baseDeposit) {
    finePercent = 100;
    fineAmount = baseDeposit;
    actionSummary += ` + Tịch thu 100% cọc (${formatVnd(baseDeposit)})`;
  }

  return { rule, offenseCount, baseDeposit, fineAmount, finePercent, disqualify, actionSummary };
}

function getTeamViolationSummary(teamId) {
  const list = (STATE?.violations || []).filter(v => v.teamId === teamId);
  const depositBase = getTeamDepositBase(teamId);
  let totalFine = 0;
  let fullForfeit = STATE?.teams?.[teamId]?.status === 'dq';
  list.forEach(v => {
    if (v.finePercent === 100 || v.disqualified) fullForfeit = true;
    totalFine += Number(v.fineAmount || 0);
  });
  const effectiveFine = fullForfeit ? depositBase : Math.min(depositBase, totalFine);
  return {
    count: list.length,
    depositBase,
    totalFine: effectiveFine,
    depositRemaining: Math.max(0, depositBase - effectiveFine),
    isDQ: fullForfeit
  };
}

/* ==================== HERO META ANALYTICS, TEAM HISTORY & FINAL STANDINGS ==================== */
function computeHeroMetaStats() {
  const stats = {};
  let totalGamesWithDraft = 0;
  const ensure = h => {
    if (!stats[h]) stats[h] = { hero: h, picks: 0, bans: 0, wins: 0 };
    return stats[h];
  };

  Object.values(STATE?.matches || {}).forEach(m => {
    (m.games || []).forEach(g => {
      const hasDraft = (g.picksA?.length || 0) + (g.picksB?.length || 0) + (g.bansA?.length || 0) + (g.bansB?.length || 0) > 0;
      if (!hasDraft) return;
      totalGamesWithDraft++;
      (g.bansA || []).forEach(h => { if (h) ensure(h).bans++; });
      (g.bansB || []).forEach(h => { if (h) ensure(h).bans++; });
      (g.picksA || []).forEach(h => {
        if (!h) return;
        const s = ensure(h);
        s.picks++;
        if (g.winnerTeamId && g.winnerTeamId === m.teamAId) s.wins++;
      });
      (g.picksB || []).forEach(h => {
        if (!h) return;
        const s = ensure(h);
        s.picks++;
        if (g.winnerTeamId && g.winnerTeamId === m.teamBId) s.wins++;
      });
    });
  });

  const rows = Object.values(stats).map(s => ({
    ...s,
    presence: totalGamesWithDraft ? Math.round(((s.picks + s.bans) / totalGamesWithDraft) * 1000) / 10 : 0,
    winRate: s.picks ? Math.round((s.wins / s.picks) * 1000) / 10 : 0
  })).sort((a, b) => (b.picks + b.bans) - (a.picks + a.bans) || b.picks - a.picks || b.winRate - a.winRate);

  return { totalGames: totalGamesWithDraft, rows };
}

function getTeamMatchHistory(teamId) {
  return Object.values(STATE?.matches || {})
    .filter(m => m.teamAId === teamId || m.teamBId === teamId)
    .sort((a, b) => {
      const orderB = { upper: 1, lower: 2, group_final: 3, grand_final: 4 };
      return (orderB[a.bracket] ?? 9) - (orderB[b.bracket] ?? 9) || a.roundIndex - b.roundIndex || a.order - b.order;
    });
}

function computeFinalStandings() {
  const allMatches = Object.values(STATE?.matches || {});
  const teams = STATE?.teams || {};
  const placed = {};
  const results = [];

  const addPlace = (teamId, rankNum, rankLabel, stageLabel) => {
    if (!teamId || placed[teamId] || !teams[teamId]) return;
    placed[teamId] = true;
    let mWin = 0, mLose = 0, gWin = 0, gLose = 0;
    allMatches.forEach(m => {
      if (m.status !== 'completed') return;
      if (m.teamAId === teamId) {
        if (m.winnerId === teamId) mWin++; else mLose++;
        gWin += Number(m.scoreA || 0); gLose += Number(m.scoreB || 0);
      } else if (m.teamBId === teamId) {
        if (m.winnerId === teamId) mWin++; else mLose++;
        gWin += Number(m.scoreB || 0); gLose += Number(m.scoreA || 0);
      }
    });
    results.push({ teamId, rankNum, rankLabel, stageLabel, mWin, mLose, gWin, gLose });
  };

  // 1st & 2nd from Grand Final
  const gf = STATE?.matches?.GF;
  if (gf?.winnerId) addPlace(gf.winnerId, 1, 'Hạng 1 (Vô Địch)', 'Vô địch Chung Kết Tổng');
  if (gf?.loserId) addPlace(gf.loserId, 2, 'Hạng 2 (Á Quân)', 'Á quân Chung Kết Tổng');

  // 3rd & 4th from Third Place Match (F3)
  const f3 = STATE?.matches?.F3;
  if (f3?.winnerId) addPlace(f3.winnerId, 3, 'Hạng 3 (Quý Quân)', 'Thắng trận Tranh Hạng Ba');
  if (f3?.loserId) addPlace(f3.loserId, 4, 'Hạng 4', 'Thua trận Tranh Hạng Ba');

  // Top 5-8: Losers of Group Finals (A-GF, B-GF, C-GF, D-GF)
  const gfGroupMatches = allMatches.filter(m => m.bracket === 'group_final');
  let nextRank = 5;
  if (gfGroupMatches.length) {
    const endTop = nextRank + gfGroupMatches.length - 1;
    gfGroupMatches.forEach(m => {
      if (m.status === 'completed' && m.loserId) {
        addPlace(m.loserId, nextRank, `Top ${nextRank}–${endTop}`, `Á quân Bảng ${m.group}`);
      }
    });
    nextRank = endTop + 1;
  }

  // Eliminated teams across all groups' Lower Bracket rounds (from highest roundIndex down to 1)
  const lbAll = allMatches.filter(m => m.bracket === 'lower');
  const lbRounds = [...new Set(lbAll.map(m => m.roundIndex))].sort((a, b) => b - a);
  lbRounds.forEach(r => {
    const allInRound = lbAll.filter(m => m.roundIndex === r);
    const totalInRound = allInRound.length;
    const endRank = nextRank + totalInRound - 1;
    const label = totalInRound === 1 ? `Hạng ${nextRank}` : `Top ${nextRank}–${endRank}`;
    allInRound.forEach(m => {
      if (m.status === 'completed' && m.loserId) {
        addPlace(m.loserId, nextRank, label, `Dừng bước tại ${m.roundName}`);
      }
    });
    nextRank = endRank + 1;
  });

  // Active / remaining teams still competing
  Object.values(teams)
    .filter(t => !placed[t.id])
    .sort((a, b) => (a.seed || 999) - (b.seed || 999))
    .forEach(t => {
      addPlace(t.id, t.status === 'dq' ? 999 : 500, t.status === 'dq' ? 'Bị loại (DQ)' : 'Đang thi đấu', t.status === 'dq' ? 'Vi phạm quy chế' : 'Chưa bị loại');
    });

  return results.sort((a, b) => a.rankNum - b.rankNum || b.mWin - a.mWin || (b.gWin - b.gLose) - (a.gWin - a.gLose));
}
