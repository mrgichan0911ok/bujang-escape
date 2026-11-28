/* 화면·판 진행·보너스(localStorage) */
const $ = s => document.querySelector(s);
const FREE_PER_DAY = 3, SHARE_BONUS = 2, SHARE_MAX = 2, CLEAR_BONUS = 1;
const GAME_URL = location.href.split('#')[0].split('?')[0];

/* ---------- 하루 장부 ---------- */
function today() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function loadDay() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem('bt_day')); } catch (e) {}
  if (!d || d.date !== today()) d = { date: today(), played: 0, bonus: 0, shareUsed: 0 };
  return d;
}
function saveDay(d) { localStorage.setItem('bt_day', JSON.stringify(d)); }
function playsLeft() { const d = loadDay(); return FREE_PER_DAY + d.bonus - d.played; }
function stage2Open() { return localStorage.getItem('bt_stage2') === '1'; }

/* ---------- 홈 ---------- */
let selStage = 1;
function renderHome() {
  const d = loadDay(), left = playsLeft();
  $('#leftCount').textContent = left;
  $('#shareInfo').textContent = `오늘 공유 보너스 ${d.shareUsed}/${SHARE_MAX}회 사용`;
  const s2 = $('#stage2Btn');
  s2.disabled = !stage2Open();
  s2.querySelector('small').textContent = stage2Open() ? '해금됨 · 최 대표 (58)' : '🔒 1단계 칼퇴 성공 시 해금';
  document.querySelectorAll('.stageBtn').forEach(b => b.classList.toggle('on', +b.dataset.stage === selStage));
  $('#startBtn').hidden = left <= 0;
  $('#outBox').hidden = left > 0;
  $('#homeShareBtn').hidden = d.shareUsed >= SHARE_MAX;
  $('#outMsg').textContent = d.shareUsed >= SHARE_MAX ? '오늘 판을 다 썼어요. 내일 다시 퇴근해 봐요!' : '오늘 무료 판을 다 썼어요.';
}
function show(id) { ['#home', '#game'].forEach(s => $(s).hidden = s !== id); }

/* ---------- 판 ---------- */
let G = null;
const MOODS = [[30, '😠 짜증 MAX'], [50, '😒 심드렁'], [70, '😐 고민 중'], [85, '🙂 누그러짐'], [999, '😄 흐뭇']];
function mood(g) { return MOODS.find(m => g < m[0])[1]; }

function startGame() {
  if (playsLeft() <= 0) return renderHome();
  const d = loadDay(); d.played++; saveDay(d);
  const st = STAGES[selStage];
  const keys = Object.keys(WEAK);
  G = { stage: selStage, st, weakness: keys[Math.floor(Math.random() * keys.length)],
        gauge: st.start, turn: st.turns, history: [], busy: false, over: false, hintUsed: false, minute: 55 };
  $('#bossName').textContent = st.boss;
  $('#bossAvatar').textContent = st.avatar;
  $('#chatTitle').textContent = st.title;
  $('#goalMark').style.left = st.goal + '%';
  $('#goalTxt').textContent = '목표 ' + st.goal + '%';
  $('#chat').innerHTML = '';
  $('#hintBtn').disabled = false;
  $('#msg').value = ''; $('#msg').disabled = false; $('#sendBtn').disabled = false;
  updateTop(0);
  show('#game');
  addSys(selStage === 1 ? '금요일 오후 5:55 · 가방을 싸려는 순간…' : '금요일 오전 9:30 · 대표실 앞');
  st.open.forEach((t, i) => setTimeout(() => addBoss(t), 400 + i * 700));
}

function clock() {
  const t = G.stage === 2 ? 9 * 60 + 30 + (G.st.turns - G.turn) * 3 : 17 * 60 + G.minute;   // 분 단위
  const h = Math.floor(t / 60), m = t % 60;
  return (h > 12 ? h - 12 : h) + ':' + String(m).padStart(2, '0');
}
function updateTop(delta) {
  $('#gaugeFill').style.width = Math.max(0, Math.min(100, G.gauge)) + '%';
  $('#gaugeFill').classList.toggle('hot', G.gauge >= G.st.goal);
  $('#gaugeNum').textContent = G.gauge + '%';
  $('#turnNum').textContent = G.turn;
  $('#moodTxt').textContent = mood(G.gauge);
  $('#clockTxt').textContent = clock();
  if (delta) {
    const f = $('#gaugeFloat');
    f.textContent = (delta > 0 ? '+' : '') + delta + '%';
    f.className = 'float ' + (delta > 0 ? 'up' : 'down');
    void f.offsetWidth; f.classList.add('go');
  }
}

