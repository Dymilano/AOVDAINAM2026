/* ============================================================================
   DAINAM GAMES 2026 — LIÊN QUÂN MOBILE (59 ĐỘI — 4 BẢNG A:16 · B:16 · C:14 · D:13 DE)
   State, 115+ AoV Heroes, Penalty Rules, Firebase Sync, Google Drive Bridge
   ============================================================================ */

const STORAGE_KEY = 'DAINAM_GAMES_2026_AOV_STATE_V1';
const SYNC_CHANNEL_NAME = 'dainam_games_2026_aov_sync';

// ĐỒNG BỘ FIREBASE REALTIME DATABASE (dán URL RTDB của giải Liên Quân vào đây để bật đồng bộ đa thiết bị)
const FIREBASE_DB_URL = 'https://aovdnu-default-rtdb.asia-southeast1.firebasedatabase.app/';

// LƯU TRỮ ẢNH MINH CHỨNG & DATA VĨNH VIỄN TRÊN GOOGLE DRIVE (dán URL Web App Apps Script vào đây hoặc trong Cài đặt)
const DRIVE_FOLDER_URL = 'https://drive.google.com/drive/folders/1HsCC3cl746ej8QhcEhv38ntOf7UjToUB';
const DEFAULT_DRIVE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxZ2ob3_5Q0eC6QvFN1RG_O_LAaw_uoDUlVgn7mAgVuj_ygZYDmi61MMwbAioBpSMrf/exec';

const EVENT_INFO = {
  title: 'GIẢI ESPORTS LIÊN QUÂN MOBILE — DAINAM GAMES 2026',
  club: 'DNU ESPORTS CLUB',
  date: 'Đang cập nhật lịch thi đấu',
  venue: 'Đại học Đại Nam — Hội trường 1',
  formatSummary: '59 Đội — 4 Bảng (A: 16 · B: 16 · C: 14 · D: 13, Double Elimination) → Bán Kết → Tranh Hạng Ba → Chung Kết • 5v5 • Global Ban/Pick'
};

const GROUP_CONFIG = { A: 16, B: 16, C: 14, D: 13 };
const GROUP_KEYS = ['A', 'B', 'C', 'D'];
const DEFAULT_TEAM_COUNT = 59; // Nhập từ data/ingame.html (59 đội chính thức)

// Danh sách hạt giống/vị trí mặc định của 4 Bảng A/B/C/D
const DEFAULT_GROUP_A_SLOTS = [
  'T40', // #1  TLH 6
  'T17', // #2  ĐD 5
  'T48', // #3  YK 2
  'T57', // #4  CBGV 1
  'T16', // #5  ĐD 4
  'T30', // #6  TCNH 1
  'T56', // #7  YK 10
  'T38', // #8  TLH 4
  'T11', // #9  EET 4
  'T42', // #10 TT 3
  'T59', // #11 KTQL (Kinh tế quản lý)
  'T01', // #12 CNBD 1
  'T09', // #13 EET 2
  'T35', // #14 TCNH 6
  'T52', // #15 YK 6
  'T07'  // #16 CNTT 5
];

const DEFAULT_GROUP_B_SLOTS = [
  'T20', // #1  Log
  'T37', // #2  TLH 3
  'T12', // #3  EET 6
  'T31', // #4  TCNH 2
  'T27', // #5  QTKD 3
  'T41', // #6  TT 2
  'T49', // #7  YK 3
  'T22', // #8  MTTK
  'T06', // #9  CNTT 3
  'T58', // #10 CBGV 2
  'T39', // #11 TLH 5
  'T51', // #12 YK 5
  'T33', // #13 TCNH 4
  'T50', // #14 YK 4
  'T55', // #15 YK 9
  'T02'  // #16 CNBD 2
];

// Bảng C (14/14 đội) — Cập nhật chuẩn theo Challonge BANGCDNUCUP
const DEFAULT_GROUP_C_SLOTS = [
  'T21', // #1  Luật (BYE)
  'T13', // #2  DL (BYE)
  'T44', // #3  TT 5
  'T04', // #4  CNTT 1
  'T28', // #5  QTKD 4
  'T24', // #6  NNT 2 (NNTQ 2)
  'T23', // #7  HQ 2
  'T45', // #8  TT 6
  'T03', // #9  CNBD 3
  'T19', // #10 KT 2
  'T47', // #11 YK 1
  'T26', // #12 QTKD 1
  'T32', // #13 TCNH 3
  'T46'  // #14 TT 7
];

// Bảng D (13/13 đội) — Cập nhật chuẩn theo Challonge dainamgamesbangD
const DEFAULT_GROUP_D_SLOTS = [
  'T08', // #1  EET 1 (BYE)
  'T25', // #2  NNT 3 (NNTQ 3 - BYE)
  'T54', // #3  YK 8 (BYE)
  'T53', // #4  YK 7
  'T15', // #5  ĐD 2
  'T29', // #6  QTKD 5
  'T34', // #7  TCNH 5
  'T05', // #8  CNTT 2
  'T10', // #9  EET 3
  'T14', // #10 ĐD 1
  'T43', // #11 TT 4
  'T18', // #12 KT 1
  'T36'  // #13 TLH 2
];

const DEFAULT_GROUP_SLOTS = {
  A: DEFAULT_GROUP_A_SLOTS,
  B: DEFAULT_GROUP_B_SLOTS,
  C: DEFAULT_GROUP_C_SLOTS,
  D: DEFAULT_GROUP_D_SLOTS
};

let syncChannel = null;
try {
  if (typeof BroadcastChannel !== 'undefined') syncChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
} catch (e) { }

// Danh sách 118 tướng Liên Quân Mobile phục vụ kiểm tra Cấm/Chọn Quốc tế (Global Ban/Pick)
const AOV_HEROES = [
  'Airi', 'Aleister', 'Alice', 'Allain', 'Amily', 'Annette', 'Aoi', 'Arduin', 'Arthur', 'Arum', 'Astrid', 'Ata', 'Aya', 'AzzenKa',
  'Baldum', 'Bijan', 'Biron', 'Bonnie', 'Bright', 'Butterfly', 'Capheny', 'Celica', 'Charlotte', 'Chaugnar', 'Cresht',
  'DArcy', 'Dextra', 'Dirak', 'Dolia', 'Elsu', 'Enzo', 'Erin', 'Errol', 'Fennik', 'Florentino',
  'Gildur', 'Grakk', 'Hayate', 'Helen', 'Iggy', 'Ignis', 'Ilumia', 'Ishar', 'Jinna', 'Joker',
  'Kahlii', 'Kaine', 'Keera', 'KilGroth', 'Kriknak', 'Krixi', 'Krizzix', 'Lauriel', 'Laville', 'Liliana', 'Lindis', 'Lorion', 'Lu Bu', 'Lumburr',
  'Maloch', 'Marja', 'Max', 'Mganga', 'Mina', 'Ming', 'Moren', 'Murad', 'Nakroth', 'Natalya',
  'Omega', 'Omen', 'Ormarr', 'Paine', 'Preyta', 'Qi', 'Quillen', 'Raz', 'Richter', 'Rouie', 'Rourke', 'Roxie', 'Ryoma',
  'Sephera', 'Sinestrea', 'Skud', 'Slimz', 'Stuart', 'Superman', 'Taara', 'Tachi', 'TeeMee', 'Teeri', 'TelAnnas', 'Thane', 'Thorne', 'Toro', 'Tulen',
  'Valhein', 'Veera', 'Veres', 'Violet', 'Volkath', 'Wiro', 'Wisp', 'Wonder Woman', 'Wukong',
  'Xeniel', 'Yan', 'Ybneth', 'Yena', 'Yorn', 'Yue', 'Zanis', 'Zata', 'Zephys', 'Zill', 'Zip', 'Zuka'
];

const DEFAULT_PRIZES = [
  { id: 'PR1', rankLabel: 'Giải Nhất (Vô Địch)', qty: 1, reward: 'Đang cập nhật + Cúp / Mockup', note: 'Đội Vô địch DAINAM GAMES 2026' },
  { id: 'PR2', rankLabel: 'Giải Nhì (Á Quân)', qty: 1, reward: 'Đang cập nhật + Mockup', note: 'Á quân Chung kết tổng' },
  { id: 'PR3', rankLabel: 'Giải Ba (Quý Quân)', qty: 1, reward: 'Đang cập nhật + Mockup', note: 'Hạng 3 (Thắng trận Tranh Hạng Ba)' },
  { id: 'PR4', rankLabel: 'FMVP Chung Kết', qty: 1, reward: 'Đang cập nhật', note: 'Tuyển thủ xuất sắc nhất Chung kết' }
];

const DEFAULT_SCHEDULE = [
  { id: 'S1', time: '08:00 - 08:30', title: 'Check-in 59 đội tuyển, kiểm tra Thẻ SV / CCCD & phổ biến luật', status: 'upcoming' },
  { id: 'S2', time: '08:35 - 09:15', title: 'Ổn định khu vực bàn đấu 5v5 & công bố 4 bảng A (16) / B (16) / C (14) / D (13)', status: 'upcoming' },
  { id: 'S3', time: '09:15 - 12:00', title: '4 Bảng — Nhánh Thắng Vòng 1/8, 1/4 & Nhánh Thua Vòng 1 – 2', status: 'upcoming' },
  { id: 'S4', time: '13:30 - 16:30', title: '4 Bảng — Nhánh Thắng Bán Kết, Chung Kết & Nhánh Thua Vòng 3 – Tứ Kết', status: 'upcoming' },
  { id: 'S5', time: '16:45 - 19:30', title: 'Chung Kết 4 Bảng, Bán Kết Tổng, Tranh Hạng Ba, Chung Kết Tổng & Trao giải', status: 'upcoming' }
];

