/* 응답 엔진 — requestReply() 하나만 바꾸면 실제 LLM API 로 전환된다.
 * ENGINE.mode = 'local' : 키워드·약점 일치로 굴러가는 로컬 시뮬레이션(지금 데모)
 * ENGINE.mode = 'api'   : ENGINE.apiUrl 로 POST (Cloudflare Workers / Vercel 함수)
 *   요청 본문  { stage, weakness, gauge, turn, history:[{role,text}], message }
 *   기대 응답  { text: "부장님 대사", delta: 정수(-20~+22), mood?: "문자열" }
 */
const ENGINE = { mode: 'local', apiUrl: '' };

const WEAK = {
  family: { name: '가족·건강 핑계형',
    words: ['아이','애기','아기','딸','아들','아내','와이프','남편','부모','어머니','엄마','아버지','아빠','장모','장인','시어머니','시댁','처가','병원','아파','아프','몸살','건강','감기','열이','약을','약 ','검진','수술','입원','할머니','할아버지','제사','생일','기념일','가족','강아지','고양이','어린이집','유치원','학원','픽업'] },
  fact: { name: '업무 완료 팩트형',
    words: ['완료','끝냈','끝났','끝내','마감','보고서','제출','메일','정리','공유','결재','처리','마무리','자료','엑셀','업무','일정','월요일','오전','미리','백업','다 했','다했','데이터','수치','%','파일','폴더','드라이브','체크','리스트','인수인계','올려','보내드','첨부'] },
  flattery: { name: '아부·비위 맞추기형',
    words: ['덕분','존경','멋지','멋있','최고','젊어','동안','대단','배우','리더','센스','넥타이','머리','헤어','골프','인품','역시','닮고','롤모델','선배','커피','사드','모시','훌륭','카리스마','감동','명언','가르침','부장님같','부장님 같'] },
};
const NEG = ['싫','못하겠','안 해','안해','왜요','데이트','술약속','소개팅','놀러','여행','클럽','칼퇴','근로기준','노동법','신고','꼰대','ㅡㅡ','짜증','몰라','알바','퇴사','그만둘','게임','ㅅㅂ','시발','씨발','미친'];

const STAGES = {
  1: { title: '금요일 5시 55분, 부장님 탈출기', boss: '박 부장 (49)', avatar: '👨‍💼', start: 25, goal: 85, turns: 10,
    open: ['어디 가나? 잠깐 이리 와보게.', '자네 가방 벌써 쌌나? 허허… 잠깐 앉아봐. 월요일 건으로 할 얘기가 좀 있어.'],
    hint: { family: '부장님 책상 위 가족사진 액자를 자꾸 만지작거리신다… 요즘 집안 일로 마음이 약해지신 듯?',
            fact: '부장님 모니터에 「월요일 오전 보고 — 자료 누락 주의!!」 포스트잇이 붙어 있다.',
            flattery: '부장님이 오늘 새로 맨 넥타이를 거울에 비춰 보며 흐뭇해하신다.' },
    lines: {
      weak: { family: ['…그래? 집에 일이 있으면 가봐야지. 나도 애들 어릴 땐 그랬어.', '건강이 최고지. 나도 작년에 검진 받고 철들었네. 음…', '가족 얘기 나오니 할 말이 없구만. 허허, 사모님 기다리시겠어.', '아이고, 그런 사정이면 진작 말하지 그랬나.'],
              fact:   ['오, 보고서 벌써 끝냈어? 어디 한번 보자… 흠, 깔끔하네.', '월요일 자료까지 올려놨다고? 자네 요즘 일 좀 하는구만.', '마감 다 쳤으면 뭐… 내가 붙잡을 명분이 없지.', '공유 드라이브에 다 있다? 좋아, 그건 인정.'],
              flattery: ['허허, 이 친구 보는 눈은 있어가지고.', '넥타이 알아봐 주는 건 자네밖에 없어. 우리 딸도 몰라.', '젊어 보인다고? 에이… (입꼬리 올라감)', '역시 사람이 센스가 있어야 돼. 음음.'] },
      other: ['그래서? 요점이 뭔가.', '음… 일리는 있는데 말이야.', '말은 그럴싸하구만. 근데 그게 다야?', '흠. 조금은 알겠네.', '그건 그거고, 월요일은 어쩔 건데?'],
      neg:   ['허! 요즘 친구들은 참 당당해.', '칼퇴? 나 때는 그런 단어도 없었어.', '자네 지금 나한테 따지는 건가?', '말 한번 시원하게 하네. 주말에 시원하게 출근하게.', '…방금 그 말, 인사고과에 적어둬도 되지?'],
      none:  ['그래서 뭐 어쩌라고.', '무슨 소린지 하나도 모르겠네.', '응? 다시 말해봐.', '그런 얘기 할 거면 앉아서 엑셀이나 하게.', '(부장님이 하품을 한다)'],
      rude:  ['말이 좀 짧다?', '자네 나랑 친구 먹었나?'],
      repeat:['그 얘기 아까 했잖아.', '레퍼토리가 그거 하나야?'],
      win:   ['에휴, 알았어 알았어. 가봐! 월요일에 보자고.', '오늘은 내가 졌다. 얼른 가게, 차 막히기 전에.'],
      lose:  ['자, 그럼 내일 10시에 보자고. 커피는 자네가 사 오고.', '주말에 나와서 같이 정리하자. 가족 같은 회사잖아?'],
      roast: ['말은 많은데 핵심이 없어. 보고서랑 똑같구만.', '설득은 결재처럼 근거부터 올리는 거야.', '자네 퇴근 의지는 100점, 설득력은 0점.', '그 실력이면 주말 출근이 오히려 성장이야.'] },
  },
  2: { title: '대표님께 금요일 반차 따내기', boss: '최 대표 (58)', avatar: '🧓', start: 20, goal: 85, turns: 10,
    open: ['자네가 박 부장 꺾었다는 그 친구인가? 반차를 쓰겠다고?', '금요일 반차라… 이유부터 들어보지. 짧게.'],
    hint: { family: '대표님 휴대폰 배경화면이 손주 사진이다. 통화할 때 목소리가 한 톤 부드러워지신다.',
            fact: '대표님 책상에 「성과 = 숫자」라고 쓰인 액자가 걸려 있다.',
            flattery: '대표님 방에 「올해의 경영인」 상패가 정면에 반짝반짝 닦여 있다.' },
    lines: {
      weak: { family: ['가족 일이면… 음, 나도 손주 얼굴 보는 낙에 산다네.', '건강 챙겨야지. 회사는 사람이 자산이야.', '그런 사정이라면야… 내가 모질게 굴 수 없지.'],
              fact:   ['숫자로 말하는 친구는 오랜만이군. 계속해 봐.', '이번 분기 목표 벌써 넘겼다고? 흠, 좋아.', '인수인계까지 끝냈다? 이거 준비된 사람이구만.'],
              flattery: ['허허, 내 경영 철학을 아는 사람이 있었네.', '상패 봤나? 그거 닦느라 비서가 고생 좀 했지.', '자네 말을 들으니 기분이 나쁘진 않군.'] },
      other: ['그래서 회사엔 무슨 이득이지?', '음, 근거가 조금 약해.', '반차의 명분으로는 2% 부족하군.', '나쁘지 않아. 그런데?'],
      neg:   ['요즘 직원들은 권리부터 말하는군.', '그런 태도로는 반차 대신 야근이야.', '내가 대표야, 친구가 아니라.'],
      none:  ['무슨 말인지 모르겠군. 비서 불러야 하나?', '시간은 돈일세. 요점만.', '(대표님이 시계를 본다)'],
      rude:  ['말투가 거슬리는군.'],
      repeat:['같은 말 반복은 보고에서도 감점이야.'],
      win:   ['좋아, 반차 결재. 대신 월요일엔 날아다녀야 해.', '허허, 내가 졌네. 오후는 자네 것이야.'],
      lose:  ['반차는 다음 분기에 다시 얘기하지.', '오늘은 풀타임, 내일은 워크숍. 알겠지?'],
      roast: ['협상 실력이 그 정도면 연봉 협상도 걱정이군.', '자네 기획서에서도 이런 냄새가 나.', '명분 없는 반차는 결재 반려일세.'] },
  },
};