function bubble(cls, html) {
  const el = document.createElement('div');
  el.className = 'row ' + cls; el.innerHTML = html;
  $('#chat').appendChild(el); $('#chat').scrollTop = 1e9;
  return el;
}
function esc(s) { return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function addSys(t) { bubble('sys', `<span>${esc(t)}</span>`); }
function addBoss(t, delta) {
  const tag = delta ? `<em class="${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '+' : ''}${delta}%</em>` : '';
  bubble('boss', `<div class="ava">${G.st.avatar}</div><div><b>${esc(G.st.boss.split(' (')[0])}</b><p>${esc(t)}</p>${tag}</div>`);
  G.history.push({ role: 'boss', text: t });
}
function addMe(t) { bubble('me', `<p>${esc(t)}</p>`); G.history.push({ role: 'user', text: t }); }

async function send() {
  const t = $('#msg').value.trim();
  if (!t || !G || G.busy || G.over) return;
  $('#msg').value = '';
  G.busy = true; $('#sendBtn').disabled = true;
  addMe(t);
  const typing = bubble('boss typing', `<div class="ava">${G.st.avatar}</div><div><p>…</p></div>`);
  const r = await requestReply({ stage: G.stage, weakness: G.weakness, gauge: G.gauge, turn: G.turn, history: G.history, message: t });
  typing.remove();
  G.gauge = Math.max(0, Math.min(100, G.gauge + r.delta));
  G.turn--; G.minute++;
  addBoss(r.text, r.delta);
  updateTop(r.delta);
  G.busy = false; $('#sendBtn').disabled = false; $('#msg').focus();
  if (G.gauge >= G.st.goal) finish(true);
  else if (G.turn <= 0) finish(false);
}

function hint() {
  if (!G || G.hintUsed) return;
  G.hintUsed = true; $('#hintBtn').disabled = true;
  addSys('💡 ' + G.st.hint[G.weakness]);
}

/* ---------- 끝 ---------- */
function finish(win) {
  G.over = true; $('#msg').disabled = true; $('#sendBtn').disabled = true;
  const L = G.st.lines;
  setTimeout(() => addBoss(win ? pick(L.win) : pick(L.lose)), 500);
  G.result = { win, roast: win ? null : pick(L.roast), weakness: WEAK[G.weakness].name };
  if (win) {
    const d = loadDay(); d.bonus += CLEAR_BONUS; saveDay(d);
    if (G.stage === 1) localStorage.setItem('bt_stage2', '1');
  }
  setTimeout(() => maybeAd(() => showResult()), 1600);
}

function maybeAd(next) {
  if (localStorage.getItem('bt_ad_seen') === '1') return next();
  localStorage.setItem('bt_ad_seen', '1');
  const m = $('#adModal'), b = $('#adClose');
  m.hidden = false; b.disabled = true;
  let n = 5; b.textContent = n + '초 후 닫기';
  const iv = setInterval(() => {
    n--;
    if (n <= 0) { clearInterval(iv); b.disabled = false; b.textContent = '✕ 닫기'; }
    else b.textContent = n + '초 후 닫기';
  }, 1000);
  b.onclick = () => { m.hidden = true; next(); };
}

let cardBlob = null;
function showResult() {
  const r = G.result;
  drawCard(r).then(blob => {
    cardBlob = blob;
    $('#cardImg').src = URL.createObjectURL(blob);
  });
  const left = playsLeft(), d = loadDay();
  let note = '';
  if (r.win) note = `🎁 클리어 보너스 무료 +${CLEAR_BONUS}판!` + (G.stage === 1 ? ' · 2단계 「대표님께 금요일 반차 따내기」 해금!' : '');
  $('#resNote').textContent = note + ` (남은 판 ${left})`;
  $('#resBonusBtn').hidden = !(left <= 0 && d.shareUsed < SHARE_MAX);
  $('#againBtn').hidden = left <= 0;
  $('#resModal').hidden = false;
}

/* 사원증 카드 그림 */
function wrap(ctx, text, x, y, maxW, lh) {
  let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxW) { ctx.fillText(line, x, y); line = ch; y += lh; }
    else line += ch;
  }
  ctx.fillText(line, x, y);
}
function drawCard(r) {
  const c = document.createElement('canvas'); c.width = 720; c.height = 1080;
  const x = c.getContext('2d');
  const main = r.win ? '#16a34a' : '#dc2626', sub = r.win ? '#facc15' : '#475569';
  x.fillStyle = '#0f172a'; x.fillRect(0, 0, 720, 1080);
  // 줄
  x.fillStyle = main; x.fillRect(330, 0, 60, 130);
  x.fillStyle = '#cbd5e1'; x.fillRect(300, 120, 120, 40);
  // 카드
  x.fillStyle = '#fff'; roundRect(x, 70, 150, 580, 860, 36); x.fill();
  x.fillStyle = main; roundRect(x, 70, 150, 580, 170, 36); x.fill(); x.fillRect(70, 260, 580, 60);
  x.fillStyle = '#fff'; x.textAlign = 'center';
  x.font = 'bold 30px sans-serif'; x.fillText('(주)금요일상사 · 사원증', 360, 215);
  x.font = 'bold 42px sans-serif'; x.fillText(r.win ? '[칼퇴 마스터 사원증]' : '[주말 출근 확정 사원증]', 360, 280);
  // 사진칸
  x.fillStyle = sub; roundRect(x, 270, 350, 180, 210, 20); x.fill();
  x.font = '110px sans-serif'; x.fillText(r.win ? '😎' : '😭', 360, 500);
  x.fillStyle = '#0f172a'; x.font = 'bold 44px sans-serif'; x.fillText(r.win ? '칼퇴 마스터' : '주말 근무조', 360, 620);
  x.font = '28px sans-serif'; x.fillStyle = '#334155';
  x.fillText(`${G.st.boss} 설득 · 결재 게이지 ${G.gauge}%`, 360, 670);
  x.fillText(`사용 턴 ${G.st.turns - G.turn}/${G.st.turns} · 약점: ${r.weakness}`, 360, 712);
  x.fillStyle = '#f1f5f9'; roundRect(x, 110, 745, 500, 150, 20); x.fill();
  x.fillStyle = r.win ? '#166534' : '#991b1b'; x.font = 'bold 30px sans-serif';
  const quote = r.win ? `"${G.stage === 1 ? '오늘은 내가 졌다. 얼른 가게!' : '반차 결재. 오후는 자네 것!'}"` : `"${r.roast}"`;
  x.textAlign = 'left'; wrap(x, quote, 135, 800, 450, 42);
  x.textAlign = 'center'; x.fillStyle = '#64748b'; x.font = '24px sans-serif';
  x.fillText(G.st.title, 360, 950);
  x.fillStyle = '#94a3b8'; x.font = '22px sans-serif'; x.fillText(GAME_URL.replace(/^https?:\/\//, ''), 360, 1050);
  return new Promise(res => c.toBlob(res, 'image/png'));
}
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.roundRect ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h); }