const AOV_PENALTY_FOOTNOTE = 'Lưu ý: Trong mọi trường hợp phát sinh tranh chấp ngoài bảng quy định trên, quyết định của Ban Tổ Chức (BTC) Dainam Games là quyết định cuối cùng. Tiền cọc đội sẽ được hoàn trả 100% sau khi giải đấu kết thúc nếu đội không vi phạm các điều khoản tịch thu cọc.';
const PENALTY_FOOTNOTE = AOV_PENALTY_FOOTNOTE;

const AOV_PENALTY_RULES = [
  {
    stt: 1,
    code: 'LATE',
    title: 'Đến muộn / Thiếu thành viên điểm danh',
    subDesc: 'tính tại bàn Trọng tài',
    summary: 'Đánh BO1: Muộn 10–15p trừ 50k; quá 15p/thiếu người xử thua trận. Đánh BO3/BO5: Muộn 10–15p trừ 20k/TV (tối đa 50k) + thua 1 ván; quá 20p xử thua trận (tái phạm loại + tịch thu cọc).',
    lines: [
      '• Đánh BO1: Muộn 10–15 phút trừ 50k cọc; muộn quá 15 phút hoặc thiếu người xử thua cả trận.',
      '• Đánh BO3/BO5: Muộn 10–15 phút trừ 20k/thành viên (tối đa 50k) + xử thua 1 ván; muộn quá 20 phút xử thua cả trận (tái phạm loại khỏi giải + tịch thu toàn bộ cọc còn lại).'
    ],
    hasLateOption: true
  },
  {
    stt: 2,
    code: 'DUP_HERO',
    title: 'Pick trùng tướng trong Luật Cấm/Chọn Quốc tế (Global Ban/Pick)',
    subDesc: 'cố ý hoặc nhầm lẫn chọn lại tướng đội mình đã dùng ở ván trước trong cùng loạt BO3/BO5',
    summary: 'Lần 1 (trước khi vào trận): Làm lại Ban/Pick + mất 1 lượt Cấm + trừ 50k cọc. Lần 2 (hoặc đã load vào bản đồ mới phát hiện): Xử thua ván đấu đó + trừ 100k cọc.',
    lines: [
      '• Lần 1 (phát hiện trước khi vào trận): Tạo lại phòng Ban/Pick + phạt mất 1 lượt Cấm + trừ 50k cọc.',
      '• Lần 2 (hoặc đã load vào bản đồ mới phát hiện): Xử thua ván đấu đó + trừ 100k cọc.'
    ]
  },
  {
    stt: 3,
    code: 'WRONG_PAUSE',
    title: 'Tự ý Pause (tạm dừng) không có lý do chính đáng hoặc quá thời gian quy định',
    summary: 'Lần 1: Cảnh cáo + trừ 30k | Lần 2: Trừ 50k | Lần 3: Xử thua ván đấu + trừ 100k cọc.',
    lines: [
      '• Lần 1: Cảnh cáo + trừ 30k từ cọc.',
      '• Lần 2: Trừ 50k từ cọc.',
      '• Lần 3: Xử thua ván đấu đó + trừ 100k từ cọc.'
    ]
  },
  {
    stt: 4,
    code: 'WRONG_ACC',
    title: 'Sử dụng sai tài khoản / Đổi dự bị không báo trước cho Trọng tài',
    summary: 'Lần 1: Cảnh cáo + trừ 50k | Lần 2: Xử thua ván + trừ 100k | Lần 3: Loại khỏi giải + tịch thu toàn bộ cọc còn lại.',
    lines: [
      '• Lần 1: Cảnh cáo + trừ 50k từ cọc.',
      '• Lần 2: Xử thua ván đấu + trừ 100k từ cọc.',
      '• Lần 3: Loại khỏi giải + tịch thu toàn bộ cọc còn lại.'
    ]
  },
  {
    stt: 5,
    code: 'CHAT_TOXIC',
    title: 'Chat All khiêu khích, xúc phạm, gây mất trật tự hoặc có thái độ thiếu tôn trọng BTC, Trọng tài, đội bạn',
    summary: 'Lần 1: Cảnh cáo + trừ 50k | Lần 2: Trừ 100k (xử thua ván nếu nghiêm trọng) | Lần 3: Loại khỏi giải + tịch thu toàn bộ cọc còn lại.',
    lines: [
      '• Lần 1: Cảnh cáo + trừ 50k từ cọc.',
      '• Lần 2: Trừ 100k từ cọc (xử thua ván đấu nếu thái độ nghiêm trọng).',
      '• Lần 3: Loại khỏi giải + tịch thu toàn bộ cọc còn lại.'
    ]
  },
  {
    stt: 6,
    code: 'TAUNT_EMOTE',
    title: 'Nháy biến về, Spam Emote khiêu khích trong trận',
    subDesc: 'trừ 5 giây cuối khi đang đánh nhà chính',
    summary: 'Lần 1: Cảnh cáo + trừ 20k/thành viên vi phạm | Lần 2 trở đi: Trừ 50k/lần từ cọc.',
    lines: [
      '• Lần 1: Cảnh cáo + trừ 20k/thành viên vi phạm.',
      '• Lần 2 trở đi: Trừ 50k/lần từ cọc.'
    ]
  },
  {
    stt: 7,
    code: 'OFFLINE_DEVICE',
    title: 'Vi phạm quy định thiết bị & không gian Offline',
    subDesc: 'không đeo tai nghe, tự ý ngắt Wi-Fi/4G câu giờ, từ chối check máy, xả rác/hút thuốc sai quy định',
    summary: 'Lần 1: Cảnh cáo + trừ 30k | Lần 2: Trừ 50k (xử thua ván nếu cố tình nghe lén/nhìn trộm màn hình đội bạn).',
    lines: [
      '• Lần 1: Cảnh cáo + trừ 30k từ cọc.',
      '• Lần 2: Trừ 50k từ cọc (xử thua ván đấu nếu cố tình nghe lén/nhìn trộm màn hình đội bạn).'
    ]
  },
  {
    stt: 8,
    code: 'VIOLENCE_DAMAGE',
    title: 'Xô xát, tác động vật lý hoặc cố ý phá hoại tài sản của BTC / địa điểm tổ chức',
    summary: 'Loại cả đội khỏi giải ngay lập tức + tịch thu 100% cọc (tự chịu toàn bộ chi phí đền bù thiệt hại vật chất thực tế).',
    lines: [
      '• Loại cả đội khỏi giải ngay lập tức + tịch thu 100% cọc (đội vi phạm tự chịu toàn bộ chi phí đền bù thiệt hại vật chất thực tế).'
    ]
  },
  {
    stt: 9,
    code: 'BUG_ABUSE',
    title: 'Cố ý lạm dụng Bug (lỗi game) để trục lợi',
    summary: 'Lần 1: Xử thua ván đấu đó + trừ 100k | Lần 2: Loại cả đội khỏi giải + tịch thu toàn bộ cọc còn lại.',
    lines: [
      '• Lần 1: Xử thua ván đấu đó + trừ 100k từ cọc.',
      '• Lần 2: Loại cả đội khỏi giải + tịch thu toàn bộ cọc còn lại.'
    ]
  },
  {
    stt: 10,
    code: 'IMPERSONATE',
    title: 'Thi đấu hộ, mượn người ngoài danh sách đăng ký (Smurf / Đánh thuê)',
    summary: 'Loại cả đội khỏi giải ngay lập tức + tịch thu 100% cọc (tước toàn bộ danh hiệu và giải thưởng nếu phát hiện sau giải).',
    lines: [
      '• Loại cả đội khỏi giải ngay lập tức + tịch thu 100% cọc (tước toàn bộ danh hiệu và giải thưởng nếu phát hiện sau giải).'
    ]
  },
  {
    stt: 11,
    code: 'CHEAT_TOOL',
    title: 'Sử dụng Maphack, Mod skin, giả lập PC, phụ kiện hỗ trợ gian lận hoặc công cụ thứ 3 can thiệp game',
    summary: 'Loại cả đội khỏi giải ngay lập tức + tịch thu 100% cọc (cấm thi đấu các mùa giải tiếp theo của Dainam Games).',
    lines: [
      '• Loại cả đội khỏi giải ngay lập tức + tịch thu 100% cọc (cấm thi đấu các mùa giải tiếp theo của Dainam Games).'
    ]
  },
  {
    stt: 12,
    code: 'TEAMING',
    title: 'Bắt tay, bán độ, dàn xếp tỷ số (Win-trading / cố ý thua)',
    summary: 'Loại cả đội khỏi giải ngay lập tức + tịch thu 100% cọc (cấm thi đấu vĩnh viễn khỏi hệ thống giải).',
    lines: [
      '• Loại cả đội khỏi giải ngay lập tức + tịch thu 100% cọc (cấm thi đấu vĩnh viễn khỏi hệ thống giải).'
    ]
  },
  {
    stt: 13,
    code: 'QUIT',
    title: 'Tự ý bỏ giải / Bỏ trận ngang chừng không có lý do chính đáng',
    summary: 'Loại khỏi giải + tịch thu 100% cọc.',
    lines: [
      '• Loại khỏi giải + tịch thu 100% cọc.'
    ]
  }
];

function formatPenaltyRuleTitleHtml(r) {
  return `<strong>${escHtml(r.title)}</strong>${r.subDesc ? ` <span style="font-style:italic;font-weight:400;color:var(--text-muted);">(${escHtml(r.subDesc)})</span>` : ''}`;
}

function formatPenaltyRuleLinesHtml(r) {
  const arr = (r.lines && r.lines.length) ? r.lines : [r.summary];
  return arr.map(line => `<div style="padding:2px 0;">${escHtml(line)}</div>`).join('');
}

function formatVnd(amount) {
  const n = Math.round(Number(amount) || 0);
  return n.toLocaleString('vi-VN') + 'đ';
}