function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
const pickAny = pick;
function rnd(n) { return Math.floor(Math.random() * (n + 1)); }
function hits(msg, list) { return list.filter(w => msg.includes(w)).length; }

/* 로컬 시뮬레이션 엔진 */
function localReply(ctx) {
  const st = STAGES[ctx.stage];
  const msg = ctx.message.trim();
  const L = st.lines;
  const lastBoss = (ctx.history.filter(h => h.role === 'boss').pop() || {}).text;
  const pick = a => { const b = a.filter(t => t !== lastBoss); return pickAny(b.length ? b : a); };   // 같은 대사 연달아 금지
  const userPrev = ctx.history.filter(h => h.role === 'user').map(h => h.text.trim());
  if (userPrev.slice(0, -1).includes(msg)) return { text: pick(L.repeat), delta: -8 };

  const w = hits(msg, WEAK[ctx.weakness].words);
  const others = Object.keys(WEAK).filter(k => k !== ctx.weakness).reduce((s, k) => s + hits(msg, WEAK[k].words), 0);
  const neg = hits(msg, NEG);
  const polite = /(요|니다|세요|죠|까요)[\s.!?~♡ㅠㅜ^]*$/.test(msg) || /(요|니다)[.!?~]?\s/.test(msg);

  let delta, text;
  if (neg > 0) { delta = -8 - Math.min(neg, 2) * 4 - rnd(2); text = pick(L.neg); }
  else if (w > 0) { delta = 8 + Math.min(w - 1, 2) * 2 + rnd(3); text = pick(L.weak[ctx.weakness]); }
  else if (others > 0) { delta = 1 + Math.min(others, 2) + rnd(1); text = pick(L.other); }
  else { delta = -3 - rnd(3); text = pick(L.none); }

  if (msg.length < 4) { delta = Math.min(delta, -5); text = pick(L.none); }
  else if (!polite && neg === 0) { delta -= 3; if (Math.random() < 0.5) text = pick(L.rude) + ' ' + text; }
  else if (polite && delta > 0) delta += 1;
  if (w > 0 && msg.length >= 25) delta += 2;      // 구체적일수록 가산
  delta = Math.max(-20, Math.min(22, delta));
  return { text, delta };
}

async function requestReply(ctx) {
  if (ENGINE.mode === 'api' && ENGINE.apiUrl) {
    try {
      const r = await fetch(ENGINE.apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ctx) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      return { text: String(j.text), delta: Math.max(-20, Math.min(22, parseInt(j.delta, 10) || 0)), mood: j.mood };
    } catch (e) {
      console.warn('API 실패 — 로컬 엔진으로 응답', e);
    }
  }
  await new Promise(res => setTimeout(res, 600 + rnd(700)));   // 입력 중… 연출
  return localReply(ctx);
}

if (typeof module !== 'undefined') module.exports = { STAGES, WEAK, localReply, requestReply, ENGINE };