/* 저장·공유 */
function saveImg() {
  if (!cardBlob) return;
  const a = document.createElement('a'); a.href = URL.createObjectURL(cardBlob);
  a.download = '부장님탈출_사원증.png'; a.click();
}
function shareText() {
  if (G && G.result) return G.result.win ? `나 ${G.st.boss} 설득하고 칼퇴 성공함 😎 너도 해봐` : `${G.st.boss}한테 붙잡혀 주말 출근 확정… 😭 너는 탈출할 수 있음?`;
  return '금요일 5시 55분, 부장님 탈출기 — 너는 칼퇴할 수 있음?';
}
async function doShare() {          // 공유를 실제로 마쳤으면(또는 대체 수단이 끝났으면) true
  const text = shareText();
  try {
    if (cardBlob && navigator.canShare) {
      const file = new File([cardBlob], '부장님탈출_사원증.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, url: GAME_URL }); return true; }
    }
    if (navigator.share) { await navigator.share({ title: '부장님 탈출기', text, url: GAME_URL }); return true; }
  } catch (e) { if (e.name === 'AbortError') return false; }
  try { await navigator.clipboard.writeText(text + ' ' + GAME_URL); toast('링크를 복사했어요! 친구에게 붙여넣어 보내세요'); return true; }
  catch (e) { prompt('아래 링크를 복사해 공유하세요', GAME_URL); return true; }
}
async function shareForBonus() {
  const d = loadDay();
  if (d.shareUsed >= SHARE_MAX) return toast('공유 보너스는 하루 2번까지예요');
  if (await doShare()) {
    const d2 = loadDay(); d2.shareUsed++; d2.bonus += SHARE_BONUS; saveDay(d2);
    toast(`무료 +${SHARE_BONUS}판 받았어요!`);
    renderHome();
    if (!$('#resModal').hidden) { $('#resBonusBtn').hidden = true; $('#againBtn').hidden = false; $('#resNote').textContent = `🎁 공유 보너스 +${SHARE_BONUS}판 (남은 판 ${playsLeft()})`; }
  }
}
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2200); }

/* ---------- 이벤트 ---------- */
document.querySelectorAll('.stageBtn').forEach(b => b.onclick = () => { if (!b.disabled) { selStage = +b.dataset.stage; renderHome(); } });
$('#startBtn').onclick = startGame;
$('#homeShareBtn').onclick = shareForBonus;
$('#sendBtn').onclick = send;
$('#msg').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } });
$('#hintBtn').onclick = hint;
$('#backBtn').onclick = () => { if (G && !G.over && !confirm('지금 나가면 이번 판은 사라져요. 나갈까요?')) return; G = null; show('#home'); renderHome(); };
$('#saveBtn').onclick = saveImg;
$('#shareBtn').onclick = () => doShare();
$('#resBonusBtn').onclick = shareForBonus;
$('#againBtn').onclick = () => { $('#resModal').hidden = true; startGame(); };
$('#homeBtn').onclick = () => { $('#resModal').hidden = true; G = null; show('#home'); renderHome(); };
renderHome();