function getMemberCheckinMeta(status) {
  switch (status) {
    case 'checked_in': return { label: 'Đã check-in', badgeCls: 'badge-pass' };
    case 'late': return { label: 'Đến muộn', badgeCls: 'badge-live' };
    case 'absent': return { label: 'Vắng', badgeCls: 'badge-elim' };
    case 'pending':
    default: return { label: 'Chưa check-in', badgeCls: 'badge-neutral' };
  }
}

let STATE = null;
let UNDO_STACK = [];
let REDO_STACK = [];
const MAX_HISTORY = 40;

let timerRemaining = 300;
let timerInterval = null;
let timerRunning = false;

/* ==================== UTILITY HELPERS ==================== */
function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function escHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeVN(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9\s#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function nowTimeStr() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

function formatTimer(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function showToast(msg, type = 'info') {
  const stack = document.getElementById('toastStack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

function openModal(id) { document.getElementById(id)?.classList.add('open'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('open'); }
function backdropClose(e, id) { if (e.target.id === id) closeModal(id); }

function compressImageFile(fileOrDataUrl, maxWidth = 1280, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const processSrc = src => {
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxWidth) { h = Math.round(h * (maxWidth / w)); w = maxWidth; }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh'));
      img.src = src;
    };
    if (typeof fileOrDataUrl === 'string') {
      processSrc(fileOrDataUrl);
    } else {
      const reader = new FileReader();
      reader.onload = e => processSrc(e.target.result);
      reader.onerror = () => reject(new Error('Lỗi đọc tệp'));
      reader.readAsDataURL(fileOrDataUrl);
    }
  });
}

function splitClassAndFaculty(className = '', fallbackFaculty = '') {
  const raw = String(className || '').trim();
  if (!raw) return { lop: '', khoa: String(fallbackFaculty || '').trim() };
  const parts = raw.split(/\s*[-–—]\s*/);
  if (parts.length >= 2) {
    return { lop: parts[0].trim(), khoa: parts.slice(1).join(' - ').trim() };
  }
  return { lop: raw, khoa: String(fallbackFaculty || '').trim() };
}

function getPenaltyRules() {
  if (Array.isArray(STATE?.penaltyRules) && STATE.penaltyRules.length) return STATE.penaltyRules;
  return AOV_PENALTY_RULES;
}

/* ==================== DEFAULT 59 TEAMS (4 GROUPS) & 16 STATIONS ==================== */
function getDefaultGroupByIndex(idx, totalCount = DEFAULT_TEAM_COUNT) {
  if (totalCount === 59) {
    if (idx < 16) return 'A';
    if (idx < 32) return 'B';
    if (idx < 46) return 'C';
    if (idx < 59) return 'D';
    return '';
  }
  if (totalCount === 64) {
    return GROUP_KEYS[Math.floor(idx / 16)] || '';
  }
  return '';
}

function getDefaultGroupPosByIndex(idx, totalCount = DEFAULT_TEAM_COUNT) {
  if (totalCount === 59) {
    if (idx < 16) return idx + 1;
    if (idx < 32) return idx - 15;
    if (idx < 46) return idx - 31;
    if (idx < 59) return idx - 45;
    return 0;
  }
  if (totalCount === 64) {
    return (idx % 16) + 1;
  }
  return idx + 1;
}

function buildTeamMembersFromRoster(srcMembers, teamId, fallbackFaculty = '') {
  if (Array.isArray(srcMembers)) {
    return srcMembers.map((m, idx) => {
      const lop = (m.lop || '').trim();
      const khoa = (m.khoa || fallbackFaculty || '').trim();
      return {
        slot: idx + 1,
        isSub: Boolean(m.isSub || idx >= 5),
        name: (m.name || '').trim(),
        ign: (m.ign || '').trim(),
        uid: (m.uid || '').trim(),
        studentId: (m.studentId || '').trim(),
        lop,
        khoa,
        className: [lop, khoa].filter(Boolean).join(' - '),
        status: 'pending'
      };
    });
  }
  const members = [];
  for (let idx = 0; idx < 5; idx++) {
    members.push({
      slot: idx + 1,
      isSub: false,
      name: '',
      ign: '',
      uid: '',
      studentId: '',
      lop: '',
      khoa: fallbackFaculty,
      className: fallbackFaculty,
      status: 'pending'
    });
  }
  return members;
}

function createDefaultTeams(count = DEFAULT_TEAM_COUNT) {
  const teams = {};
  const roster = typeof DEFAULT_ROSTER_DATA !== 'undefined' && Array.isArray(DEFAULT_ROSTER_DATA) ? DEFAULT_ROSTER_DATA : [];
  for (let i = 1; i <= count; i++) {
    const id = 'T' + String(i).padStart(2, '0');
    const src = roster[i - 1] || null;
    const members = src
      ? buildTeamMembersFromRoster(src.members, id, src.faculty || '')
      : (() => {
        const arr = [];
        for (let idx = 0; idx < 5; idx++) {
          arr.push({
            slot: idx + 1,
            isSub: false,
            name: idx === 0 && !roster.length ? `Thành viên ${idx + 1} (${id})` : '',
            ign: '',
            uid: '',
            studentId: '',
            lop: '',
            khoa: '',
            className: '',
            status: 'pending'
          });
        }
        return arr;
      })();

    let defGroup = '';
    let defPos = 0;
    if (src && GROUP_KEYS.includes(src.group) && Number(src.groupPos) >= 1) {
      defGroup = src.group;
      defPos = Number(src.groupPos);
    } else if (count === 58 || count === 59) {
      for (const gk of GROUP_KEYS) {
        const idx = (DEFAULT_GROUP_SLOTS[gk] || []).indexOf(id);
        if (idx >= 0) {
          defGroup = gk;
          defPos = idx + 1;
          break;
        }
      }
    }
    teams[id] = {
      id,
      seed: i,
      group: defGroup,
      groupPos: defPos,
      name: src?.name || (roster.length ? `Đội ${String(i).padStart(2, '0')} (Chờ bổ sung)` : `Đội ${String(i).padStart(2, '0')}`),
      tag: src?.tag || `D${String(i).padStart(2, '0')}`,
      faculty: src?.faculty || '',
      leaderName: src?.leaderName || '',
      leaderPhone: src?.leaderPhone || '',
      captainName: src?.captainName || '',
      captainPhone: src?.captainPhone || '',
      deposit: null,
      depositPaid: true,
      depositRefunded: false,
      status: 'active', // 'active' | 'dq'
      members
    };
  }
  return teams;
}

function createDefaultReferees() {
  return [
    { id: 'REF-01', name: 'Trọng tài chính 01', role: 'Trọng tài chính', phone: '', stationId: '' },
    { id: 'REF-02', name: 'Trọng tài bàn 01', role: 'Trọng tài bàn', phone: '', stationId: 'ST-1' },
    { id: 'REF-03', name: 'Trọng tài bàn 02', role: 'Trọng tài bàn', phone: '', stationId: 'ST-2' },
    { id: 'REF-04', name: 'Kỹ thuật & LED', role: 'Kỹ thuật / Điều phối LED', phone: '', stationId: '' }
  ];
}

function createDefaultStations(count = 16) {
  const arr = [];
  for (let i = 1; i <= count; i++) {
    arr.push({
      id: `ST-${i}`,
      name: `Bàn ${i}`,
      zone: i <= 8 ? 'Khu Trái' : 'Khu Phải',
      matchId: null,
      refereeName: ''
    });
  }
  return arr;
}

function createDefaultSeatingMaps() {
  const s = (teamId, label = '', badgeColor = 'auto', note = '') => ({ teamId, label, note, badgeColor });
  const res = { teamId: '', label: 'Dự Bị', note: '', badgeColor: 'neutral' };
  return {
    HT1: {
      id: 'HT1',
      title: 'SƠ ĐỒ CHỖ NGỒI HT1-GD2 — BẢNG A & BẢNG C',
      subtitle: 'Hội trường 1 (GĐ2) · 11 Hàng × 4 Dãy (A, B, C, D) = 44 vị trí · Màn LED & KTV bên phải',
      groups: ['A', 'C'],
      ktvSide: 'right',
      cells: {
        'A-11': { ...res }, 'B-11': { ...res }, 'C-11': { ...res }, 'D-11': { ...res },
        'A-10': s('T09'), 'B-10': s('T48'), 'C-10': s('T21'), 'D-10': s('T24'),
        'A-9': s('T38'), 'D-9': s('T45'),
        'A-8': s('T01'), 'B-8': s('T26'), 'C-8': s('T30'), 'D-8': s('T32'),
        'A-7': s('T07'), 'D-7': s('T44'),
        'A-6': s('T13'), 'B-6': s('T42'), 'C-6': s('T52'), 'D-6': s('T23'),
        'A-5': s('T35'), 'D-5': s('T03'),
        'A-4': s('T40'), 'B-4': s('T17'), 'C-4': s('T56'), 'D-4': s('T46'),
        'A-3': s('T16'), 'D-3': s('T04'),
        'A-2': s('T11'), 'B-2': s('T28'), 'C-2': s('T59'), 'D-2': s('T19'),
        'A-1': s('T57'), 'D-1': s('T47')
      }
    },
    HT2: {
      id: 'HT2',
      title: 'SƠ ĐỒ CHỖ NGỒI HT2-GD2 — BẢNG B & BẢNG D',
      subtitle: 'Hội trường 2 (GĐ2) · 11 Hàng × 4 Dãy (A, B, C, D) = 44 vị trí · Màn LED & KTV bên trái',
      groups: ['B', 'D'],
      ktvSide: 'left',
      cells: {
        'A-11': { ...res }, 'B-11': { ...res }, 'C-11': { ...res }, 'D-11': { ...res },
        'A-10': s('T20'), 'B-10': s('T15'), 'C-10': s('T43'), 'D-10': s('T06'),
        'A-9': s('T31'), 'D-9': s('T51'),
        'A-8': s('T27'), 'B-8': s('T34'), 'D-8': s('T37'),
        'A-7': s('T12'), 'D-7': s('T50'),
        'A-6': s('T10'), 'B-6': s('T54'), 'C-6': s('T25'), 'D-6': s('T05'),
        'A-5': s('T53'), 'D-5': s('T36'),
        'A-4': s('', 'YK 5', 'B', 'Trùng ô D9 (thiếu TLH 5 / TT 2)'), 'B-4': s('T08'), 'C-4': s('T14'), 'D-4': s('T49'),
        'A-3': s('T33'), 'D-3': s('T55'),
        'A-2': s('T02'), 'B-2': s('T29'), 'C-2': s('T18'), 'D-2': s('', 'QTKD 3', 'B', 'Trùng ô A8 (thiếu TLH 5 / TT 2)'),
        'A-1': s('T58'), 'D-1': s('T22')
      }
    }
  };
}

function getSeatingFilledCount() {
  const maps = STATE?.seatingMaps || {};
  let cnt = 0;
  ['HT1', 'HT2'].forEach(hk => {
    const cells = maps[hk]?.cells || {};
    Object.values(cells).forEach(c => {
      if (c && (c.teamId || (c.label && c.label.trim()))) cnt++;
    });
  });
  return cnt;
}

function findTeamSeatingLocation(teamId) {
  if (!teamId) return null;
  const maps = STATE?.seatingMaps || {};
  for (const hk of ['HT1', 'HT2']) {
    const cells = maps[hk]?.cells || {};
    for (const [key, cell] of Object.entries(cells)) {
      if (cell && cell.teamId === teamId) {
        const [col, row] = key.split('-');
        return {
          hallKey: hk,
          hallLabel: hk === 'HT1' ? 'HT1-GD2' : 'HT2-GD2',
          col,
          row: Number(row) || row,
          key,
          cell
        };
      }
    }
  }
  return null;
}

function createInitialState(teamCount = DEFAULT_TEAM_COUNT) {
  const validCounts = [8, 16, 32, 58, 59, 64];
  const count = validCounts.includes(Number(teamCount)) ? Number(teamCount) : DEFAULT_TEAM_COUNT;
  const teams = createDefaultTeams(count);
  const teamIds = Object.keys(teams);
  let matches = {};
  if ((count === 58 || count === 59) && typeof generate4GroupDoubleElim === 'function') {
    matches = generate4GroupDoubleElim({
      A: DEFAULT_GROUP_A_SLOTS.slice(),
      B: DEFAULT_GROUP_B_SLOTS.slice(),
      C: DEFAULT_GROUP_C_SLOTS.slice(),
      D: DEFAULT_GROUP_D_SLOTS.slice()
    }, GROUP_CONFIG);
  } else if (count === 64 && typeof generate4GroupDoubleElim === 'function') {
    matches = generate4GroupDoubleElim({ A: [], B: [], C: [], D: [] }, { A: 16, B: 16, C: 16, D: 16 });
  } else if (typeof generateDoubleEliminationBracket === 'function') {
    matches = generateDoubleEliminationBracket(teamIds);
  }
  const firstMatchId = matches['A-UB1-01'] ? 'A-UB1-01' : (matches['UB1-01'] ? 'UB1-01' : Object.keys(matches)[0] || 'GF');
  return {
    version: 13,
    eventInfo: deepClone(EVENT_INFO),
    announcement: {
      active: false,
      level: 'info', // 'info' | 'warn' | 'urgent'
      text: '',
      updatedAt: ''
    },
    settings: {
      teamCount: count,
      groupsLocked: true,
      globalBanPick: true,
      deciderFreePick: true, // Ván quyết định (Ván 5 BO5 / Ván 7 BO7) chọn tự do chuẩn AoV
      maxPausesPerTeam: 2,
      defaultDeposit: 200000,
      theme: 'dark',
      sidebarCollapsed: false,
      pinCode: 'dnulq2026',
      pinLocked: false,
      firebaseUrl: FIREBASE_DB_URL,
      driveScriptUrl: DEFAULT_DRIVE_SCRIPT_URL
    },
    timer: { remainingSec: 300, running: false, targetTs: null },
    ledScene: { mode: 'matchup', matchId: firstMatchId, bracketTab: 'upper' },
    activeView: 'dashboard', // 'dashboard' | 'bracket' | 'teams' | 'stations' | 'proofs' | 'penalties' | 'disputes' | 'awards' | 'referees' | 'schedule'
    activeGroup: 'A',
    activeBracketTab: 'all', // 'all' | 'upper' | 'lower' | 'grand_final' | 'live'
    seededGroups: { A: true, B: true, C: true, D: true },
    teams,
    matches,
    stations: createDefaultStations(16),
    seatingMaps: createDefaultSeatingMaps(),
    referees: createDefaultReferees(),
    schedule: deepClone(DEFAULT_SCHEDULE),
    prizes: deepClone(DEFAULT_PRIZES),
    penaltyRules: deepClone(AOV_PENALTY_RULES),
    violations: [],
    disputes: [],
    auditLog: [
      { id: Date.now(), ts: nowTimeStr(), type: 'SYSTEM', summary: `Khởi tạo hệ thống Giải Liên Quân Mobile DAINAM GAMES 2026 — ${count} Đội · 4 Bảng (A:16 · B:16 · C:14 · D:13) Double Elimination → Bán Kết → Chung Kết Tổng.` }
    ]
  };
}

function migrateState(parsed) {
  const prevVer = Number(parsed?.version) || 1;
  const needsV4Migration = prevVer < 4;
  let count = needsV4Migration
    ? DEFAULT_TEAM_COUNT
    : (parsed?.settings?.teamCount || Object.keys(parsed?.teams || {}).length || DEFAULT_TEAM_COUNT);
  const validCounts = [8, 16, 32, 58, 59, 64];
  if (!validCounts.includes(Number(count))) count = DEFAULT_TEAM_COUNT;

  const def = createInitialState(count);
  parsed.settings = Object.assign(def.settings, parsed.settings || {});
  parsed.settings.teamCount = count;
  parsed.eventInfo = Object.assign(def.eventInfo, parsed.eventInfo || {});
  parsed.announcement = Object.assign(def.announcement, parsed.announcement || {});
  if (!parsed.timer) parsed.timer = deepClone(def.timer);
  if (!parsed.ledScene) parsed.ledScene = deepClone(def.ledScene);
  if (!parsed.activeView) parsed.activeView = 'dashboard';
  if (!parsed.activeGroup) parsed.activeGroup = 'A';
  if (!parsed.activeBracketTab) parsed.activeBracketTab = 'all';

  if (needsV4Migration) {
    // Xóa sạch data đội cũ (kể cả placeholder Đội 60..68) và nạp toàn bộ 59 đội từ data/ingame.html
    parsed.teams = createDefaultTeams(DEFAULT_TEAM_COUNT);
    parsed.matches = deepClone(def.matches);
    parsed.seededGroups = { A: true, B: true, C: true, D: true };
    (parsed.stations || []).forEach(s => { s.matchId = null; });
    parsed.activeGroup = 'A';
    parsed.activeBracketTab = 'all';
    if (parsed.ledScene) parsed.ledScene.matchId = parsed.matches['A-UB1-01'] ? 'A-UB1-01' : (Object.keys(parsed.matches)[0] || 'GF');
    parsed.version = 13;
  } else if (prevVer < 12 && parsed.teams) {
    // Chốt cứng lại data đội, bảng đấu, vị trí và cập nhật sơ đồ chỗ ngồi HT1 & HT2 từ 2 file HTML
    const realDefaults = createDefaultTeams(DEFAULT_TEAM_COUNT);
    count = DEFAULT_TEAM_COUNT;
    parsed.settings.teamCount = DEFAULT_TEAM_COUNT;
    parsed.settings.groupsLocked = true;
    Object.keys(realDefaults).forEach(id => {
      const srcT = realDefaults[id];
      const oldT = parsed.teams[id];
      if (!oldT) {
        parsed.teams[id] = srcT;
      } else {
        const oldStatusByKey = {};
        (oldT.members || []).forEach(m => {
          const k = m.studentId || m.name;
          if (k) oldStatusByKey[k] = m.status || 'pending';
        });
        oldT.group = srcT.group;
        oldT.groupPos = srcT.groupPos;
        oldT.name = srcT.name;
        oldT.tag = srcT.tag;
        oldT.faculty = srcT.faculty;
        oldT.leaderName = srcT.leaderName;
        oldT.leaderPhone = srcT.leaderPhone;
        oldT.captainName = srcT.captainName;
        oldT.captainPhone = srcT.captainPhone;
        if (srcT.members?.length) {
          oldT.members = srcT.members.map(m => {
            const k = m.studentId || m.name;
            return Object.assign({}, m, { status: (k && oldStatusByKey[k]) ? oldStatusByKey[k] : (m.status || 'pending') });
          });
        }
      }
    });
    Object.values(parsed.teams).forEach(t => {
      if (t.tag) t.tag = String(t.tag).trim().replace(/^([^\s\d]+)(\d+)$/, '$1 $2');
    });
    if (typeof generateSingleGroupDoubleElim === 'function') {
      GROUP_KEYS.forEach((g, gi) => {
        const defSlots = DEFAULT_GROUP_SLOTS[g];
        if (!defSlots) return;
        const gStarted = Object.values(parsed.matches || {}).some(m => m.group === g && (m.status !== 'scheduled' || m.winnerId || m.scoreA > 0 || m.scoreB > 0));
        if (!gStarted) {
          const sub = generateSingleGroupDoubleElim(g, defSlots, gi, GROUP_CONFIG[g]);
          Object.assign(parsed.matches, sub);
        }
      });
    }
    parsed.seatingMaps = createDefaultSeatingMaps();
    parsed.seededGroups = { A: true, B: true, C: true, D: true };
    parsed.version = 13;
  } else if (prevVer < 13 && parsed.teams) {
    // Cập nhật vị trí hạt giống & cặp đấu 4 Bảng A/B/C/D theo bản Challonge chính thức (giữ nguyên chỉnh sửa đội hình & BO)
    GROUP_KEYS.forEach((g, gi) => {
      const defSlots = DEFAULT_GROUP_SLOTS[g];
      if (!defSlots) return;
      defSlots.forEach((tid, idx) => {
        if (tid && parsed.teams[tid]) {
          parsed.teams[tid].group = g;
          parsed.teams[tid].groupPos = idx + 1;
        }
      });
      if (typeof generateSingleGroupDoubleElim === 'function') {
        const gStarted = Object.values(parsed.matches || {}).some(m => m.group === g && (m.status !== 'scheduled' || m.winnerId || m.scoreA > 0 || m.scoreB > 0));
        if (!gStarted) {
          const sub = generateSingleGroupDoubleElim(g, defSlots, gi, GROUP_CONFIG[g]);
          Object.keys(sub).forEach(mid => {
            const prevBo = Number(parsed.matches?.[mid]?.bo || 0);
            if (prevBo && prevBo !== sub[mid].bo && typeof createEmptyGame === 'function') {
              sub[mid].bo = prevBo;
              const ng = [];
              for (let k = 0; k < prevBo; k++) ng.push(createEmptyGame(k % 2 === 0 ? sub[mid].teamAId : sub[mid].teamBId, k % 2 === 0 ? sub[mid].teamBId : sub[mid].teamAId));
              sub[mid].games = ng;
            }
          });
          Object.assign(parsed.matches, sub);
        }
      }
    });
    parsed.seededGroups = { A: true, B: true, C: true, D: true };
    parsed.settings.groupsLocked = true;
    parsed.version = 13;
  }

  const needsMatchRebuild = !parsed.matches
    || Array.isArray(parsed.matches)
    || Object.keys(parsed.matches).length === 0;

  if (needsMatchRebuild) {
    if ((count === 58 || count === 59 || count === 64) && typeof generate4GroupDoubleElim === 'function') {
      const sizes = count === 64 ? { A: 16, B: 16, C: 16, D: 16 } : GROUP_CONFIG;
      const buckets = { A: [], B: [], C: [], D: [] };
      GROUP_KEYS.forEach(g => { buckets[g] = new Array(sizes[g] || 16).fill(null); });
      Object.values(parsed.teams || {}).forEach(t => {
        if (GROUP_KEYS.includes(t.group)) {
          const cap = sizes[t.group] || 16;
          const p = Number(t.groupPos) || 0;
          if (p >= 1 && p <= cap && !buckets[t.group][p - 1]) {
            buckets[t.group][p - 1] = t.id;
          }
        }
      });
      parsed.matches = generate4GroupDoubleElim(buckets, sizes);
    } else {
      const tids = Object.keys(parsed.teams || {});
      parsed.matches = typeof generateDoubleEliminationBracket === 'function'
        ? generateDoubleEliminationBracket(tids.length ? tids : Object.keys(def.teams))
        : def.matches;
    }
    parsed.activeGroup = 'A';
    parsed.activeBracketTab = 'all';
    if (parsed.ledScene) parsed.ledScene.matchId = parsed.matches['A-UB1-01'] ? 'A-UB1-01' : (Object.keys(parsed.matches)[0] || 'GF');
    (parsed.stations || []).forEach(s => { s.matchId = null; });
  }
  // Auto-upgrade untouched placeholder teams (Đội 01 / Thành viên 1 (T01)) to the real data/data.xlsx roster
  if (typeof DEFAULT_ROSTER_DATA !== 'undefined' && Array.isArray(DEFAULT_ROSTER_DATA) && DEFAULT_ROSTER_DATA.length) {
    const t01 = parsed.teams?.T01;
    const isPlaceholder = t01 && /^Đội 0?1$/i.test(String(t01.name || '').trim())
      && /^Thành viên 1 \(T01\)$/i.test(String(t01.members?.[0]?.name || '').trim());
    if (isPlaceholder) {
      const realDefaults = createDefaultTeams(count);
      Object.keys(realDefaults).forEach(id => {
        if (parsed.teams[id]) {
          const old = parsed.teams[id];
          parsed.teams[id] = Object.assign(realDefaults[id], {
            group: old.group || '',
            groupPos: Number(old.groupPos) || 0,
            deposit: old.deposit ?? null,
            depositPaid: old.depositPaid !== undefined ? old.depositPaid : true,
            depositRefunded: !!old.depositRefunded,
            status: old.status || 'active'
          });
        } else {
          parsed.teams[id] = realDefaults[id];
        }
      });
    }
  }
  if (!parsed.seededGroups || typeof parsed.seededGroups !== 'object') parsed.seededGroups = {};
  if ((count === 58 || count === 59) && typeof generateSingleGroupDoubleElim === 'function') {
    GROUP_KEYS.forEach((g, gi) => {
      const defSlots = DEFAULT_GROUP_SLOTS[g];
      if (!defSlots) return;
      const hasGroupTeams = Object.values(parsed.teams || {}).some(t => t.group === g);
      const hasGroupMatches = Object.values(parsed.matches || {}).some(m => m.group === g && (m.teamAId || m.teamBId || m.status !== 'scheduled'));
      if (!parsed.seededGroups[g] && !hasGroupTeams && !hasGroupMatches) {
        defSlots.forEach((tid, idx) => {
          if (tid && parsed.teams[tid]) {
            parsed.teams[tid].group = g;
            parsed.teams[tid].groupPos = idx + 1;
          }
        });
        const sub = generateSingleGroupDoubleElim(g, defSlots, gi, GROUP_CONFIG[g]);
        Object.assign(parsed.matches, sub);
        parsed.seededGroups[g] = true;
      }
    });
  }

  Object.values(parsed.teams || {}).forEach(t => {
    if (t.group === undefined) t.group = '';
    if (t.groupPos === undefined) t.groupPos = 0;
    if (t.depositPaid === undefined) t.depositPaid = true;
    if (t.depositRefunded === undefined) t.depositRefunded = false;
    (t.members || []).forEach((mem, idx) => {
      if (mem.uid === undefined) mem.uid = '';
      if (mem.className === undefined) mem.className = '';
      if (mem.lop === undefined || mem.khoa === undefined) {
        const sp = splitClassAndFaculty(mem.className, t.faculty);
        if (mem.lop === undefined) mem.lop = sp.lop;
        if (mem.khoa === undefined) mem.khoa = sp.khoa;
      }
      mem.slot = idx + 1;
    });
    // Trim trailing completely empty placeholder sub rows beyond 5 so 6-member teams show 6 and 7-member teams show 7
    while ((t.members || []).length > 5) {
      const last = t.members[t.members.length - 1];
      if (!last.name && !last.studentId && !last.lop && !last.khoa && !last.className && !last.ign && !last.uid) {
        t.members.pop();
      } else break;
    }
    // Fill missing groupPos cleanly per group
  });
  // Deduplicate conflicting groupPos without forcing unassigned teams into slots
  const posBucketUsed = { A: new Set(), B: new Set(), C: new Set(), D: new Set() };
  const allMigratedTeams = Object.values(parsed.teams || {}).sort((a, b) => (a.seed || 99) - (b.seed || 99));
  allMigratedTeams.forEach(t => {
    if (GROUP_KEYS.includes(t.group) && t.groupPos >= 1 && t.groupPos <= (GROUP_CONFIG[t.group] || 16) && !posBucketUsed[t.group].has(t.groupPos)) {
      posBucketUsed[t.group].add(t.groupPos);
    } else {
      t.groupPos = 0;
    }
  });
  Object.values(parsed.matches || {}).forEach(m => {
    if (typeof m.pauseCountA !== 'number') m.pauseCountA = 0;
    if (typeof m.pauseCountB !== 'number') m.pauseCountB = 0;
    if (typeof m.note !== 'string') m.note = '';
    (m.games || []).forEach(g => {
      if (g.killsA === undefined) g.killsA = '';
      if (g.killsB === undefined) g.killsB = '';
    });
  });
  if (!Array.isArray(parsed.stations) || !parsed.stations.length) parsed.stations = createDefaultStations(16);
  const defSeats = createDefaultSeatingMaps();
  if (!parsed.seatingMaps || typeof parsed.seatingMaps !== 'object') {
    parsed.seatingMaps = defSeats;
  } else {
    ['HT1', 'HT2'].forEach(hk => {
      if (!parsed.seatingMaps[hk] || typeof parsed.seatingMaps[hk] !== 'object') {
        parsed.seatingMaps[hk] = defSeats[hk];
      } else {
        parsed.seatingMaps[hk] = Object.assign({}, defSeats[hk], parsed.seatingMaps[hk], {
          cells: parsed.seatingMaps[hk].cells && typeof parsed.seatingMaps[hk].cells === 'object' ? parsed.seatingMaps[hk].cells : {}
        });
      }
    });
  }
  if (!Array.isArray(parsed.referees)) parsed.referees = createDefaultReferees();
  if (!Array.isArray(parsed.schedule)) parsed.schedule = deepClone(DEFAULT_SCHEDULE);
  if (!Array.isArray(parsed.prizes)) parsed.prizes = deepClone(DEFAULT_PRIZES);
  if (!Array.isArray(parsed.penaltyRules) || !parsed.penaltyRules.length) parsed.penaltyRules = deepClone(AOV_PENALTY_RULES);
  if (!Array.isArray(parsed.violations)) parsed.violations = [];
  if (!Array.isArray(parsed.disputes)) parsed.disputes = [];
  if (!Array.isArray(parsed.auditLog)) parsed.auditLog = [];
  const LEGACY_DRIVE_URL = 'https://script.google.com/macros/s/AKfycbxr0t4KHYqg7oNlSY5BFkg03rjXBvoBxUo5EgXaCQ2MSLH3nEBkYuBUs6U6vkZv6EbQ/exec';
  if ((!parsed.settings.driveScriptUrl || parsed.settings.driveScriptUrl === LEGACY_DRIVE_URL) && DEFAULT_DRIVE_SCRIPT_URL) {
    parsed.settings.driveScriptUrl = DEFAULT_DRIVE_SCRIPT_URL;
  }
  if (!parsed.settings.firebaseUrl && FIREBASE_DB_URL) {
    parsed.settings.firebaseUrl = FIREBASE_DB_URL;
  }
  if (!parsed.settings.lastDriveFolderUrl && DRIVE_FOLDER_URL) {
    parsed.settings.lastDriveFolderUrl = DRIVE_FOLDER_URL;
  }
  return parsed;
}

/* ==================== FIREBASE & GOOGLE DRIVE BRIDGE ==================== */
let cloudPushTimer = null;
let cloudLastUpdatedAt = 0;
let driveBackupTimer = null;

function broadcastSync() {
  try { syncChannel?.postMessage({ type: 'STATE_UPDATED', ts: Date.now() }); } catch (e) { }
}

function getFirebaseEndpoint() {
  const base = String(STATE?.settings?.firebaseUrl || FIREBASE_DB_URL || '').trim().replace(/\/+$/, '');
  return base ? `${base}/dainam2026_aov_state.json` : '';
}

function getDriveScriptUrl() {
  return String(STATE?.settings?.driveScriptUrl || DEFAULT_DRIVE_SCRIPT_URL || '').trim();
}

function hasCloudSyncConfigured() {
  return !!(getFirebaseEndpoint() || getDriveScriptUrl());
}

function buildLightweightCloudPayload() {
  const copy = deepClone(STATE);
  Object.values(copy.matches || {}).forEach(m => {
    (m.games || []).forEach(g => {
      const isRemote = typeof g.proofUrl === 'string' && /^https?:\/\//i.test(g.proofUrl);
      if (!isRemote && g.proofUrl) { g.hasProof = true; g.proofUrl = null; }
    });
  });
  (copy.violations || []).forEach(v => {
    const isRemote = typeof v.evidenceUrl === 'string' && /^https?:\/\//i.test(v.evidenceUrl);
    if (!isRemote && v.evidenceUrl) { v.hasEvidence = true; v.evidenceUrl = null; }
  });
  (copy.disputes || []).forEach(d => {
    const isRemote = typeof d.evidenceUrl === 'string' && /^https?:\/\//i.test(d.evidenceUrl);
    if (!isRemote && d.evidenceUrl) { d.hasEvidence = true; d.evidenceUrl = null; }
  });
  if (copy.settings) delete copy.settings.pinCode;
  Object.values(copy.teams || {}).forEach(t => { if (t) t.captainPhone = ''; });
  copy._cloudUpdatedAt = Date.now();
  return copy;
}

function scheduleCloudPush() {
  const endpoint = getFirebaseEndpoint();
  if (!endpoint) return;
  clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => {
    try {
      const payload = buildLightweightCloudPayload();
      cloudLastUpdatedAt = payload._cloudUpdatedAt;
      fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updatedAt: cloudLastUpdatedAt, json: JSON.stringify(payload) })
      }).catch(() => { });
    } catch (e) { }
  }, 350);
}

async function pushCloudStateNow() {
  clearTimeout(cloudPushTimer);
  clearTimeout(driveBackupTimer);
  const endpoint = getFirebaseEndpoint();
  const driveUrl = getDriveScriptUrl();
  if (!endpoint && !driveUrl) {
    return { ok: false, firebaseSynced: false, driveSynced: false, cloudSynced: false, error: 'Chưa cấu hình Firebase RTDB hoặc Google Apps Script URL.' };
  }

  let firebaseSynced = false;
  let driveSynced = false;
  const errs = [];
  const payload = buildLightweightCloudPayload();
  cloudLastUpdatedAt = payload._cloudUpdatedAt;
  if (STATE) STATE._cloudUpdatedAt = cloudLastUpdatedAt;

  if (endpoint) {
    try {
      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updatedAt: cloudLastUpdatedAt, json: JSON.stringify(payload) })
      });
      if (res.ok) firebaseSynced = true;
      else errs.push(`Firebase HTTP ${res.status}`);
    } catch (err) {
      errs.push('Firebase: ' + (err?.message || 'Lỗi mạng'));
    }
  }

  if (driveUrl) {
    const drivePayload = deepClone(payload);
    Object.values(drivePayload.teams || {}).forEach(t => {
      if (STATE.teams[t.id]?.captainPhone) t.captainPhone = STATE.teams[t.id].captainPhone;
    });
    const res = await driveBridgeRequest({
      action: 'save_state',
      createSnapshot: false,
      stateJson: JSON.stringify(drivePayload, null, 2)
    });
    if (res && res.ok) driveSynced = true;
    else errs.push('Google Drive: ' + (res?.error || 'Lỗi lưu Drive'));
  }

  const cloudSynced = firebaseSynced || driveSynced;
  return {
    ok: cloudSynced,
    firebaseSynced,
    driveSynced,
    cloudSynced,
    error: errs.join(' | ')
  };
}

let cloudPullInFlight = false;

function applyRemoteCloudState(remote, remoteTs, onApplied) {
  if (!remote || !remote.teams || !remote.matches) return false;
  const effTs = Number(remoteTs || remote._cloudUpdatedAt || 0) || 1;
  if (effTs <= cloudLastUpdatedAt) return false;
  cloudLastUpdatedAt = effTs;
  const hadLocal = !!(STATE && STATE.teams);
  const localPin = STATE?.settings?.pinCode;
  const localView = STATE?.activeView;
  const localGroup = STATE?.activeGroup;
  const localBracketTab = STATE?.activeBracketTab;
  STATE = migrateState(remote);
  STATE._cloudUpdatedAt = effTs;
  if (localPin) STATE.settings.pinCode = localPin;
  if (hadLocal) {
    if (localView) STATE.activeView = localView;
    if (localGroup) STATE.activeGroup = localGroup;
    if (localBracketTab) STATE.activeBracketTab = localBracketTab;
  }
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE)); } catch (e) { }
  if (typeof onApplied === 'function') onApplied();
  return true;
}

async function pullCloudState(onApplied, options = {}) {
  if (cloudPullInFlight) return false;
  const endpoint = getFirebaseEndpoint();
  const driveUrl = getDriveScriptUrl();
  if (!endpoint && !driveUrl) return false;
  cloudPullInFlight = true;
  try {
    if (endpoint) {
      const res = await fetch(endpoint, { cache: 'no-store' });
      if (res.ok) {
        const raw = await res.json();
        if (!raw) {
          if (options.seedIfEmpty && Number(STATE?._cloudUpdatedAt || 0) > 0) scheduleCloudPush();
          return false;
        }
        const remoteTs = Number(raw.updatedAt || raw._cloudUpdatedAt || 0);
        const remote = typeof raw.json === 'string' ? JSON.parse(raw.json) : raw;
        return applyRemoteCloudState(remote, remoteTs, onApplied);
      }
    }
    if (driveUrl) {
      const sep = driveUrl.includes('?') ? '&' : '?';
      const res = await fetch(`${driveUrl}${sep}action=load_state`, { cache: 'no-store' });
      if (!res.ok) return false;
      const raw = await res.json();
      if (!raw || !raw.ok || !raw.stateJson) return false;
      const remote = JSON.parse(raw.stateJson);
      return applyRemoteCloudState(remote, remote?._cloudUpdatedAt, onApplied);
    }
    return false;
  } catch (e) {
    return false;
  } finally {
    cloudPullInFlight = false;
  }
}

async function driveBridgeRequest(payload) {
  const url = getDriveScriptUrl();
  if (!url) return { ok: false, error: 'Chưa cấu hình Google Apps Script Web App URL.' };
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    return JSON.parse(await res.text());
  } catch (err) {
    return { ok: false, error: err?.message || 'Lỗi kết nối Google Drive.' };
  }
}

async function uploadImageToDrive({ category, fileName, replacePrefix, dataUrl }) {
  if (!getDriveScriptUrl()) return null;
  const res = await driveBridgeRequest({ action: 'upload_image', category, fileName, replacePrefix: replacePrefix || '', dataUrl });
  return (res && res.ok && res.imageUrl) ? res : null;
}

function deleteDriveFile(fileId) {
  if (!fileId || !getDriveScriptUrl()) return;
  driveBridgeRequest({ action: 'delete_file', fileId }).catch(() => { });
}

function scheduleDriveBackup() {
  if (!getDriveScriptUrl()) return;
  clearTimeout(driveBackupTimer);
  driveBackupTimer = setTimeout(() => backupStateToDrive(false, true), 4500);
}

async function backupStateToDrive(createSnapshot = false, silent = false) {
  if (!getDriveScriptUrl()) {
    if (!silent) showToast('Vui lòng dán URL Google Apps Script trong Cài đặt hệ thống trước.', 'warn');
    return false;
  }
  const payload = buildLightweightCloudPayload();
  Object.values(payload.teams || {}).forEach(t => {
    if (STATE.teams[t.id]?.captainPhone) t.captainPhone = STATE.teams[t.id].captainPhone;
  });
  const res = await driveBridgeRequest({ action: 'save_state', createSnapshot: !!createSnapshot, stateJson: JSON.stringify(payload, null, 2) });
  if (res && res.ok) {
    if (!silent) showToast(res.snapshotName ? `Đã lưu bản cố định lên Drive: ${res.snapshotName}` : `Đã đồng bộ dữ liệu lên Google Drive (${res.savedAt || 'OK'}).`, 'success');
    return true;
  }
  if (!silent) showToast('Lỗi sao lưu Google Drive: ' + (res?.error || 'Không rõ'), 'error');
  return false;
}

async function restoreStateFromDrive() {
  if (typeof requirePinUnlocked === 'function' && !requirePinUnlocked()) return;
  if (!getDriveScriptUrl()) { showToast('Chưa có URL Google Apps Script.', 'warn'); return; }
  if (!confirm('Khôi phục toàn bộ dữ liệu giải Liên Quân từ Google Drive?')) return;
  const res = await driveBridgeRequest({ action: 'load_state' });
  if (!res || !res.ok || !res.stateJson) { showToast('Không thể khôi phục: ' + (res?.error || 'Không tìm thấy file'), 'error'); return; }
  try {
    const parsed = JSON.parse(res.stateJson);
    const curUrl = getDriveScriptUrl();
    const curPin = STATE?.settings?.pinCode;
    STATE = migrateState(parsed);
    if (curUrl) STATE.settings.driveScriptUrl = curUrl;
    if (curPin) STATE.settings.pinCode = curPin;
    saveState();
    if (typeof renderAll === 'function') renderAll();
    showToast('Đã khôi phục dữ liệu giải Liên Quân từ Google Drive.', 'success');
  } catch (err) {
    showToast('Lỗi đọc dữ liệu Drive: ' + err.message, 'error');
  }
}

async function testDriveConnection() {
  if (!getDriveScriptUrl()) { showToast('Hãy dán URL Web App Google Apps Script trước.', 'warn'); return; }
  const res = await driveBridgeRequest({ action: 'ping' });
  if (res && res.ok) showToast(`Kết nối Google Drive thành công! Thư mục: "${res.folderName}"`, 'success');
  else showToast('Kết nối thất bại: ' + (res?.error || 'Kiểm tra lại quyền Anyone.'), 'error');
}

function buildFullExportSheetsPayload() {
  const ei = STATE?.eventInfo || {};
  const teamsArr = Object.values(STATE?.teams || {}).sort((a, b) => (a.seed || 99) - (b.seed || 99));
  const matchesArr = Object.values(STATE?.matches || {}).sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const doneCnt = matchesArr.filter(m => m.status === 'completed').length;
  const liveCnt = matchesArr.filter(m => m.status === 'live').length;

  let totalDepBase = 0, totalFine = 0, totalDepRem = 0;
  const teamRows = [['Seed', 'Bảng', 'Vị trí', 'Mã đội', 'Tag', 'Tên đầy đủ', 'Khoa', 'Lãnh đội', 'SĐT Lãnh đội', 'Đội trưởng', 'SĐT Đội trưởng', 'Check-in chính', 'Cọc ban đầu', 'Tổng phạt', 'Cọc hoàn trả', 'Đã hoàn cọc', 'Trạng thái']];
  const memRows = [['Seed đội', 'Tag', 'Tên đội', 'Bảng', 'STT TV', 'Vai trò', 'Họ và tên', 'Ingame', 'UID', 'Mã SV', 'Lớp', 'Khoa', 'Trạng thái Check-in']];

  teamsArr.forEach(t => {
    const ck = typeof getTeamCheckinCounts === 'function' ? getTeamCheckinCounts(t.id) : { checkedIn: 0 };
    const vs = typeof getTeamViolationSummary === 'function' ? getTeamViolationSummary(t.id) : { depositBase: 200000, totalFine: 0, depositRemaining: 200000, isDQ: t.status === 'dq' };
    totalDepBase += Number(vs.depositBase || 0);
    totalFine += Number(vs.totalFine || 0);
    totalDepRem += Number(vs.depositRemaining || 0);
    teamRows.push([
      t.seed || '', t.group || '', t.groupPos || '', t.id, t.tag || '', t.name || '', t.faculty || '',
      t.leaderName || '', t.leaderPhone || '', t.captainName || '', t.captainPhone || '',
      `${ck.checkedIn}/5`, vs.depositBase, vs.totalFine, vs.depositRemaining,
      t.depositRefunded ? 'Đã hoàn' : 'Chưa hoàn', vs.isDQ ? 'Bị loại (DQ)' : 'Đang thi đấu'
    ]);
    (t.members || []).forEach((m, idx) => {
      const role = idx === 0 ? 'Đội trưởng' : (idx < 5 && !m.isSub ? 'Chính' : 'Dự bị');
      const ckLbl = typeof getMemberCheckinMeta === 'function' ? getMemberCheckinMeta(m.status).label : (m.status || 'pending');
      memRows.push([
        t.seed || '', t.tag || '', t.name || '', t.group || '', idx + 1, role,
        m.name || '', m.ign || '', m.uid || '', m.studentId || '', m.lop || '', m.khoa || t.faculty || '', ckLbl
      ]);
    });
  });

  const dispTeam = tid => (typeof getTeamDisplay === 'function' ? getTeamDisplay(tid, '') : (tid || ''));
  const matchRows = [['Mã trận', 'Bảng', 'Nhánh', 'Vòng', 'BO', 'Đội A', 'Tỉ số A', 'Tỉ số B', 'Đội B', 'Đội thắng', 'Bàn đấu', 'Trọng tài', 'Giờ đấu', 'Trạng thái', 'Ghi chú', 'Ảnh minh chứng (Drive)']];
  matchesArr.forEach(m => {
    const proofLinks = (m.games || []).map(g => g.proofDriveUrl || g.proofUrl || '').filter(u => /^https?:\/\//i.test(u)).join(' | ');
    matchRows.push([
      m.id, m.group || 'CK', m.bracket || '', m.roundName || '', `BO${m.bo || 1}`,
      dispTeam(m.teamAId) || m.sourceA || '', m.scoreA || 0, m.scoreB || 0,
      dispTeam(m.teamBId) || m.sourceB || '', m.winnerId ? dispTeam(m.winnerId) : '',
      m.stationId || '', m.refereeName || '', m.scheduledTime || '', m.status || '', m.note || '', proofLinks
    ]);
  });

  const seatRows = [['Hội trường', 'Mã ghế', 'Hãng/Nhãn hiển thị', 'Mã đội', 'Đội tuyển', 'Bảng', 'Ghi chú']];
  ['HT1', 'HT2'].forEach(hk => {
    const cells = STATE?.seatingMaps?.[hk]?.cells || {};
    Object.keys(cells).sort().forEach(k => {
      const c = cells[k];
      if (!c || (!c.teamId && !c.label)) return;
      const t = c.teamId ? STATE.teams?.[c.teamId] : null;
      seatRows.push([hk, k, c.label || (t ? dispTeam(t.id) : ''), c.teamId || '', t ? t.name : '', t ? (t.group || '') : (c.badgeColor || ''), c.note || '']);
    });
  });

  const violRows = [['Loại', 'Thời gian', 'Đội / Trận', 'Nội dung / Lỗi', 'Mức phạt / Quyết định', 'Trừ cọc (VNĐ)', 'Xử thua', 'Link bằng chứng']];
  (STATE?.violations || []).forEach(v => {
    violRows.push(['Xử phạt', v.ts || '', dispTeam(v.teamId), `#${v.ruleStt || ''}. ${v.ruleTitle || ''}`, v.actionSummary || '', Number(v.fineAmount || 0), v.disqualified ? 'DQ' : (v.forfeitMatch ? 'Thua trận' : (v.forfeitGame ? 'Thua ván' : '')), v.evidenceDriveUrl || v.evidenceUrl || '']);
  });
  (STATE?.disputes || []).forEach(d => {
    violRows.push(['Khiếu nại', d.ts || '', `${dispTeam(d.teamId)} (${d.matchId || ''})`, d.title || '', d.resolution || d.status || '', 0, '', d.evidenceDriveUrl || d.evidenceUrl || '']);
  });

  const rankRows = [['Loại', 'Thứ hạng / Mã', 'Đội / Tuyển thủ', 'Thành tích / Mô tả', 'Thắng - Thua / Ghi chú']];
  if (typeof computeFinalStandings === 'function') {
    computeFinalStandings().forEach(s => {
      rankRows.push(['BXH Đội', s.rankLabel, dispTeam(s.teamId), s.stageLabel, `Trận ${s.mWin}-${s.mLose} · Ván ${s.gWin}-${s.gLose}`]);
    });
  }
  if (typeof computeMvpLeaderboard === 'function') {
    computeMvpLeaderboard().forEach((mv, idx) => {
      rankRows.push(['MVP', `#${idx + 1}`, mv.playerName, mv.teamDisplay || '', `${mv.mvpCount} MVP`]);
    });
  }
  (STATE?.prizes || []).forEach(p => {
    rankRows.push(['Giải thưởng', p.rankLabel, `${p.qty || 1} suất`, p.reward || '', p.note || '']);
  });

  const overviewRows = [
    ['Hạng mục', 'Giá trị'],
    ['Tên giải đấu', ei.title || ''],
    ['Đơn vị tổ chức', ei.club || ''],
    ['Địa điểm', ei.venue || ''],
    ['Thể thức', ei.formatSummary || ''],
    ['Tổng số đội tuyển', teamsArr.length],
    ['Tổng số thành viên', memRows.length - 1],
    ['Tổng số trận đấu', matchesArr.length],
    ['Số trận đã hoàn thành', doneCnt],
    ['Số trận đang diễn ra', liveCnt],
    ['Tổng tiền cọc dự kiến (VNĐ)', totalDepBase],
    ['Tổng tiền phạt đã trừ (VNĐ)', totalFine],
    ['Tổng tiền cọc hoàn trả (VNĐ)', totalDepRem],
    ['Thời điểm xuất dữ liệu', new Date().toLocaleString('vi-VN')]
  ];

  return [
    { title: '01_Tong_Quan', rows: overviewRows },
    { title: '02_Doi_Tuyen', rows: teamRows },
    { title: '03_Thanh_Vien', rows: memRows },
    { title: '04_Tran_Dau', rows: matchRows },
    { title: '05_Cho_Ngoi', rows: seatRows },
    { title: '06_Xu_Phat_Khieu_Nai', rows: violRows },
    { title: '07_BXH_MVP_Thuong', rows: rankRows }
  ];
}

async function exportAllToGoogleDriveAndSheets() {
  if (!getDriveScriptUrl()) {
    showToast('Vui lòng dán URL Web App Google Apps Script vào ô bên trên trước.', 'warn');
    return false;
  }
  showToast('Đang xuất toàn bộ dữ liệu (JSON + 7 tab Google Trang tính) lên Google Drive...', 'info', 4000);
  const payload = buildLightweightCloudPayload();
  Object.values(payload.teams || {}).forEach(t => {
    if (STATE.teams[t.id]?.captainPhone) t.captainPhone = STATE.teams[t.id].captainPhone;
  });
  const res = await driveBridgeRequest({
    action: 'export_full_drive_sheets',
    stateJson: JSON.stringify(payload, null, 2),
    sheets: buildFullExportSheetsPayload()
  });
  if (res && res.ok) {
    STATE.settings.lastDriveSheetUrl = res.sheetUrl || '';
    STATE.settings.lastDriveFolderUrl = res.folderUrl || '';
    saveState();
    const box = document.getElementById('driveExportLinksHost');
    if (box) {
      box.innerHTML = `
        <div style="margin-top:8px;padding:8px;background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.35);border-radius:5px;font-size:12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
          <strong style="color:var(--emerald);">Đã xuất lúc ${escHtml(res.savedAt || 'xong')}:</strong>
          ${res.sheetUrl ? `<a href="${escHtml(res.sheetUrl)}" target="_blank" rel="noopener" class="btn btn-xs btn-emerald">Mở Google Trang tính (7 tab)</a>` : ''}
          ${res.folderUrl ? `<a href="${escHtml(res.folderUrl)}" target="_blank" rel="noopener" class="btn btn-xs btn-cyan">Mở Thư mục Drive</a>` : ''}
        </div>
      `;
    }
    showToast(`Đã lưu JSON & Google Trang tính lên Drive (${res.savedAt || 'OK'})!`, 'success', 5000);
    return true;
  }
  showToast('Lỗi xuất lên Drive & Sheets: ' + (res?.error || 'Kiểm tra lại quyền SpreadsheetApp trong Apps Script.'), 'error', 6000);
  return false;
}

/* ==================== PERSISTENCE, HISTORY & THEME ==================== */
function saveState(skipCloud = false) {
  if (STATE && !skipCloud) {
    STATE._cloudUpdatedAt = Date.now();
    cloudLastUpdatedAt = Math.max(cloudLastUpdatedAt, STATE._cloudUpdatedAt);
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE));
  } catch (e) {
    try {
      const slim = buildLightweightCloudPayload();
      if (STATE?.settings?.pinCode) slim.settings.pinCode = STATE.settings.pinCode;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
    } catch (e2) { }
  }
  broadcastSync();
  if (!skipCloud) {
    scheduleCloudPush();
    scheduleDriveBackup();
  }
  updateHistoryButtons();
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.teams && parsed.matches && typeof parsed.matches === 'object') {
        STATE = migrateState(parsed);
        cloudLastUpdatedAt = Number(STATE?._cloudUpdatedAt || 0);
        applyThemeUI();
        return;
      }
    }
  } catch (e) { }
  STATE = createInitialState();
  cloudLastUpdatedAt = 0;
  applyThemeUI();
  saveState(true);
}

function pushUndoSnapshot() {
  UNDO_STACK.push(JSON.stringify(STATE));
  if (UNDO_STACK.length > MAX_HISTORY) UNDO_STACK.shift();
  REDO_STACK = [];
  updateHistoryButtons();
}

function addAudit(type, summary) {
  STATE.auditLog.unshift({ id: Date.now() + Math.random(), ts: nowTimeStr(), type, summary });
  if (STATE.auditLog.length > 500) STATE.auditLog.length = 500;
}

function undoAction() {
  if (typeof requirePinUnlocked === 'function' && !requirePinUnlocked()) return;
  if (!UNDO_STACK.length) { showToast('Không có thao tác để hoàn tác.', 'warn'); return; }
  REDO_STACK.push(JSON.stringify(STATE));
  STATE = migrateState(JSON.parse(UNDO_STACK.pop()));
  saveState();
  applyThemeUI();
  if (typeof renderAll === 'function') renderAll();
  showToast('Đã hoàn tác thao tác gần nhất.', 'success');
}

function redoAction() {
  if (typeof requirePinUnlocked === 'function' && !requirePinUnlocked()) return;
  if (!REDO_STACK.length) return;
  UNDO_STACK.push(JSON.stringify(STATE));
  STATE = migrateState(JSON.parse(REDO_STACK.pop()));
  saveState();
  applyThemeUI();
  if (typeof renderAll === 'function') renderAll();
  showToast('Đã làm lại thao tác.', 'info');
}

function updateHistoryButtons() {
  const u = document.getElementById('btnUndo');
  const r = document.getElementById('btnRedo');
  if (u) u.disabled = UNDO_STACK.length === 0;
  if (r) r.disabled = REDO_STACK.length === 0;
}

function applyThemeUI() {
  const isLight = STATE?.settings?.theme === 'light';
  document.documentElement.setAttribute('data-theme', isLight ? 'light' : 'dark');
  const btn = document.getElementById('btnThemeToggle');
  if (btn) btn.textContent = isLight ? 'Giao diện: Sáng' : 'Giao diện: Tối';
  document.body.classList.toggle('sidebar-collapsed', !!STATE?.settings?.sidebarCollapsed);
}

function toggleTheme() {
  STATE.settings.theme = STATE.settings.theme === 'light' ? 'dark' : 'light';
  applyThemeUI();
  saveState();
}

function toggleSidebar() {
  if (window.innerWidth <= 960) {
    document.body.classList.toggle('mobile-nav-open');
  } else {
    STATE.settings.sidebarCollapsed = !STATE.settings.sidebarCollapsed;
    document.body.classList.toggle('sidebar-collapsed', STATE.settings.sidebarCollapsed);
    saveState();
  }
}

function closeMobileSidebar() {
  document.body.classList.remove('mobile-nav-open');
}

/* ==================== CLEAN URL HELPERS ==================== */
function getPageUrl(pageBase, queryStr = '') {
  const suffix = queryStr ? `?${queryStr}` : '';
  const isHttp = location.protocol === 'http:' || location.protocol === 'https:';
  if (isHttp) {
    return `${location.origin}${pageBase ? '/' + pageBase + '/' : '/'}${suffix}`;
  }
  const inSubdir = /\/(led|player|referee)\/index\.html$/i.test(location.pathname);
  const prefix = inSubdir ? '../' : './';
  const target = pageBase ? `${prefix}${pageBase}/index.html${suffix}` : `${prefix}index.html${suffix}`;
  try { return new URL(target, window.location.href).href; } catch (e) { return target; }
}

(function stripIndexHtmlFromAddressBar() {
  try {
    if ((location.protocol === 'http:' || location.protocol === 'https:') && /\/index\.html$/i.test(location.pathname)) {
      const clean = location.pathname.replace(/\/index\.html$/i, '/') + location.search + location.hash;
      history.replaceState(null, '', clean);
    }
  } catch (e) { }
})();

/* ==================== SYNCED COUNTDOWN TIMER ==================== */
function updateTimerDisplays() {
  const str = formatTimer(timerRemaining);
  ['headerTimerDisplay', 'ledBigClock', 'playerTimerDisplay', 'refTimerDisplay'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.textContent = str; el.classList.toggle('urgent', timerRemaining <= 30); }
  });
  const btn = document.getElementById('btnTimerToggle');
  if (btn) btn.textContent = timerRunning ? 'Dừng' : 'Chạy';
}

function syncTimerFromState() {
  const t = STATE?.timer || { remainingSec: 300, running: false, targetTs: null };
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  if (t.running && t.targetTs) {
    timerRemaining = Math.max(0, Math.ceil((t.targetTs - Date.now()) / 1000));
    timerRunning = timerRemaining > 0;
    if (timerRunning) {
      timerInterval = setInterval(() => {
        timerRemaining = Math.max(0, Math.ceil((STATE.timer.targetTs - Date.now()) / 1000));
        updateTimerDisplays();
        if (timerRemaining <= 0) {
          clearInterval(timerInterval);
          timerInterval = null;
          timerRunning = false;
          STATE.timer = { remainingSec: 0, running: false, targetTs: null };
          saveState();
          updateTimerDisplays();
        }
      }, 500);
    }
  } else {
    timerRemaining = t.remainingSec ?? 300;
    timerRunning = false;
  }
  updateTimerDisplays();
}

function toggleTimer() {
  if (timerRunning) {
    STATE.timer = { remainingSec: timerRemaining, running: false, targetTs: null };
  } else {
    const sec = timerRemaining > 0 ? timerRemaining : 300;
    STATE.timer = { remainingSec: sec, running: true, targetTs: Date.now() + sec * 1000 };
  }
  saveState();
  syncTimerFromState();
}

function resetTimer(sec = 300) {
  STATE.timer = { remainingSec: sec, running: false, targetTs: null };
  saveState();
  syncTimerFromState();
}

/* ==================== ANTI-INSPECT / BLOCK F12 SHORTCUTS ==================== */
(function initDevToolsShortcutGuard() {
  if (typeof document === 'undefined') return;
  document.addEventListener('contextmenu', e => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    e.preventDefault();
  }, true);
  document.addEventListener('keydown', e => {
    const k = String(e.key || '').toUpperCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;
    const isF12 = (e.key === 'F12' || e.keyCode === 123);
    const isInspectShortcut = (ctrlOrMeta && e.shiftKey && ['I', 'J', 'C', 'K'].includes(k))
      || (ctrlOrMeta && e.altKey && ['I', 'J', 'C'].includes(k))
      || (ctrlOrMeta && k === 'U');
    if (isF12 || isInspectShortcut) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
  }, true);
})();
