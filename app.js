/* 🎒 학원 주간 숙제 알림표 — app.js
 * - 로컬(localStorage) 모드 / 구글 시트(Apps Script 웹앱) 동기화
 * - 💎 보석: 숙제 체크 +10💎, 그 날 모두 완료 +20💎 (체크 해제 시 차감)
 * - 🐰 미피 친구 도감 72종 (랭크 포인트로 해금·장착, assets/miffy 이미지) / 🎁 쿠폰 상점 / 🗓️ 52주 스탬프
 */
(() => {
  'use strict';

  /* ================================================================ */
  /* 상수                                                              */
  /* ================================================================ */

  const DAYS = ['월', '화', '수', '목', '금', '토', '일'];
  const JS_DAY_KR = ['일', '월', '화', '수', '목', '금', '토'];
  const KEYS = {
    data: 'aca-hw-v1',
    role: 'aca-hw-role',
    api: 'aca-hw-api',
    pending: 'aca-hw-pending-v1',
    images: 'aca-hw-images-v1',
    migrated: 'aca-hw-migrated-v1',
    density: 'aca-hw-density',
    seed20261219: 'aca-hw-seed-20261219',
    seed20261219v2: 'aca-hw-seed-20261219-v2',
    seedMsc20261219: 'aca-hw-seed-msc-20261219',
  };
  const PALETTE = ['#FFD66B', '#9ED7FF', '#9FE3B8', '#FFB3C7', '#C9BDFF', '#FFC59B'];
  const PT_PER_HOMEWORK = 10;
  const PT_DAY_BONUS = 20;
  const AUTO_SYNC_MS = 10000;

  // 기본 학원 목록(실제 학원). 구글 시트 '학원' 탭과 같은 내용이며, 설정에서 자유롭게 고칠 수 있어요.
  const DEFAULT_ACADEMIES = [
    { id: 'ah-1', name: '생각하는 황소', color: '#FFD66B', defaultDays: ['월', '수', '금'], icon: '🐂' },
    { id: 'ah-2', name: '이영신EST', color: '#9ED7FF', defaultDays: ['화', '목'], icon: '🗣️' },
    { id: 'ah-3', name: '수학·수물', color: '#9FE3B8', defaultDays: ['화', '목', '토'], icon: '🧮' },
    { id: 'ah-4', name: 'MSC 논술', color: '#FFB3C7', defaultDays: ['일'], icon: '✏️' },
    { id: 'ah-5', name: '기타', color: '#C9BDFF', defaultDays: [], icon: '📌' },
  ];

  const DEFAULT_COUPONS = [
    { id: 'cp-1', title: '원하는 간식', cost: 100, icon: '🍦', desc: '편의점·마트에서 원하는 간식 하나 고르기' },
    { id: 'cp-2', title: '자유시간 1시간', cost: 300, icon: '🎮', desc: '게임·영상·놀이 자유 시간 1시간' },
    { id: 'cp-3', title: '원하는 책/문구', cost: 500, icon: '📚', desc: '서점에서 원하는 책이나 문구 하나' },
    { id: 'cp-4', title: '외식 메뉴 선택', cost: 1000, icon: '🍽️', desc: '가족 외식 때 먹고 싶은 메뉴 내가 고르기' },
  ];

  // 🐰 미피 친구 도감 72종 — 0P부터 5,000P까지 72단계 고른 커브(1년 52주 장기 여정)
  //   사용자가 보낸 12장(miffy-01~12) + 핀터레스트 1차 30장(miffy-13~42) + 핀터레스트 관련 핀·추가 탐색 30장(miffy-43~72) · 이미지 assets/miffy/miffy-XX.jpg
  const CHARACTERS = [
    { id: 'miffy-01', name: '분홍 후드 미피', emoji: '🐰', need: 0, cat: '일상', desc: '기본 친구 · 분홍 후드를 입고 응원해요' },
    { id: 'miffy-02', name: '하늘 후드 미피', emoji: '💙', need: 70, cat: '일상', desc: '하늘색 후드를 나란히 입었어요' },
    { id: 'miffy-03', name: '푸딩 컵 미피', emoji: '🍮', need: 141, cat: '간식', desc: '푸딩 컵에서 얼굴을 내밀어요' },
    { id: 'miffy-04', name: '트리 목도리 미피', emoji: '🎄', need: 211, cat: '계절', desc: '크리스마스 트리 곁에서 빨간 목도리' },
    { id: 'miffy-05', name: '핑크 패딩 미피', emoji: '🧥', need: 282, cat: '계절', desc: '귀마개까지 챙긴 분홍 패딩 차림' },
    { id: 'miffy-06', name: '풍선 미피', emoji: '🎈', need: 352, cat: '일상', desc: '동그란 풍선을 손에 들고 있어요' },
    { id: 'miffy-07', name: '동그라미 액자 미피', emoji: '⭕', need: 423, cat: '일상', desc: '둥근 액자 안에서 인사해요' },
    { id: 'miffy-08', name: '헤드폰 미피', emoji: '🎧', need: 493, cat: '친구', desc: '커다란 헤드폰 쓰고 두 팔을 활짝' },
    { id: 'miffy-09', name: '말차 라떼 미피', emoji: '🍵', need: 563, cat: '간식', desc: '분홍 리본 달고 말차 라떼를 들었어요' },
    { id: 'miffy-10', name: '별과 브이 미피', emoji: '⭐', need: 634, cat: '친구', desc: '반짝 별과 함께 브이 포즈!' },
    { id: 'miffy-11', name: '영어책 미피', emoji: '📖', need: 704, cat: '일상', desc: '영어책을 펼쳐 들고 열심히 읽어요' },
    { id: 'miffy-12', name: '도트 목도리 미피', emoji: '🧣', need: 775, cat: '계절', desc: '분홍 도트 목도리에 작은 리본까지' },
    { id: 'miffy-13', name: '분홍 원피스 미피', emoji: '👗', need: 845, cat: '일상', desc: '분홍 원피스 차림으로 단정하게' },
    { id: 'miffy-14', name: '하늘 체크 미피', emoji: '🎀', need: 915, cat: '일상', desc: '하늘색 체크 멜빵에 큰 리본' },
    { id: 'miffy-15', name: '도넛 미피', emoji: '🍩', need: 986, cat: '간식', desc: '분홍 도넛을 두 손으로 들었어요' },
    { id: 'miffy-16', name: '하늘 티셔츠 미피', emoji: '👕', need: 1056, cat: '일상', desc: '하늘색 티셔츠 입고 팔 벌려 인사' },
    { id: 'miffy-17', name: '빨간 니트 미피', emoji: '🧶', need: 1127, cat: '계절', desc: '빨간 북유럽 니트와 귀마개' },
    { id: 'miffy-18', name: '하트 생각 미피', emoji: '💭', need: 1197, cat: '친구', desc: '하트가 그려진 생각 풍선이 떠올라요' },
    { id: 'miffy-19', name: '딸기 미피', emoji: '🍓', need: 1268, cat: '간식', desc: '빨간 딸기를 손에 쥐고 있어요' },
    { id: 'miffy-20', name: '별 머리핀 미피', emoji: '🌟', need: 1338, cat: '친구', desc: '별 머리핀을 두 개 꽂았어요' },
    { id: 'miffy-21', name: '반짝별 목도리 미피', emoji: '✨', need: 1408, cat: '계절', desc: '귀에 반짝 별, 초록 목도리에도 별' },
    { id: 'miffy-22', name: '킥보드 미피', emoji: '🛴', need: 1479, cat: '일상', desc: '노란 티셔츠 입고 킥보드를 타요' },
    { id: 'miffy-23', name: '꽃무늬 미피', emoji: '🌷', need: 1549, cat: '계절', desc: '꽃무늬 옷을 입고 귀마개를 했어요' },
    { id: 'miffy-24', name: '주황 풍선 미피', emoji: '🧡', need: 1620, cat: '친구', desc: '주황 풍선을 들고 남색 원피스' },
    { id: 'miffy-25', name: '베이글 미피', emoji: '🥯', need: 1690, cat: '간식', desc: '갓 구운 베이글을 냠냠' },
    { id: 'miffy-26', name: '선인장 미피', emoji: '🌵', need: 1761, cat: '계절', desc: '선인장 두 그루 사이에 서 있어요' },
    { id: 'miffy-27', name: '겨울 헤드폰 미피', emoji: '❄️', need: 1831, cat: '계절', desc: '목도리에 헤드폰까지 겨울 준비 완료' },
    { id: 'miffy-28', name: '꽃 든 미피', emoji: '🌼', need: 1901, cat: '계절', desc: '분홍 원피스 입고 꽃을 들었어요' },
    { id: 'miffy-29', name: '남청 원피스 미피', emoji: '🫐', need: 1972, cat: '일상', desc: '남청색 원피스 차림으로 나란히' },
    { id: 'miffy-30', name: '책상 독서 미피', emoji: '📚', need: 2042, cat: '명예', desc: '책상에 앉아 책을 폈어요' },
    { id: 'miffy-31', name: '책 읽는 미피', emoji: '📕', need: 2113, cat: '명예', desc: '동화책을 한가득 읽는 중' },
    { id: 'miffy-32', name: '사탕 미피', emoji: '🍬', need: 2183, cat: '간식', desc: '줄무늬 사탕을 통째로 안았어요' },
    { id: 'miffy-33', name: '화가 미피', emoji: '🎨', need: 2254, cat: '명예', desc: '붓을 들고 그림을 그려요' },
    { id: 'miffy-34', name: '피자 미피', emoji: '🍕', need: 2324, cat: '간식', desc: '오늘 간식은 피자 한 판!' },
    { id: 'miffy-35', name: '진저브레드 미피', emoji: '🍪', need: 2394, cat: '간식', desc: '진저브레드 쿠키를 꼭 안고 있어요' },
    { id: 'miffy-36', name: '별 든 미피', emoji: '🌠', need: 2465, cat: '명예', desc: '분홍 볼에 별 두 개를 들었어요' },
    { id: 'miffy-37', name: '꿀단지 미피', emoji: '🍯', need: 2535, cat: '간식', desc: '꿀단지에 퐁당, 벌이 따라와요' },
    { id: 'miffy-38', name: '오리 친구 미피', emoji: '🐣', need: 2606, cat: '친구', desc: '아기 오리들과 함께 산책해요' },
    { id: 'miffy-39', name: '텃밭 미피', emoji: '🥕', need: 2676, cat: '계절', desc: '무와 채소를 키우는 텃밭 친구' },
    { id: 'miffy-40', name: '겨울 목도리 미피', emoji: '🧤', need: 2746, cat: '계절', desc: '하늘색 귀마개와 목도리 차림' },
    { id: 'miffy-41', name: '연하늘 풍선 미피', emoji: '🩵', need: 2817, cat: '명예', desc: '연하늘 풍선을 들고 한 걸음' },
    { id: 'miffy-42', name: '빨간 도트 미피', emoji: '❤️', need: 2887, cat: '전설', desc: '빨간 도트 원피스, 도감의 든든한 중간 주자!' },
    { id: 'miffy-43', name: '산타 선물상자 미피', emoji: '🎁', need: 2958, cat: '계절', desc: '산타 모자 쓰고 선물상자를 꼭 안았어요' },
    { id: 'miffy-44', name: '노란 니트 미피', emoji: '💛', need: 3028, cat: '계절', desc: '노란 니트와 노란 귀마개, 나비 리본까지' },
    { id: 'miffy-45', name: '초록 목도리 미피', emoji: '🧣', need: 3099, cat: '계절', desc: '빨간 귀마개에 초록 목도리, 겨울 채비 완료' },
    { id: 'miffy-46', name: '크림 리본 미피', emoji: '🎀', need: 3169, cat: '계절', desc: '빨간 귀마개와 크림빛 리본 원피스' },
    { id: 'miffy-47', name: '노란 무늬 니트 미피', emoji: '🧶', need: 3239, cat: '계절', desc: '노란 무늬 니트 입고 한 손 번쩍!' },
    { id: 'miffy-48', name: '연보라 니트 미피', emoji: '💜', need: 3310, cat: '계절', desc: '연보라 니트에 하늘 목도리, 노란 귀마개' },
    { id: 'miffy-49', name: '트리 옷 미피', emoji: '🎄', need: 3380, cat: '계절', desc: '크리스마스 트리 옷을 입고 얼굴을 쏙' },
    { id: 'miffy-50', name: '초록 스카프 미피', emoji: '🍀', need: 3451, cat: '계절', desc: '연두 귀마개 두르고 초록 스카프를 활짝' },
    { id: 'miffy-51', name: '하늘 귀마개 미피', emoji: '☁️', need: 3521, cat: '계절', desc: '하늘 귀마개와 파스텔 줄무늬 니트' },
    { id: 'miffy-52', name: '하늘 원피스 미피', emoji: '👗', need: 3592, cat: '계절', desc: '하늘 체크 원피스 입고 손 흔들며 인사' },
    { id: 'miffy-53', name: '따뜻한 코코아 미피', emoji: '☕', need: 3662, cat: '간식', desc: '파란 옷 입고 따뜻한 한 잔을 두 손으로' },
    { id: 'miffy-54', name: '아가일 귀마개 미피', emoji: '🩷', need: 3732, cat: '계절', desc: '분홍 귀마개와 하늘 마름모 니트' },
    { id: 'miffy-55', name: '겨울 니트 모자 미피', emoji: '🧢', need: 3803, cat: '계절', desc: '울 니트 모자와 목도리, 방울 장식까지' },
    { id: 'miffy-56', name: '분홍 니트 미피', emoji: '🌸', need: 3873, cat: '계절', desc: '분홍 귀마개에 분홍 니트, 청록 스카프' },
    { id: 'miffy-57', name: '토끼 풍선 미피', emoji: '🎈', need: 3944, cat: '친구', desc: '알록달록 토끼 풍선을 바라보고 있어요' },
    { id: 'miffy-58', name: '연노랑 리본 미피', emoji: '🍋', need: 4014, cat: '일상', desc: '연노랑 원피스에 나비 리본을 달았어요' },
    { id: 'miffy-59', name: '노란 꽃 머리핀 미피', emoji: '🌼', need: 4085, cat: '일상', desc: '노란 원피스 입고 분홍 꽃머리핀' },
    { id: 'miffy-60', name: '웅크린 노랑 미피', emoji: '🐝', need: 4155, cat: '일상', desc: '노란 티셔츠 입고 무릎 껴안고 앉았어요' },
    { id: 'miffy-61', name: '주황 후드 미피', emoji: '🧡', need: 4225, cat: '계절', desc: '주황 후드 모자에 귀가 쏙 들어갔어요' },
    { id: 'miffy-62', name: '주황 패딩 미피', emoji: '🧥', need: 4296, cat: '계절', desc: '두툼한 주황 패딩 점퍼로 한겨울 준비' },
    { id: 'miffy-63', name: '눈 오는 날 미피', emoji: '☃️', need: 4366, cat: '계절', desc: '눈 맞으며 주황 장갑 꼭 쥐고 있어요' },
    { id: 'miffy-64', name: '파란 머리띠 미피', emoji: '💠', need: 4437, cat: '일상', desc: '파란 머리띠 하고 노란 코트를 입었어요' },
    { id: 'miffy-65', name: '감 미피', emoji: '🍊', need: 4507, cat: '간식', desc: '큼직한 감을 두 손으로 꼭 들었어요' },
    { id: 'miffy-66', name: '산타 모자 미피', emoji: '🎅', need: 4577, cat: '계절', desc: '빨간 산타 모자를 살짝 얹고 방긋' },
    { id: 'miffy-67', name: '파란 원피스 곰돌이 미피', emoji: '🧸', need: 4648, cat: '친구', desc: '남색 원피스 입고 노란 곰돌이와 함께' },
    { id: 'miffy-68', name: '빨간 니트 곰돌이 미피', emoji: '🐻', need: 4718, cat: '친구', desc: '빨간 니트 입고 곰돌이를 꼭 안았어요' },
    { id: 'miffy-69', name: '수박 미피', emoji: '🍉', need: 4789, cat: '간식', desc: '시원한 수박 한 조각을 냠냠' },
    { id: 'miffy-70', name: '하트 미피', emoji: '💗', need: 4859, cat: '친구', desc: '분홍 하트 안에 폴짝 들어갔어요' },
    { id: 'miffy-71', name: '초승달 미피', emoji: '🌙', need: 4930, cat: '명예', desc: '노란 초승달에 걸터앉아 한숨 돌려요' },
    { id: 'miffy-72', name: '생일 케이크 미피', emoji: '🎂', need: 5000, cat: '전설', desc: '촛불 켜진 케이크 앞에서 72종 완성을 축하해요!' },
  ];

  const CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 6.8" fill="none" stroke="#2F2A26" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ================================================================ */
  /* 기본 도우미                                                        */
  /* ================================================================ */

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const pad2 = (n) => (n < 10 ? '0' : '') + n;
  const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

  function parseYmd(s) {
    const m = String(s || '').slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return isNaN(d.getTime()) ? null : d;
  }
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const today0 = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const mondayOf = (d) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  };
  const dayKR = (d) => JS_DAY_KR[d.getDay()];
  const dayIndexMon = (d) => (d.getDay() + 6) % 7;
  const weekStartOf = (d) => ymd(mondayOf(d));
  const sameDay = (a, b) => !!a && !!b && ymd(a) === ymd(b);
  const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
  const fmtRange = (mon) => {
    const end = addDays(mon, 6);
    return `${mon.getMonth() + 1}월 ${mon.getDate()}일 ~ ${end.getMonth() + 1}월 ${end.getDate()}일`;
  };
  function fmtTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const t = today0();
    const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    if (sameDay(d, t)) return `오늘 ${hm}`;
    if (sameDay(d, addDays(t, -1))) return `어제 ${hm}`;
    return `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
  }
  function genId(prefix) { return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`; }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function safeColor(c) { return /^#[0-9a-fA-F]{3,8}$/.test(String(c || '')) ? c : '#C9BDFF'; }
  function parseBool(v) {
    if (v === true) return true;
    if (v === false || v == null || v === '') return false;
    if (typeof v === 'number') return v !== 0;
    const s = String(v).trim().toLowerCase();
    return ['true', '1', 'yes', 'y', 'o', '완료', 'done', '✓'].includes(s);
  }
  function parseDays(v) {
    const arr = Array.isArray(v) ? v : String(v == null ? '' : v).split(/[\s,，·\/|]+/);
    const out = [];
    arr.forEach((tok) => {
      const ch = String(tok || '').trim().replace(/요일$/, '').charAt(0);
      if (DAYS.includes(ch) && !out.includes(ch)) out.push(ch);
    });
    return out.sort((a, b) => DAYS.indexOf(a) - DAYS.indexOf(b));
  }
  function storeGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function storeSet(key, val) { try { localStorage.setItem(key, val); return true; } catch (e) { return false; } }
  function storeDel(key) { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } }
  function cssEscape(s) {
    if (window.CSS && CSS.escape) return CSS.escape(s);
    return String(s).replace(/["\\]/g, '\\$&');
  }

  let toastTimer = 0;
  function toast(msg, ms = 2600) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  /* ================================================================ */
  /* 상태                                                              */
  /* ================================================================ */

  const state = {
    academies: [],
    homework: [],
    coupons: [],
    requests: [],
    images: {},
    role: 'mom',
    view: 'this',
    apiUrl: '',
    pending: [],
    syncing: false,
    status: 'local',
    lastSync: 0,
    selectedCharacter: 'miffy-01',
    mood: null,
    moodUntil: 0,
    speechOverride: null,
    speechUntil: 0,
    focusDate: null,
    density: 'compact',
  };

  let editingId = null;
  let formState = { academyName: '', academyTouched: false, titleTouched: false, dateTouched: false, imageData: undefined };
  let parseCtx = null;
  let parseTimer = 0;
  let speechTimer = 0;
  let deleteArmed = false;
  let deleteArmTimer = 0;
  let celTimer = 0;

  /* ================================================================ */
  /* 저장(localStorage)                                                */
  /* ================================================================ */

  function normalizeHomework(rows) {
    return (rows || []).filter(Boolean).map((r) => {
      const date = String(r.date || '').slice(0, 10);
      const d = parseYmd(date);
      return {
        id: String(r.id || genId('hw')),
        weekStart: String(r.weekStart || (d ? weekStartOf(d) : '')),
        date,
        dayOfWeek: String(r.dayOfWeek || (d ? dayKR(d) : '')),
        academy: String(r.academy || '기타'),
        title: String(r.title || '').trim(),
        detail: String(r.detail || ''),
        done: parseBool(r.done),
        updatedAt: String(r.updatedAt || ''),
        updatedBy: String(r.updatedBy || ''),
      };
    }).filter((r) => r.title && parseYmd(r.date));
  }
  function normalizeAcademies(rows) {
    return (rows || []).filter(Boolean).map((a) => ({
      id: String(a.id || genId('ah')),
      name: String(a.name || '').trim(),
      color: safeColor(a.color),
      defaultDays: parseDays(a.defaultDays),
      icon: String(a.icon || '📚'),
    })).filter((a) => a.name);
  }
  function normalizeCoupons(rows) {
    return (rows || []).filter(Boolean).map((c) => ({
      id: String(c.id || genId('cp')),
      title: String(c.title || '').trim(),
      cost: Math.max(0, Number(c.cost) || 0),
      icon: String(c.icon || '🎁'),
      desc: String(c.desc || ''),
      updatedAt: String(c.updatedAt || ''),
      updatedBy: String(c.updatedBy || ''),
    })).filter((c) => c.title);
  }
  function normalizeRequests(rows) {
    return (rows || []).filter(Boolean).map((r) => ({
      id: String(r.id || genId('cr')),
      couponId: String(r.couponId || ''),
      title: String(r.title || '').trim(),
      cost: Math.max(0, Number(r.cost) || 0),
      status: ['requested', 'approved', 'used'].includes(r.status) ? r.status : 'requested',
      requestedBy: String(r.requestedBy || ''),
      requestedAt: String(r.requestedAt || ''),
      updatedAt: String(r.updatedAt || ''),
      updatedBy: String(r.updatedBy || ''),
    })).filter((r) => r.id && r.title);
  }
  const cloneDefaults = () => DEFAULT_ACADEMIES.map((a) => ({ ...a, defaultDays: a.defaultDays.slice() }));
  const cloneCoupons = () => DEFAULT_COUPONS.map((c) => ({ ...c }));

  function persistLocal() {
    storeSet(KEYS.data, JSON.stringify({
      version: 2,
      homework: state.homework,
      academies: state.academies,
      coupons: state.coupons,
      requests: state.requests,
      selectedCharacter: state.selectedCharacter,
      savedAt: new Date().toISOString(),
    }));
  }
  function persistPending() { storeSet(KEYS.pending, JSON.stringify(state.pending)); }
  function persistImages() { storeSet(KEYS.images, JSON.stringify(state.images)); }
  function setImage(id, dataUrl) {
    if (dataUrl) state.images[id] = dataUrl; else delete state.images[id];
    persistImages();
  }

  function loadLocal() {
    let saved = null;
    try { saved = JSON.parse(storeGet(KEYS.data) || 'null'); } catch (e) { saved = null; }
    if (saved && Array.isArray(saved.homework) && Array.isArray(saved.academies)) {
      state.homework = normalizeHomework(saved.homework);
      state.academies = normalizeAcademies(saved.academies);
      if (!state.academies.length) state.academies = cloneDefaults();
      state.coupons = Array.isArray(saved.coupons) ? normalizeCoupons(saved.coupons) : cloneCoupons();
      state.requests = Array.isArray(saved.requests) ? normalizeRequests(saved.requests) : [];
      state.selectedCharacter = charById(saved.selectedCharacter).id;
    } else {
      state.academies = cloneDefaults();
      state.homework = seedSample();
      state.coupons = cloneCoupons();
      state.requests = [];
      state.selectedCharacter = 'miffy-01';
      persistLocal();
    }
    try { state.pending = JSON.parse(storeGet(KEYS.pending) || '[]') || []; } catch (e) { state.pending = []; }
    try { state.images = JSON.parse(storeGet(KEYS.images) || '{}') || {}; } catch (e) { state.images = {}; }
    const r = storeGet(KEYS.role);
    if (r === 'child' || r === 'mom') state.role = r;
    const dn = storeGet(KEYS.density);
    if (dn === 'compact' || dn === 'roomy') state.density = dn;
    const api = storeGet(KEYS.api);
    if (api) state.apiUrl = api;
  }

  /* ================================================================ */
  /* 초기 샘플 (연결 전 미리보기용)                                     */
  /* ================================================================ */

  function sampleTitle(name, k) {
    if (/황소/.test(name)) return ['수학 워크북 p.32~35', '오답노트 3문제', '수학 단원평가 오답 정리'][k % 3];
    if (/이영신/.test(name)) return ['영어 워크북 p.24~26', '영어 단어 30개 암기', '영어 스피치 1분 녹음'][k % 3];
    if (/수물/.test(name)) return ['수학·수물 워크지 2장', '오답 다시 풀기', '개념 노트 정리'][k % 3];
    if (/MSC|논술/.test(name)) return ['독서 감상문 1장 쓰기', '신문 사설 요약', '토론 주제 메모'][k % 3];
    return '숙제 확인하기';
  }

  function seedSample() {
    const today = today0();
    const mon = mondayOf(today);
    const idx = dayIndexMon(today);
    const ac = cloneDefaults();
    const named = (n) => ac.find((a) => a.name === n) || ac[0];
    const todayAc = ac.find((a) => a.name !== '기타' && a.defaultDays.includes(DAYS[idx])) || named('생각하는 황소');
    const otherAc = ac.find((a) => a.name !== todayAc.name && a.name !== '기타') || todayAc;
    const hw = [];
    let n = 1;
    const add = (date, academy, title, detail, done, by) => {
      hw.push({
        id: 's-' + (n++), weekStart: weekStartOf(date), date: ymd(date), dayOfWeek: dayKR(date),
        academy, title, detail, done,
        updatedAt: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 8, 0).toISOString(), updatedBy: by,
      });
    };
    add(today, todayAc.name, sampleTitle(todayAc.name, 0), '틀린 문제는 오답노트에 다시 풀기', true, '아이');
    add(today, otherAc.name, sampleTitle(otherAc.name, 1), '소리 내어 3번 읽고 외우기', false, '엄마');
    if (idx >= 1) add(addDays(mon, 0), named('생각하는 황소').name, sampleTitle('생각하는 황소', 0), '', true, '아이');
    if (idx >= 3) add(addDays(mon, 2), named('수학·수물').name, sampleTitle('수학·수물', 1), '', true, '엄마');
    const nextMon = addDays(mon, 7);
    ac.filter((a) => a.name !== '기타' && a.defaultDays.length).forEach((a, i) => {
      const dIdx = DAYS.indexOf(a.defaultDays[0]);
      add(addDays(nextMon, dIdx), a.name, sampleTitle(a.name, 2 + i), i === 0 ? '틀린 문제 표시하기' : '', false, '엄마');
    });
    const hwangso = named('생각하는 황소');
    const extraIdx = DAYS.indexOf(hwangso.defaultDays[1] || hwangso.defaultDays[0]);
    add(addDays(nextMon, extraIdx), hwangso.name, sampleTitle('생각하는 황소', 1), '', false, '엄마');
    return hw;
  }

  /* ================================================================ */
  /* 이영신EST 실제 숙제 7건 (2026-12-19 · 1회 반영)                    */
  /*   숙제가 나온 날(이번 주 12/15 화 · 12/17 목)에 표시하고,          */
  /*   마감일(12/22 · 12/24)은 detail에 적어 둡니다.                      */
  /*   시트 연결 전(로컬 모드)에도 바로 보이도록, 아직 이 반영이         */
  /*   적용되지 않은 기기에는 샘플(s-*)을 걷어내고 사용자가 직접 넣은     */
  /*   숙제는 그대로 둔 채 이 7건을 ID 기준으로 중복 없이 넣어요.        */
  /* ================================================================ */

  const REAL_HOMEWORK_20261219 = [
    { id: 'hw-20261215-lc', weekStart: '2026-12-14', date: '2026-12-15', dayOfWeek: '화', academy: '이영신EST', title: '[LC] Unit 1 Short Ex 1,2 · p.18~19 Full Dictation', detail: '12/22(화)까지 · 음원 파일 번호: 1-9, 1-10', done: false, updatedAt: '2026-12-19T01:40:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20261215-rc1', weekStart: '2026-12-14', date: '2026-12-15', dayOfWeek: '화', academy: '이영신EST', title: '[RC] Unit 1 Mid-Length Ex 1,2 · p.22~23 해석', detail: '12/22(화)까지', done: false, updatedAt: '2026-12-19T01:40:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20261215-rc2', weekStart: '2026-12-14', date: '2026-12-15', dayOfWeek: '화', academy: '이영신EST', title: '[RC] p.24~25 모르는 단어 찾기 / 구조화 및 문제풀이', detail: '12/22(화)까지', done: false, updatedAt: '2026-12-19T01:40:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20261217-wt1', weekStart: '2026-12-14', date: '2026-12-17', dayOfWeek: '목', academy: '이영신EST', title: '[WT] Ch 1. be동사 (Unit 1~3) 본 교재 p.8~18 문제풀이', detail: '12/24(목)까지 · 수업 시간에 풀지 않고 남은 부분 과제', done: false, updatedAt: '2026-12-19T01:40:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20261217-wt2', weekStart: '2026-12-14', date: '2026-12-17', dayOfWeek: '목', academy: '이영신EST', title: '[WT] 추가프린트 p.3~10 풀어오기', detail: '12/24(목)까지', done: false, updatedAt: '2026-12-19T01:40:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20261217-gr1', weekStart: '2026-12-14', date: '2026-12-17', dayOfWeek: '목', academy: '이영신EST', title: '[GR] Ch 1. Unit 01~03 명사와 관사 1 본 교재 p.14~19', detail: '12/24(목)까지 · 수업 시간에 풀지 않고 남은 부분 문제풀이', done: false, updatedAt: '2026-12-19T01:40:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20261217-gr2', weekStart: '2026-12-14', date: '2026-12-17', dayOfWeek: '목', academy: '이영신EST', title: '[GR] Workbook p.4~9 문제풀이', detail: '12/24(목)까지', done: false, updatedAt: '2026-12-19T01:40:00.000Z', updatedBy: '엄마' },
  ];

  // v2: 직전 버전이 폰에 넣어 둔 마감일 기준 항목(12/22·12/24) → 숙제 나온 날(12/15·12/17) ID
  const OLD_SEED_ID_MAP = {
    'hw-20261222-lc': 'hw-20261215-lc',
    'hw-20261222-rc1': 'hw-20261215-rc1',
    'hw-20261222-rc2': 'hw-20261215-rc2',
    'hw-20261224-wt1': 'hw-20261217-wt1',
    'hw-20261224-wt2': 'hw-20261217-wt2',
    'hw-20261224-gr1': 'hw-20261217-gr1',
    'hw-20261224-gr2': 'hw-20261217-gr2',
  };

  function applyRealHomeworkSeed() {
    if (storeGet(KEYS.seed20261219)) return 0;
    if (state.apiUrl) return 0; // 구글 시트에 연결된 기기는 시트가 기준이에요.
    const userItems = state.homework.filter((h) => !String(h.id).startsWith('s-'));
    const have = new Set(userItems.map((h) => h.id));
    const missing = REAL_HOMEWORK_20261219.filter((h) => !have.has(h.id)).map((h) => ({ ...h }));
    state.homework = userItems.concat(missing);
    storeSet(KEYS.seed20261219, '1');
    persistLocal();
    return missing.length;
  }

  // v2 마이그레이션: 직전 버전(v1)이 폰에 넣은 hw-20261222-* / hw-20261224-* 항목을
  //   hw-20261215-* / hw-20261217-* 로 바꾸면서 done·updatedAt·updatedBy 상태를 승계하고,
  //   사용자가 직접 넣은 다른 숙제는 그대로 둔 채 중복 없이 정리합니다.
  function applyRealHomeworkSeedV2() {
    if (storeGet(KEYS.seed20261219v2)) return 0;
    if (state.apiUrl) return 0; // 구글 시트에 연결된 기기는 시트가 기준이에요.
    const oldById = {};
    const rest = [];
    state.homework.forEach((h) => {
      if (OLD_SEED_ID_MAP[h.id]) oldById[h.id] = h;
      else rest.push(h);
    });
    const oldIds = Object.keys(oldById);
    let changed = 0;
    if (oldIds.length) {
      const byId = new Map(rest.map((h) => [h.id, h]));
      oldIds.forEach((oldId) => {
        const newId = OLD_SEED_ID_MAP[oldId];
        const seed = REAL_HOMEWORK_20261219.find((h) => h.id === newId);
        if (!seed) return;
        const old = oldById[oldId];
        const existing = byId.get(newId);
        if (existing) {
          // 새 ID 항목이 이미 있으면 중복으로 만들지 않고, 기존 체크 상태만 승계해요.
          if (old.done && !existing.done) existing.done = true;
          if (old.updatedAt && old.updatedAt >= String(existing.updatedAt || '')) {
            existing.updatedAt = old.updatedAt;
            if (old.updatedBy) existing.updatedBy = old.updatedBy;
          }
        } else {
          const migrated = {
            ...seed,
            done: !!old.done,
            updatedAt: old.updatedAt || seed.updatedAt,
            updatedBy: old.updatedBy || seed.updatedBy,
          };
          rest.push(migrated);
          byId.set(newId, migrated);
        }
        changed++;
      });
      state.homework = rest;
      persistLocal();
    }
    storeSet(KEYS.seed20261219v2, '1');
    return changed;
  }

  /* ================================================================ */
  /* MSC 논술 실제 수업 도서 15권 (2026-12-19 · 1회 반영)                */
  /*   12/20·12/27 + 2027년 1/3(1주차) ~ 3/28(13주차) 일요일 수업.       */
  /*   시트 연결 전(로컬 모드)에도 바로 보이도록, 아직 이 반영이         */
  /*   적용되지 않은 기기에는 샘플(s-*)을 걷어내고 사용자가 직접 넣은     */
  /*   숙제·기존 이영신EST 7건은 그대로 둔 채 이 15건을 ID 기준으로        */
  /*   중복 없이 넣어요.                                                  */
  /* ================================================================ */

  const MSC_BOOKS_20261219 = [
    { id: 'hw-20261220-msc', weekStart: '2026-12-14', date: '2026-12-20', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 한쪽 눈의 괴짜 화가 최북', detail: '정창권/사계절 · 12/20 수업 도서', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20261227-msc', weekStart: '2026-12-21', date: '2026-12-27', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 갈매기의 꿈 - 완결판', detail: '리처드 바크/나무옆의자 · 12/27 수업 도서', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20270103-msc', weekStart: '2026-12-28', date: '2027-01-03', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 톰 소여의 모험', detail: '마크 트웨인/시공주니어 · RNA R 5 1주차', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20270110-msc', weekStart: '2027-01-04', date: '2027-01-10', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 생각학교 초등 경제 교과서 1: 시장 경제', detail: '김상규/사람in · RNA R 5 2주차', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20270117-msc', weekStart: '2027-01-11', date: '2027-01-17', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 빈센트 반 고흐, 세상을 노랗게 물들이다', detail: '문희영/사계절 · RNA R 5 3주차', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20270124-msc', weekStart: '2027-01-18', date: '2027-01-24', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 세상에 대하여 우리가 더 잘 알아야 할 교양 4: 이주 왜 고국을 떠날까', detail: '루스 윌슨/내인생의책 · RNA R 5 4주차', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20270131-msc', weekStart: '2027-01-25', date: '2027-01-31', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 핵폭발 뒤 최후의 아이들', detail: '구드룬 파우제방/보물창고 · RNA R 5 5주차', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20270207-msc', weekStart: '2027-02-01', date: '2027-02-07', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 재미있는 법 이야기', detail: '한국법교육센터/가나출판사 · RNA R 5 6주차', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20270214-msc', weekStart: '2027-02-08', date: '2027-02-14', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 세계 역사 이야기 2: 중세편(교양있는 우리 아이를 위한)', detail: '수잔 와이즈 바우어/꼬마이실 · 7주차 · 3회 중 1회차(pp.1~207)', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20270221-msc', weekStart: '2027-02-15', date: '2027-02-21', dayOfWeek: '일', academy: 'MSC 논술', title: '📝 MSC 정기 테스트', detail: 'RNA R 5 8주차', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20270228-msc', weekStart: '2027-02-22', date: '2027-02-28', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 사기열전', detail: '김흥식/파란자전거 · RNA R 5 9주차', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20270307-msc', weekStart: '2027-03-01', date: '2027-03-07', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 한국사 편지 1', detail: '박은봉/책과함께어린이 · 10주차 · 2회 중 1회차(pp.1~101)', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20270314-msc', weekStart: '2027-03-08', date: '2027-03-14', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 생각이 크는 인문학 10: 생명', detail: '장성익/을파소 · 11주차 · 2회 중 1회차(전체 172쪽)', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20270321-msc', weekStart: '2027-03-15', date: '2027-03-21', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 생각이 크는 인문학 10: 생명', detail: '장성익/을파소 · 12주차 · 2회 중 2회차(전체 172쪽)', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
    { id: 'hw-20270328-msc', weekStart: '2027-03-22', date: '2027-03-28', dayOfWeek: '일', academy: 'MSC 논술', title: '📖 궁금했어, 에너지', detail: '정창훈/나무생각 · RNA R 5 13주차', done: false, updatedAt: '2026-12-19T02:30:00.000Z', updatedBy: '엄마' },
  ];

  // MSC 논술 책 리스트 15권 1회 반영 — 샘플(s-*)만 걷어내고, 이미 있는 ID는 건너뛰어 중복 없이 추가.
  function applyMscBookSeed() {
    if (storeGet(KEYS.seedMsc20261219)) return 0;
    if (state.apiUrl) return 0; // 구글 시트에 연결된 기기는 시트가 기준이에요.
    const userItems = state.homework.filter((h) => !String(h.id).startsWith('s-'));
    const have = new Set(userItems.map((h) => h.id));
    const missing = MSC_BOOKS_20261219.filter((h) => !have.has(h.id)).map((h) => ({ ...h }));
    state.homework = userItems.concat(missing);
    storeSet(KEYS.seedMsc20261219, '1');
    persistLocal();
    return missing.length;
  }

  /* ================================================================ */
  /* 공지 스마트 파싱                                                   */
  /* ================================================================ */

  function safeDate(y, m, d) {
    if (!(y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return dt;
  }
  function resolveMonthDay(month, day, today) {
    let dt = safeDate(today.getFullYear(), month, day);
    if (!dt) return null;
    const diffDays = (today - dt) / 86400000;
    if (diffDays > 180) dt = safeDate(today.getFullYear() + 1, month, day);
    return dt;
  }

  const WD_SRC = '(월|화|수|목|금|토|일)(?:요일)?(?=까지|안|전|후|에|부터|,|\\s|$|[^가-힣])';

  function suggestTitle(text) {
    const lines = String(text || '').split(/\n+/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return '';
    const cleaned = [];
    lines.forEach((l) => {
      const s = l.replace(/^\[[^\]]{1,24}\]\s*/, '').replace(/^[-•*·●○▶✔✅📌📢🔥⭐!\s]+/u, '').trim();
      if (!s) return;
      if (/^(안녕하세요|안녕|학부모님|어머니|아버지|반갑|오늘도)/.test(s) && !/(숙제|과제|풀어|외워|올려|제출)/.test(s)) return;
      cleaned.push(s);
    });
    let pick = cleaned.find((s) => /(숙제|과제|풀어|풀기|외워|외우기|암기|올려|제출|준비물|읽기|읽어|쓰기|써오|만들어|정리|워크북|워크지|단어|p\.|쪽|문제집|오답)/i.test(s)) || cleaned[0] || lines[0];
    pick = pick.replace(/^["'“”]+|["'“”]+$/g, '').trim();
    if (pick.length > 60) pick = pick.slice(0, 60).trim() + '…';
    return pick;
  }

  function matchAcademy(text, academies) {
    const norm = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();
    const nText = norm(text);
    let best = null;
    let bestIdx = Infinity;
    let bestLen = 0;
    (academies || []).forEach((a) => {
      if (!a || !a.name || a.name === '기타') return;
      const names = [a.name];
      const stripped = a.name.replace(/(학원|교습소)$/, '');
      if (stripped && stripped !== a.name && stripped.length >= 2) names.push(stripped);
      const parts = a.name.split(/\s+/);
      if (parts.length > 1 && parts[parts.length - 1].length >= 2) names.push(parts[parts.length - 1]);
      names.forEach((n) => {
        const nn = norm(n);
        if (nn.length < 2) return;
        const pos = nText.indexOf(nn);
        if (pos < 0) return;
        // 공지에 학원이 여러 개 나오면 제일 먼저 나온 학원을 고르고, 같은 자리면 더 긴 이름을 고릅니다.
        if (pos < bestIdx || (pos === bestIdx && nn.length > bestLen)) { best = a; bestIdx = pos; bestLen = nn.length; }
      });
    });
    return best;
  }

  function parseAnnouncement(rawText, today, academies) {
    const text = String(rawText || '');
    const map = new Map();
    const addDate = (dt, source, tier) => {
      if (!dt) return;
      const s = ymd(dt);
      const cur = map.get(s);
      if (!cur) map.set(s, { date: s, dayOfWeek: dayKR(dt), source: source || '', tier });
      else if (tier < cur.tier) { cur.tier = tier; cur.source = source || cur.source; }
    };
    const thisMonday = mondayOf(today);
    const todayIdx = dayIndexMon(today);
    const upcoming = (idx) => addDays(today, (idx - todayIdx + 7) % 7);

    let m;
    const reFull = /(20\d{2})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})/g;
    while ((m = reFull.exec(text))) {
      const dt = safeDate(+m[1], +m[2], +m[3]);
      if (dt) addDate(dt, `${+m[2]}/${+m[3]}`, 1);
    }
    const reKorMD = /(?:^|[^\d])(\d{1,2})\s*월\s*(\d{1,2})\s*(?:일|일까지)/g;
    while ((m = reKorMD.exec(text))) {
      const dt = resolveMonthDay(+m[1], +m[2], today);
      if (dt) addDate(dt, `${+m[1]}월 ${+m[2]}일`, 1);
    }
    const reSlash = /(?:^|[^\d./])(\d{1,2})\s*\/\s*(\d{1,2})(?![\d/])/g;
    while ((m = reSlash.exec(text))) {
      const mo = +m[1], da = +m[2];
      if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
        const dt = resolveMonthDay(mo, da, today);
        if (dt) addDate(dt, `${mo}/${da}`, 1);
      }
    }
    const reDot = /(?:^|[^\d.])(\d{1,2})\.(\d{1,2})\.?\s*[(\[]?\s*(월|화|수|목|금|토|일)\s*요?일?\s*[)\]]?/g;
    while ((m = reDot.exec(text))) {
      const dt = resolveMonthDay(+m[1], +m[2], today);
      if (dt) addDate(dt, `${+m[1]}.${+m[2]}`, 1);
    }

    const reNext = new RegExp(`(다음\\s*주|담주|차주)\\s*(?:${WD_SRC})`, 'g');
    while ((m = reNext.exec(text))) {
      const idx = DAYS.indexOf(m[2]);
      if (idx >= 0) addDate(addDays(thisMonday, 7 + idx), `다음 주 ${m[2]}요일`, 2);
    }
    const reThis = new RegExp(`(이번\\s*주|금주)\\s*(?:${WD_SRC})`, 'g');
    while ((m = reThis.exec(text))) {
      const idx = DAYS.indexOf(m[2]);
      if (idx >= 0) addDate(addDays(thisMonday, idx), `이번 주 ${m[2]}요일`, 2);
    }

    const reUntil = new RegExp(`(${WD_SRC})\\s*까지`, 'g');
    while ((m = reUntil.exec(text))) {
      const idx = DAYS.indexOf(m[1]);
      if (idx >= 0) addDate(upcoming(idx), `${m[1]}요일까지`, 3);
    }
    const reList = /(월|화|수|목|금|토|일)(?:\s*[·,、/&]\s*(월|화|수|목|금|토|일))+/g;
    while ((m = reList.exec(text))) {
      const chars = (m[0].match(/[월화수목금토일]/g) || []);
      const uniq = Array.from(new Set(chars));
      uniq.forEach((ch) => {
        const idx = DAYS.indexOf(ch);
        if (idx >= 0) addDate(upcoming(idx), `${uniq.join('·')}`, 3);
      });
    }
    const reCompact = /(?:^|[^가-힣])([월화수목금토일]{2,})(?![가-힣])/g;
    while ((m = reCompact.exec(text))) {
      const chars = Array.from(new Set(m[1].split('')));
      const idxs = chars.map((c) => DAYS.indexOf(c));
      if (idxs.some((v) => v < 0)) continue;
      const sorted = idxs.slice().sort((a, b) => a - b);
      if (idxs.join(',') !== sorted.join(',')) continue;
      chars.forEach((ch) => addDate(upcoming(DAYS.indexOf(ch)), chars.join('·'), 3));
    }
    const reYoil = /(월|화|수|목|금|토|일)요일/g;
    while ((m = reYoil.exec(text))) {
      const idx = DAYS.indexOf(m[1]);
      if (idx >= 0) addDate(upcoming(idx), `${m[1]}요일`, 3);
    }

    if (/모레|모래/.test(text)) addDate(addDays(today, 2), '모레', 4);
    if (/내일/.test(text)) addDate(addDays(today, 1), '내일', 4);
    if (/오늘/.test(text)) addDate(today, '오늘', 4);

    const dates = Array.from(map.values()).sort((a, b) => (a.tier - b.tier) || a.date.localeCompare(b.date));
    return { dates, academy: matchAcademy(text, academies), title: suggestTitle(text) };
  }

  /* ================================================================ */
  /* 💎 보석 포인트 · 도감                                              */
  /* ================================================================ */

  // 도감에 없는 id(예전 비글 id 'pencil' · 'cool' 등)는 기본 미피(miffy-01)로 안전하게 폴백
  function charById(id) { return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0]; }

  // 랭크 포인트 = 완료 숙제 10P + 그 날짜 숙제를 모두 끝낸 날 20P
  function computeRankPoints(homework = state.homework) {
    let pts = 0;
    const byDate = {};
    (homework || []).forEach((h) => {
      if (h.done) pts += PT_PER_HOMEWORK;
      if (!byDate[h.date]) byDate[h.date] = [];
      byDate[h.date].push(h);
    });
    Object.keys(byDate).forEach((d) => {
      const arr = byDate[d];
      if (arr.length && arr.every((h) => h.done)) pts += PT_DAY_BONUS;
    });
    return pts;
  }

  function pointsSummary() {
    const rank = computeRankPoints();
    const spent = state.requests
      .filter((r) => r.status === 'approved' || r.status === 'used')
      .reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const reserved = state.requests
      .filter((r) => r.status === 'requested')
      .reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const available = Math.max(0, rank - spent);
    const free = Math.max(0, available - reserved);
    return { rank, spent, reserved, available, free };
  }

  const unlockedCharacters = (rank) => CHARACTERS.filter((c) => rank >= c.need);
  const nextCharacter = (rank) => CHARACTERS.find((c) => c.need > rank) || null;
  function prevThreshold(need) {
    const lower = CHARACTERS.filter((c) => c.need < need);
    return lower.length ? lower[lower.length - 1].need : 0;
  }
  function equippedCharacter() {
    const s = charById(state.selectedCharacter);
    return computeRankPoints() >= s.need ? s : CHARACTERS[0];
  }

  /* ================================================================ */
  /* 앱 API (Apps Script)                                              */
  /* ================================================================ */

  class ApiError extends Error {}

  function jsonp(url, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const cbName = '__acaHwCb_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      const sep = url.includes('?') ? '&' : '?';
      const script = document.createElement('script');
      let done = false;
      const cleanup = () => {
        try { delete window[cbName]; } catch (e) { window[cbName] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
      };
      const timer = setTimeout(() => { if (!done) { done = true; cleanup(); reject(new Error('timeout')); } }, timeoutMs);
      window[cbName] = (data) => { if (done) return; done = true; clearTimeout(timer); cleanup(); resolve(data); };
      script.onerror = () => { if (done) return; done = true; clearTimeout(timer); cleanup(); reject(new Error('jsonp_error')); };
      script.src = url + sep + 'callback=' + cbName + '&_t=' + Date.now();
      document.head.appendChild(script);
    });
  }

  async function fetchJson(url, opts = {}, timeoutMs = 15000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...opts, signal: ctrl.signal, redirect: 'follow', cache: 'no-store' });
      const text = await res.text();
      if (!res.ok) throw new Error('http_' + res.status);
      try { return JSON.parse(text); } catch (e) { throw new Error('bad_json'); }
    } finally {
      clearTimeout(timer);
    }
  }

  async function apiGetList(url = state.apiUrl) {
    const u = String(url || '').trim();
    if (!u) throw new Error('no_api');
    try {
      const data = await fetchJson(u + '?action=list&_t=' + Date.now(), { method: 'GET' });
      if (data && typeof data === 'object') return data;
    } catch (e) { /* CORS 또는 네트워크 → JSONP로 다시 */ }
    return await jsonp(u + '?action=list');
  }

  async function apiPost(action, data, url = state.apiUrl) {
    const u = String(url || '').trim();
    if (!u) throw new Error('no_api');
    const body = JSON.stringify({ action, data: data || {} });
    try {
      const res = await fetchJson(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body });
      if (res && typeof res === 'object') {
        if (res.ok === false) throw new ApiError(res.error || 'server_error');
        return res;
      }
    } catch (e) {
      if (e instanceof ApiError) throw e;
    }
    const q = '?action=' + encodeURIComponent(action) + '&data=' + encodeURIComponent(JSON.stringify(data || {}));
    const res = await jsonp(u + q);
    if (res && res.ok === false) throw new ApiError(res.error || 'server_error');
    return res;
  }

  function applyPending(hw, ac, coupons, requests, selectedCharacter, pending) {
    let H = hw.map((h) => ({ ...h }));
    let A = ac.map((a) => ({ ...a }));
    let C = coupons.map((c) => ({ ...c }));
    let R = requests.map((r) => ({ ...r }));
    let sel = selectedCharacter;
    (pending || []).forEach((op) => {
      const d = op.data || {};
      if (op.action === 'addHomework') {
        if (d.id && !H.some((h) => h.id === d.id)) H.push({ ...d });
      } else if (op.action === 'updateHomework') {
        let found = false;
        H = H.map((h) => { if (h.id === d.id) { found = true; return { ...h, ...d }; } return h; });
        if (!found && d.id) H.push({ ...d });
      } else if (op.action === 'toggleDone') {
        H = H.map((h) => (h.id === d.id ? { ...h, done: !!d.done, updatedAt: d.updatedAt || new Date().toISOString(), updatedBy: d.updatedBy || h.updatedBy } : h));
      } else if (op.action === 'deleteHomework') {
        H = H.filter((h) => h.id !== d.id);
      } else if (op.action === 'saveAcademies') {
        A = normalizeAcademies(d.academies || []);
      } else if (op.action === 'saveCoupons') {
        C = normalizeCoupons(d.coupons || []);
      } else if (op.action === 'addCouponRequest') {
        if (d.id && !R.some((r) => r.id === d.id)) R.push({ ...normalizeRequests([d])[0] });
      } else if (op.action === 'updateCouponRequest') {
        R = R.map((r) => (r.id === d.id ? { ...r, status: ['requested', 'approved', 'used'].includes(d.status) ? d.status : r.status, updatedAt: d.updatedAt || new Date().toISOString(), updatedBy: d.updatedBy || r.updatedBy } : r));
      } else if (op.action === 'deleteCouponRequest') {
        R = R.filter((r) => r.id !== d.id);
      } else if (op.action === 'saveSetting') {
        if (d.key === 'selectedCharacter') sel = charById(d.value).id;
      }
    });
    return { hw: H, ac: A, coupons: C, requests: R, selectedCharacter: sel };
  }

  async function flushPending() {
    while (state.pending.length) {
      const op = state.pending[0];
      try {
        await apiPost(op.action, op.data);
      } catch (e) {
        if (e instanceof ApiError && ['unknown_action', 'title_required', 'date_required', 'not_found', 'bad_status'].includes(e.message)) {
          state.pending.shift(); persistPending(); continue;
        }
        throw e;
      }
      state.pending.shift(); persistPending();
    }
  }

  async function pushOp(action, data) {
    if (!state.apiUrl) return;
    state.pending.push({ action, data, at: Date.now() });
    persistPending();
    if (state.syncing) return;
    state.syncing = true;
    setStatus('syncing');
    try {
      await flushPending();
      state.lastSync = Date.now();
      setStatus('synced');
    } catch (e) {
      setStatus('error');
      toast('시트에 아직 못 보냈어요. 기기에는 저장했고 다음 동기화 때 다시 보낼게요.');
    } finally {
      state.syncing = false;
      renderStatus();
    }
  }

  async function syncNow(opts = {}) {
    const { manual = false, silent = false } = opts;
    if (!state.apiUrl) {
      if (manual) toast('아직 구글 시트가 연결되지 않았어요. ⚙️ 설정에서 연결해 주세요.');
      return;
    }
    if (state.syncing) { if (manual) toast('지금 동기화 중이에요… 잠깐만요!'); return; }
    state.syncing = true;
    setStatus('syncing');
    try {
      await flushPending();
      const data = await apiGetList();
      if (!data || data.ok === false) throw new ApiError((data && data.error) || 'bad_response');
      let hw = normalizeHomework(data.homework || []);
      let ac = normalizeAcademies(data.academies || []);
      let coupons = normalizeCoupons(data.coupons || []);
      let requests = normalizeRequests(data.couponRequests || []);
      const settings = data.settings || {};
      let sel = state.selectedCharacter;

      // 첫 연결: 시트가 비어 있으면 이 기기에 있던(샘플이 아닌) 자료를 시트로 옮겨요.
      if (!storeGet(KEYS.migrated)) {
        if (!hw.length) {
          const locals = state.homework.filter((h) => !String(h.id).startsWith('s-'));
          if (locals.length) {
            for (const it of locals) { try { await apiPost('addHomework', it); } catch (e) { /* 다음 기회에 */ } }
            hw = locals.map((h) => ({ ...h }));
            if (!silent) toast(`이 기기에 있던 숙제 ${locals.length}개를 시트로 옮겼어요!`);
          }
        }
        if (!ac.length && state.academies.length) {
          try { await apiPost('saveAcademies', { academies: state.academies }); ac = state.academies.map((a) => ({ ...a })); } catch (e) { /* ignore */ }
        }
        if (!coupons.length && state.coupons.length) {
          try { await apiPost('saveCoupons', { coupons: state.coupons, updatedBy: '엄마' }); coupons = state.coupons.map((c) => ({ ...c })); } catch (e) { /* ignore */ }
        }
        if (!requests.length && state.requests.length) {
          for (const r of state.requests) { try { await apiPost('addCouponRequest', r); } catch (e) { /* ignore */ } }
          requests = state.requests.map((r) => ({ ...r }));
        }
        if (!settings.selectedCharacter && state.selectedCharacter) {
          try { await apiPost('saveSetting', { key: 'selectedCharacter', value: state.selectedCharacter, updatedBy: '엄마' }); } catch (e) { /* ignore */ }
        } else if (settings.selectedCharacter && charById(settings.selectedCharacter).id === settings.selectedCharacter) {
          sel = settings.selectedCharacter;
        }
        storeSet(KEYS.migrated, '1');
      } else if (settings.selectedCharacter && charById(settings.selectedCharacter).id === settings.selectedCharacter) {
        sel = settings.selectedCharacter;
      }

      if (state.pending.length) {
        const applied = applyPending(hw, ac.length ? ac : state.academies, coupons.length ? coupons : state.coupons, requests, sel, state.pending);
        hw = applied.hw; ac = applied.ac; coupons = applied.coupons; requests = applied.requests; sel = applied.selectedCharacter;
      }
      state.homework = hw;
      state.academies = ac.length ? ac : cloneDefaults();
      state.coupons = coupons.length ? coupons : cloneCoupons();
      state.requests = requests;
      state.selectedCharacter = charById(sel).id;
      state.lastSync = Date.now();
      persistLocal();
      setStatus('synced');
      renderAll();
      if (manual) toast('🔄 동기화 완료! 시트와 같아요.');
    } catch (e) {
      setStatus('error');
      if (manual) toast('동기화에 실패했어요. 잠시 후 다시 눌러 주세요.');
    } finally {
      state.syncing = false;
      renderStatus();
    }
  }

  /* ================================================================ */
  /* 🐰 미피 일러스트 (assets/miffy/miffy-01 ~ miffy-72.jpg)              */
  /*   - 순백 배경 · 굵은 검은 윤곽선 · 파스텔 포인트 미피 72종            */
  /* ================================================================ */

  const miffyImg = (id) => `assets/miffy/${charById(id).id}.jpg`;

  // 히어로 마스코트 — 미피 이미지 1장 (data-char / data-role / data-mood)
  function mascotImg(charId, role, mood, cls = '') {
    const c = charById(charId);
    const isParty = mood === 'party';
    const label = isParty
      ? `${c.name}, 팡파르를 울리며 기뻐해요`
      : (role === 'mom' ? `${c.name}, 엄마를 도와 숙제를 응원해요` : `${c.name}, 아이와 함께 신나게 응원해요`);
    return `<img class="mascot miffy-img ${cls}" src="${miffyImg(c.id)}" alt="${esc(label)}" data-char="${esc(c.id)}" data-role="${esc(role)}" data-mood="${esc(mood)}" draggable="false">`;
  }

  // 도감 카드 · 해금 축하용 미피 이미지
  function charImg(charId, cls = '') {
    const c = charById(charId);
    return `<img class="mascot miffy-img ${cls}" src="${miffyImg(c.id)}" alt="${esc(c.name)}" data-char="${esc(c.id)}" loading="lazy" draggable="false">`;
  }

  // 이전 SVG 호출부 호환용 — 이제 미피 이미지 <img> 마크업을 돌려줘요.
  function sceneSvg(charId, role, mood) { return mascotImg(charId, role, mood); }
  function sceneArt(charId, role, mood) { return mascotImg(charId, role, mood); }

  /* ================================================================ */
  /* 계산 도우미                                                       */
  /* ================================================================ */

  function getAcademy(name) {
    return state.academies.find((a) => a.name === name)
      || { id: '', name: name || '기타', color: '#E4DAD2', defaultDays: [], icon: '📚' };
  }
  const whoLabel = (by) => (by === '엄마' ? '👩‍👧 엄마' : by === '아이' ? '🎒 아이' : esc(by || ''));
  const isDayAllDone = (dateS) => {
    const items = state.homework.filter((h) => h.date === dateS);
    return items.length > 0 && items.every((h) => h.done);
  };

  function viewInfo() {
    const today = today0();
    const thisMon = mondayOf(today);
    const nextMon = addDays(thisMon, 7);
    if (state.view === 'next') return { label: '다음 주', start: nextMon, end: addDays(nextMon, 6), mon: nextMon };
    if (state.view === 'both') return { label: '2주', start: thisMon, end: addDays(nextMon, 6), mon: thisMon };
    return { label: '이번 주', start: thisMon, end: addDays(thisMon, 6), mon: thisMon };
  }
  function viewStats() {
    const info = viewInfo();
    const s = ymd(info.start), e = ymd(info.end);
    const items = state.homework.filter((h) => h.date >= s && h.date <= e);
    return { label: info.label, total: items.length, done: items.filter((h) => h.done).length };
  }
  function currentMood() {
    const now = Date.now();
    if (state.mood && now < state.moodUntil) return state.mood;
    if (isDayAllDone(ymd(today0()))) return 'party';
    const st = viewStats();
    if (st.total > 0 && st.done === st.total) return 'party';
    return 'normal';
  }

  /* ================================================================ */
  /* 렌더 — 상단 · 포인트 · 히어로                                     */
  /* ================================================================ */

  function renderRole() {
    $$('.role-btn').forEach((b) => {
      const on = b.dataset.role === state.role;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.body.dataset.role = state.role;
  }

  function renderStatus() {
    const pill = $('#syncStatus');
    const txt = $('#syncStatusText');
    const last = $('#lastSync');
    const syncBtn = $('#syncBtn');
    if (!pill) return;
    let status = state.status;
    if (!state.apiUrl) status = 'local';
    pill.dataset.status = status;
    if (!state.apiUrl) {
      txt.textContent = '기기에 저장';
      last.textContent = '구글 시트 연결 전 · ⚙️ 설정에서 연결';
    } else if (status === 'syncing' || state.syncing) {
      pill.dataset.status = 'syncing';
      txt.textContent = '동기화 중…';
      last.textContent = state.lastSync ? `마지막 동기화 ${fmtTime(new Date(state.lastSync).toISOString())}` : '구글 시트와 연결하는 중';
    } else if (status === 'error') {
      txt.textContent = '동기화 실패 · 다시 시도해 주세요';
      last.textContent = state.lastSync ? `마지막 성공 ${fmtTime(new Date(state.lastSync).toISOString())}` : '';
    } else if (status === 'synced') {
      txt.textContent = '구글 시트와 동기화됨';
      last.textContent = state.lastSync ? `마지막 동기화 ${fmtTime(new Date(state.lastSync).toISOString())}` : '';
    } else {
      txt.textContent = '연결됨 · 동기화 대기';
      last.textContent = '';
    }
    if (syncBtn) syncBtn.classList.toggle('syncing', !!state.syncing);
  }
  function setStatus(s) { state.status = s; renderStatus(); }

  function renderPointsBar() {
    const ps = pointsSummary();
    const eq = equippedCharacter();
    if ($('#pointsVal')) {
      $('#pointsVal').textContent = ps.available;
      $('#rankVal').textContent = ps.rank;
      $('#colCount').textContent = `${unlockedCharacters(ps.rank).length}/${CHARACTERS.length}`;
      $('#equippedLine').textContent = `지금 응원: ${eq.name} ${eq.emoji}`;
      const next = nextCharacter(ps.rank);
      if (next) {
        const prev = prevThreshold(next.need);
        const pct = Math.max(0, Math.min(100, Math.round(((ps.rank - prev) / (next.need - prev)) * 100)));
        $('#nextCharText').textContent = `다음 친구 ${next.emoji} ${next.name}까지 ${next.need - ps.rank}P`;
        $('#nextCharPct').textContent = `${pct}%`;
        $('#gaugeFill').style.width = pct + '%';
        $('#nextGauge').setAttribute('aria-valuenow', String(pct));
      } else {
        $('#nextCharText').textContent = `🏆 미피 ${CHARACTERS.length}종 모두 해금! 1년 마스터 달성!`;
        $('#nextCharPct').textContent = '100%';
        $('#gaugeFill').style.width = '100%';
        $('#nextGauge').setAttribute('aria-valuenow', '100');
      }
      const pending = state.requests.filter((r) => r.status === 'requested').length;
      const badge = $('#shopBadge');
      badge.hidden = pending === 0;
      badge.textContent = String(pending);
    }
  }

  function renderHero() {
    const todayS = ymd(today0());
    const todays = state.homework.filter((h) => h.date === todayS);
    const td = todays.filter((h) => h.done).length;
    const st = viewStats();
    const pct = st.total ? Math.round((st.done / st.total) * 100) : 0;
    const eq = equippedCharacter();

    $('#mascotWrap').innerHTML = sceneSvg(eq.id, state.role, currentMood());

    let speech;
    if (state.speechOverride && Date.now() < state.speechUntil) speech = state.speechOverride;
    else if (todays.length) {
      if (td === todays.length) speech = state.role === 'mom' ? `오늘 숙제 ${todays.length}개 모두 끝! 미션 컴플리트 🎉` : `오늘 숙제 ${todays.length}개 완벽 완료! 이제 마음껏 놀자! 🎉`;
      else if (td > 0) speech = `오늘 숙제 ${todays.length}개 중 ${td}개 완료! 조금만 더!`;
      else speech = state.role === 'mom' ? `오늘 숙제 ${todays.length}개가 기다리고 있어요. 같이 하나씩 해 볼까요?` : `오늘 숙제 ${todays.length}개! 하나씩 차근차근 해 보자!`;
    } else if (st.total) {
      speech = `오늘은 숙제가 없어요. ${st.label} ${st.total}개 중 ${st.done}개 완료!`;
    } else {
      speech = state.role === 'mom' ? `아직 ${st.label} 숙제가 없어요. ＋ 숙제 올리기로 첫 숙제를 적어 보세요!` : `아직 ${st.label} 숙제가 없어요. 엄마가 올려 주면 같이 체크하자!`;
    }
    $('#speechBubble').textContent = speech;
    $('#progressLabel').textContent = `${st.label} 완료율`;
    $('#progressPct').textContent = pct + '%';
    $('#progressFill').style.width = pct + '%';
    const bar = $('#progressBar');
    bar.setAttribute('aria-valuenow', String(pct));
    bar.classList.toggle('full', st.total > 0 && st.done === st.total);
    $('#progressSub').textContent = st.total
      ? (st.done === st.total ? `${st.total}개 모두 완료! 최고예요 🌟` : `${st.total}개 중 ${st.done}개 완료 · 남은 숙제 ${st.total - st.done}개`)
      : '아직 숙제가 없어요';

    const badges = [];
    const todayAllDone = todays.length > 0 && td === todays.length;
    if (todayAllDone) badges.push('<span class="party-badge">🏅 오늘 숙제 모두 완료! <b>+20💎</b></span>');
    if (st.total > 0 && st.done === st.total) badges.push(`<span class="party-badge week">🎉 ${st.label} 숙제 팡파르!</span>`);
    $('#badgeRow').innerHTML = badges.join('');
  }

  function renderTabs() {
    $$('.tab').forEach((t) => {
      const on = t.dataset.view === state.view;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  // 📱 모바일 보기 크기: 'compact'(한눈에 · 기본) / 'roomy'(크게)
  function renderDensity() {
    const app = $('#app');
    if (app) app.dataset.density = state.density;
    $$('.density-btn').forEach((b) => {
      const on = b.dataset.density === state.density;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /* ================================================================ */
  /* 렌더 — 주간 보드                                                   */
  /* ================================================================ */

  function renderAcChip(a) {
    return `<span class="ac-chip" style="--ac:${safeColor(a.color)}"><span class="ac-ico" aria-hidden="true">${esc(a.icon || '📚')}</span>${esc(a.name)}</span>`;
  }

  function renderHwItem(h) {
    const ac = getAcademy(h.academy);
    const img = state.images[h.id];
    const time = fmtTime(h.updatedAt);
    return `<article class="hw ${h.done ? 'done' : ''}" data-id="${esc(h.id)}" style="--ac:${safeColor(ac.color)}">
      <button type="button" class="check" data-action="toggle" data-id="${esc(h.id)}" aria-pressed="${h.done ? 'true' : 'false'}" aria-label="${esc(h.title)} 완료 체크">${CHECK_SVG}</button>
      <div class="hw-body">
        <p class="hw-title">${esc(h.title)}</p>
        ${h.detail ? `<p class="hw-detail">${esc(h.detail)}</p>` : ''}
        ${img ? `<img class="hw-thumb" src="${img}" alt="첨부한 캡처 사진">` : ''}
        <p class="hw-meta"><span class="hw-ac-dot" aria-hidden="true"></span><span>${esc(h.academy)}</span><span class="who">· ${whoLabel(h.updatedBy)}${time ? ' ' + time : ''}</span><button type="button" class="hw-edit" data-action="edit" data-id="${esc(h.id)}" aria-label="${esc(h.title)} 수정">✎ 수정</button></p>
      </div>
    </article>`;
  }

  function renderDayCard(date, dayIdx) {
    const ds = ymd(date);
    const isToday = sameDay(date, today0());
    const dayName = DAYS[dayIdx];
    const items = state.homework.filter((h) => h.date === ds);
    const acMap = new Map();
    state.academies.forEach((a) => { if (a.defaultDays.includes(dayName)) acMap.set(a.name, a); });
    items.forEach((h) => { if (!acMap.has(h.academy)) acMap.set(h.academy, getAcademy(h.academy)); });
    const acChips = Array.from(acMap.values()).map(renderAcChip).join('');
    const hwHtml = items.length
      ? items.map(renderHwItem).join('')
      : `<p class="day-empty"><span class="de-short">${acMap.size ? '숙제 없음' : '여유'}</span><span class="de-long">${acMap.size ? '숙제는 없어요 · 학원만 가는 날 🎒' : '여유로운 날 🌿'}</span></p>`;
    return `<section class="day-card ${items.length ? '' : 'is-empty '}${isToday ? 'today' : ''} ${dayIdx >= 5 ? 'is-weekend' : ''}" data-date="${ds}" aria-label="${date.getMonth() + 1}월 ${date.getDate()}일 ${dayName}요일">
      <header class="day-head">
        <span class="day-name">${dayName}</span>
        <span class="day-date">${date.getMonth() + 1}/${date.getDate()}</span>
        ${isToday ? '<span class="today-pill">오늘</span>' : ''}
        ${items.length ? `<span class="day-count">${items.filter((h) => h.done).length}/${items.length}</span>` : ''}
      </header>
      ${acChips ? `<div class="day-acs">${acChips}</div>` : ''}
      <div class="hw-list">${hwHtml}</div>
    </section>`;
  }

  function renderOvWeek(mon, title, weekKey) {
    const cells = DAYS.map((d, i) => {
      const date = addDays(mon, i);
      const ds = ymd(date);
      const isToday = sameDay(date, today0());
      const items = state.homework.filter((h) => h.date === ds);
      const done = items.filter((h) => h.done).length;
      const acMap = new Map();
      state.academies.forEach((a) => { if (a.defaultDays.includes(d)) acMap.set(a.name, a); });
      items.forEach((h) => { if (!acMap.has(h.academy)) acMap.set(h.academy, getAcademy(h.academy)); });
      const dots = Array.from(acMap.values()).slice(0, 4).map((a) => `<span class="ov-dot" style="--ac:${safeColor(a.color)}"></span>`).join('');
      const countCls = items.length && done === items.length ? 'done' : '';
      return `<button type="button" class="ov-cell ${isToday ? 'today' : ''}" data-ov-week="${weekKey}" data-date="${ds}" aria-label="${date.getMonth() + 1}월 ${date.getDate()}일 ${d}요일, 숙제 ${items.length}개 중 ${done}개 완료">
        <span class="dow">${d}</span><span class="dnum">${date.getDate()}</span>
        <span class="ov-dots">${dots}</span>
        <span class="ov-count ${countCls} ${items.length ? '' : 'zero'}">${items.length ? `${done}/${items.length}` : '0'}</span>
      </button>`;
    }).join('');
    const s = ymd(mon), e = ymd(addDays(mon, 6));
    const weekItems = state.homework.filter((h) => h.date >= s && h.date <= e);
    const wd = weekItems.filter((h) => h.done).length;
    return `<section class="ov-week">
      <div class="ov-head"><h3 class="ov-title">${title} <small>${fmtRange(mon)}</small></h3><span class="ov-stat">${wd}/${weekItems.length} 완료</span></div>
      <div class="ov-grid">${cells}</div>
    </section>`;
  }

  function renderBoard() {
    const board = $('#board');
    const cap = $('#weekCaption');
    const today = today0();
    const thisMon = mondayOf(today);
    const nextMon = addDays(thisMon, 7);
    if (state.view === 'both') {
      cap.textContent = '2주 한눈에 · 이번 주 + 다음 주';
      const s = ymd(thisMon), e = ymd(addDays(nextMon, 6));
      const remaining = state.homework
        .filter((h) => !h.done && h.date >= s && h.date <= e)
        .sort((a, b) => a.date.localeCompare(b.date));
      const restHtml = remaining.length
        ? remaining.map((h) => `<div class="todo-row"><span class="todo-date">${md(parseYmd(h.date))} (${h.dayOfWeek || dayKR(parseYmd(h.date))})</span>${renderHwItem(h)}</div>`).join('')
        : '<p class="day-empty">2주 동안 남은 숙제가 없어요! 🌟</p>';
      board.innerHTML = `<div class="overview">
        ${renderOvWeek(thisMon, '이번 주', 'this')}
        ${renderOvWeek(nextMon, '다음 주', 'next')}
        <section class="overview-todo"><h3>📌 2주 동안 남은 숙제 ${remaining.length}개</h3><div class="todo-list">${restHtml}</div></section>
      </div>`;
    } else {
      const mon = state.view === 'next' ? nextMon : thisMon;
      cap.textContent = `${state.view === 'next' ? '다음 주' : '이번 주'} · ${fmtRange(mon)}`;
      board.innerHTML = `<div class="week-grid seven">${DAYS.map((d, i) => renderDayCard(addDays(mon, i), i)).join('')}</div>`;
    }
  }

  /* ================================================================ */
  /* 🗓️ 52주 완주 스탬프                                               */
  /* ================================================================ */

  function yearWeeks(year) {
    const start = mondayOf(new Date(year, 0, 1));
    const out = [];
    for (let i = 0; i < 52; i++) {
      const mon = addDays(start, i * 7);
      out.push({ n: i + 1, mon, sun: addDays(mon, 6), s: ymd(mon), e: ymd(addDays(mon, 6)) });
    }
    return out;
  }
  function weekComplete(w) {
    const items = state.homework.filter((h) => h.date >= w.s && h.date <= w.e);
    return items.length > 0 && items.every((h) => h.done);
  }
  const STAR_SMALL = '<svg class="st-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.3L12 17l-5.7 3 1.2-6.3L2.8 9.3l6.4-.8z" fill="#FFD35C" stroke="#2F2A26" stroke-width="1.6" stroke-linejoin="round"/></svg>';

  function renderStampCard() {
    const el = $('#stampCard');
    if (!el) return;
    const today = today0();
    const year = today.getFullYear();
    const todayS = ymd(today);
    const weeks = yearWeeks(year);
    const doneCount = weeks.filter(weekComplete).length;
    const cells = weeks.map((w) => {
      const done = weekComplete(w);
      const isNow = todayS >= w.s && todayS <= w.e;
      const isFuture = w.s > todayS;
      const cls = done ? 'done' : isNow ? 'now' : isFuture ? 'future' : 'missed';
      const label = `${w.n}주차 (${w.mon.getMonth() + 1}/${w.mon.getDate()}~${w.sun.getMonth() + 1}/${w.sun.getDate()}) ${done ? '완주 도장!' : isFuture ? '아직 오지 않은 주' : isNow ? '이번 주 · 숙제를 모두 끝내면 도장!' : '숙제를 모두 끝내면 도장'}`;
      return `<div class="stamp ${cls}" title="${label}" aria-label="${label}" role="img">
        <span class="st-top">${w.n}</span>
        ${done ? STAR_SMALL : `<span class="st-d">${w.mon.getMonth() + 1}/${w.mon.getDate()}</span>`}
      </div>`;
    }).join('');
    el.innerHTML = `<div class="stamp-head">
        <div>
          <h2 class="stamp-title">🗓️ ${year}년 52주 완주 스탬프</h2>
          <p class="stamp-sub">그 주 숙제를 하나 이상 올리고 모두 끝내면 도장이 찍혀요 · <b>${doneCount} / 52주</b></p>
        </div>
        <span class="stamp-count">★ ${doneCount}</span>
      </div>
      <div class="stamp-grid" aria-label="52주 스탬프 보드">${cells}</div>
      <div class="stamp-legend"><span><i class="lg-dot done"></i>완주</span><span><i class="lg-dot now"></i>이번 주</span><span><i class="lg-dot missed"></i>지난 주</span><span><i class="lg-dot future"></i>다음 주</span></div>`;
  }

  /* ================================================================ */
  /* 렌더 — 전체                                                       */
  /* ================================================================ */

  function renderAll(opts = {}) {
    renderRole();
    renderPointsBar();
    renderHero();
    renderTabs();
    renderDensity();
    renderBoard();
    renderStampCard();
    renderStatus();
    if (opts.justCheckedId) {
      const el = $(`.hw[data-id="${cssEscape(opts.justCheckedId)}"]`);
      if (el) {
        el.classList.add('just-checked');
        if (opts.floatDelta) {
          const tag = document.createElement('span');
          tag.className = `float-pt ${opts.floatDelta > 0 ? 'plus' : 'minus'}`;
          tag.textContent = `${opts.floatDelta > 0 ? '+' : ''}${opts.floatDelta}💎`;
          el.appendChild(tag);
        }
        setTimeout(() => { const e2 = $(`.hw[data-id="${cssEscape(opts.justCheckedId)}"]`); if (e2) e2.classList.remove('just-checked'); }, 950);
      }
    }
    if (state.focusDate) {
      const ds = state.focusDate;
      state.focusDate = null;
      requestAnimationFrame(() => {
        const el = $(`.day-card[data-date="${ds}"]`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('flash');
          setTimeout(() => el.classList.remove('flash'), 1600);
        }
      });
    }
  }

  /* ================================================================ */
  /* 체크 · 축하                                                        */
  /* ================================================================ */

  function fireConfetti() {
    const layer = $('#confetti');
    if (!layer) return;
    const colors = ['#FF9A7A', '#FFE08A', '#9FE3C4', '#A9D8F8', '#FFC0D0', '#CDBEFA'];
    for (let i = 0; i < 28; i++) {
      const p = document.createElement('span');
      p.className = 'confetti-piece';
      p.style.left = (4 + Math.random() * 92) + '%';
      p.style.background = colors[i % colors.length];
      p.style.setProperty('--dx', (Math.random() * 140 - 70).toFixed(0) + 'px');
      p.style.setProperty('--rot', (Math.random() * 900 - 450).toFixed(0) + 'deg');
      p.style.setProperty('--delay', (Math.random() * 0.18).toFixed(2) + 's');
      p.style.setProperty('--dur', (1.15 + Math.random() * 0.55).toFixed(2) + 's');
      layer.appendChild(p);
      setTimeout(() => p.remove(), 2000);
    }
  }

  function showCelebration({ emoji, charId, title, body, unlocked }) {
    const el = $('#celebrate');
    if (!el) return;
    const pic = $('#celEmoji');
    if (pic) {
      // 해금된 미피(없으면 지금 응원 중인 미피) 이미지를 보여 줘요.
      if (charId) pic.innerHTML = `<img class="cel-miffy" src="${miffyImg(charId)}" alt="">`;
      else pic.textContent = emoji || '🎉';
    }
    $('#celTitle').textContent = title || '';
    $('#celBody').textContent = body || '';
    const un = $('#celUnlock');
    if (unlocked && unlocked.length) {
      un.hidden = false;
      un.textContent = unlocked.map((c) => `🔓 ${c.emoji} ${c.name} 해금!`).join('   ');
    } else {
      un.hidden = true;
      un.textContent = '';
    }
    el.hidden = false;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop', 'show');
    clearTimeout(celTimer);
    celTimer = setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => { el.hidden = true; }, 280);
    }, 2700);
  }

  function onToggle(id) {
    const item = state.homework.find((h) => h.id === id);
    if (!item) return;
    const todayS = ymd(today0());
    const itemDate = item.date;
    const before = pointsSummary();
    const wasAllBefore = new Set(unlockedCharacters(before.rank).map((c) => c.id));
    const wasDayAll = isDayAllDone(itemDate);

    item.done = !item.done;
    item.updatedAt = new Date().toISOString();
    item.updatedBy = state.role === 'mom' ? '엄마' : '아이';
    persistLocal();

    const after = pointsSummary();
    const delta = after.rank - before.rank;
    const nowDayAll = isDayAllDone(itemDate);
    const unlockedNow = unlockedCharacters(after.rank).filter((c) => !wasAllBefore.has(c.id));
    const isToday = itemDate === todayS;
    const dateLabel = isToday ? '오늘' : `${md(parseYmd(itemDate))}(${dayKR(parseYmd(itemDate))})`;

    if (item.done) {
      if (!wasDayAll && nowDayAll && state.homework.some((h) => h.date === itemDate)) {
        state.mood = 'party';
        state.speechOverride = isToday ? '오늘 숙제 모두 완료! 미션 컴플리트 🎉 +20💎' : `${dateLabel} 숙제 모두 완료! 미션 컴플리트 🎉`;
        fireConfetti();
        showCelebration({
          emoji: '🎉',
          charId: (unlockedNow[0] || equippedCharacter()).id,
          title: '미션 컴플리트!',
          body: `${dateLabel} 숙제를 모두 끝냈어요! 체크 +10💎 · 일일 보너스 +20💎 = ${delta >= 0 ? '+' : ''}${delta}💎`,
          unlocked: unlockedNow,
        });
      } else {
        state.mood = 'happy';
        state.speechOverride = state.role === 'mom' ? '우와, 하나 해냈어! +10💎 보석 적립! 👏' : '따단! 하나 끝! +10💎 보석 획득 ✨';
        if (unlockedNow.length) {
          fireConfetti();
          showCelebration({ emoji: unlockedNow[0].emoji, charId: unlockedNow[0].id, title: '새 친구 해금!', body: `${unlockedNow[0].name}이(가) 도감에 들어왔어요! 🐾`, unlocked: unlockedNow });
        }
      }
    } else {
      state.mood = null;
      state.speechOverride = delta < 0 ? `체크를 풀어서 ${delta}💎 보석이 돌아갔어요. 다시 멋지게 해 볼까?` : '체크를 풀었어요.';
    }
    state.moodUntil = Date.now() + 2400;
    state.speechUntil = Date.now() + 2400;
    clearTimeout(speechTimer);
    speechTimer = setTimeout(() => {
      state.speechOverride = null;
      state.mood = null;
      renderHero();
    }, 2450);

    renderAll({ justCheckedId: id, floatDelta: delta });
    pushOp('toggleDone', { id: item.id, done: item.done, updatedBy: item.updatedBy });
  }

  function gotoDate(dateStr, weekKey) {
    state.view = weekKey === 'next' ? 'next' : 'this';
    state.focusDate = dateStr;
    renderTabs();
    renderBoard();
    renderHero();
    const el = $(`.day-card[data-date="${dateStr}"]`);
    if (el) {
      setTimeout(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('flash');
        setTimeout(() => el.classList.remove('flash'), 1600);
      }, 30);
    }
  }

  function ensureDateVisible(dateStr) {
    const d = parseYmd(dateStr);
    if (!d) return;
    const thisMon = mondayOf(today0());
    const nextMon = addDays(thisMon, 7);
    const ws = mondayOf(d);
    if (state.view === 'this' && sameDay(ws, nextMon)) state.view = 'next';
    else if (state.view === 'next' && sameDay(ws, thisMon)) state.view = 'this';
  }

  /* ================================================================ */
  /* 모달 공통                                                         */
  /* ================================================================ */

  function openModal(sel) {
    const m = $(sel);
    m.hidden = false;
    document.body.classList.add('no-scroll');
    const closeBtn = m.querySelector('[data-close]');
    if (closeBtn && !window.matchMedia('(pointer: coarse)').matches) closeBtn.focus();
  }
  function closeModalEl(m) {
    m.hidden = true;
    if (!document.querySelector('.modal-backdrop:not([hidden])')) document.body.classList.remove('no-scroll');
  }

  /* ================================================================ */
  /* 숙제 모달                                                         */
  /* ================================================================ */

  function renderAcPick() {
    const wrap = $('#acPick');
    const list = state.academies.slice();
    if (formState.academyName && !list.some((a) => a.name === formState.academyName)) list.push(getAcademy(formState.academyName));
    wrap.innerHTML = list.map((a) => {
      const on = a.name === formState.academyName;
      return `<button type="button" class="ac-pick ${on ? 'on' : ''}" data-ac-name="${esc(a.name)}" style="--ac:${safeColor(a.color)}" aria-pressed="${on ? 'true' : 'false'}"><span aria-hidden="true">${esc(a.icon || '📚')}</span>${esc(a.name)}</button>`;
    }).join('');
  }
  function selectAcademy(name) { formState.academyName = name; renderAcPick(); }

  function renderDateStrip() {
    const today = today0();
    const thisMon = mondayOf(today);
    const nextMon = addDays(thisMon, 7);
    const cur = $('#dateInput').value;
    const group = (mon, label) => {
      const btns = DAYS.map((d, i) => {
        const date = addDays(mon, i);
        const ds = ymd(date);
        const on = ds === cur;
        const isT = sameDay(date, today);
        return `<button type="button" class="dbtn ${on ? 'on' : ''} ${isT ? 'today' : ''}" data-date="${ds}" aria-pressed="${on ? 'true' : 'false'}" aria-label="${date.getMonth() + 1}월 ${date.getDate()}일 ${d}요일">${d}<b>${date.getDate()}</b></button>`;
      }).join('');
      return `<div class="date-week"><span class="dw-label">${label}</span><div class="dw-grid">${btns}</div></div>`;
    };
    $('#dateStrip').innerHTML = group(thisMon, '이번 주') + group(nextMon, '다음 주');
  }

  function updateDayEcho() {
    const d = parseYmd($('#dateInput').value);
    const echo = $('#dayEcho');
    if (!d) { echo.textContent = '날짜를 골라 주세요'; return; }
    const today = today0();
    const thisMon = mondayOf(today);
    const diff = Math.round((mondayOf(d) - thisMon) / 86400000 / 7);
    const rel = diff === 0 ? '이번 주' : diff === 1 ? '다음 주' : diff === -1 ? '지난주' : diff > 1 ? `${diff}주 뒤` : `${-diff}주 전`;
    echo.textContent = `${d.getMonth() + 1}월 ${d.getDate()}일 (${dayKR(d)}) · ${rel}`;
  }

  function setDateField(ds, opts = {}) {
    if (!parseYmd(ds)) return;
    $('#dateInput').value = ds;
    renderDateStrip();
    updateDayEcho();
    if (opts.manual) formState.dateTouched = true;
    if (parseCtx && !opts.silentChips) {
      $$('.pr-chip', $('#parseResult')).forEach((c) => {
        const on = c.dataset.date === ds;
        c.classList.toggle('on', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
  }

  function renderParseResult(parsed) {
    const box = $('#parseResult');
    if (!parsed || (!parsed.dates.length && !parsed.academy)) {
      box.hidden = false;
      box.innerHTML = '<div class="pr-title">🔎 공지에서 찾은 내용</div><p class="pr-none">날짜나 학원 이름을 찾지 못했어요. 아래에서 직접 골라 주세요.</p>';
      return;
    }
    const parts = ['<div class="pr-title">🔎 공지에서 찾은 내용</div>'];
    if (parsed.dates.length) {
      parts.push('<div class="chip-row">' + parsed.dates.map((c) => {
        const d = parseYmd(c.date);
        const src = c.source && c.source !== `${d.getMonth() + 1}/${d.getDate()}` ? ` <small>${esc(c.source)}</small>` : '';
        return `<button type="button" class="pr-chip" data-date="${c.date}" aria-pressed="false">📅 ${d.getMonth() + 1}/${d.getDate()} (${c.dayOfWeek})${src}</button>`;
      }).join('') + '</div>');
      if (parsed.dates.length > 1) parts.push('<p class="pr-none">날짜가 여러 개 보이면 하나를 눌러 고르세요.</p>');
    } else {
      parts.push('<p class="pr-none">날짜를 못 찾았어요. 아래에서 직접 골라 주세요.</p>');
    }
    if (parsed.academy) parts.push(`<p class="pr-ac">🏫 학원: <b>${esc(parsed.academy.name)}</b> 자동 선택</p>`);
    box.innerHTML = parts.join('');
    box.hidden = false;
  }

  function runParse(opts = {}) {
    const text = $('#pasteBox').value;
    const box = $('#parseResult');
    if (!text.trim()) { box.hidden = true; parseCtx = null; return; }
    const parsed = parseAnnouncement(text, today0(), state.academies);
    parseCtx = parsed;
    if (!formState.academyTouched && parsed.academy) selectAcademy(parsed.academy.name);
    if (!formState.titleTouched && parsed.title) $('#titleInput').value = parsed.title;
    if (parsed.dates.length && (!formState.dateTouched || opts.forceDate)) setDateField(parsed.dates[0].date, { silentChips: true });
    renderParseResult(parsed);
    const cur = $('#dateInput').value;
    $$('.pr-chip', box).forEach((c) => {
      const on = c.dataset.date === cur;
      c.classList.toggle('on', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function resetImagePreview() {
    $('#imgPreview').hidden = true;
    $('#imgPreviewEl').removeAttribute('src');
    $('#imgInput').value = '';
  }

  function openAddModal(prefill) {
    editingId = prefill && prefill.id ? prefill.id : null;
    const editing = editingId ? state.homework.find((h) => h.id === editingId) : null;
    formState = {
      academyName: editing ? editing.academy : (state.academies[0] ? state.academies[0].name : '기타'),
      academyTouched: !!editing,
      titleTouched: !!editing,
      dateTouched: !!editing,
      imageData: editing ? (state.images[editing.id] || null) : undefined,
    };
    parseCtx = null;
    $('#addTitle').textContent = editing ? '숙제 수정' : '숙제 올리기';
    $('#saveBtn').textContent = editing ? '수정 저장' : '저장';
    $('#deleteBtn').hidden = !editing;
    deleteArmed = false;
    $('#deleteBtn').textContent = '삭제하기';
    $('#pasteBox').value = '';
    $('#parseResult').hidden = true;
    $('#newAcInput').value = '';
    $('#titleInput').value = editing ? editing.title : '';
    $('#detailInput').value = editing ? editing.detail : '';
    const initDate = editing ? editing.date : ymd(today0());
    $('#dateInput').value = initDate;
    renderAcPick();
    renderDateStrip();
    updateDayEcho();
    if (editing && state.images[editing.id]) {
      $('#imgPreviewEl').src = state.images[editing.id];
      $('#imgPreview').hidden = false;
    } else {
      resetImagePreview();
    }
    openModal('#addModal');
    const modal = $('#addModal .modal');
    if (modal) modal.scrollTop = 0;
  }
  function openEditModal(id) {
    const item = state.homework.find((h) => h.id === id);
    if (item) openAddModal(item);
  }

  function deleteEditing() {
    if (!editingId) return;
    const id = editingId;
    state.homework = state.homework.filter((h) => h.id !== id);
    delete state.images[id];
    persistImages();
    persistLocal();
    closeModalEl($('#addModal'));
    renderAll();
    pushOp('deleteHomework', { id, updatedBy: state.role === 'mom' ? '엄마' : '아이' });
    toast('숙제를 지웠어요 🗑️');
  }

  function saveHomeworkForm(e) {
    if (e) e.preventDefault();
    const date = $('#dateInput').value;
    const d = parseYmd(date);
    if (!d) { toast('날짜를 먼저 골라 주세요'); return; }
    const title = $('#titleInput').value.trim();
    if (!title) { toast('숙제 제목을 적어 주세요'); $('#titleInput').focus(); return; }
    const academy = formState.academyName || '기타';
    const detail = $('#detailInput').value.trim();
    const who = state.role === 'mom' ? '엄마' : '아이';
    const now = new Date().toISOString();
    let item;
    if (editingId) {
      const old = state.homework.find((h) => h.id === editingId);
      if (!old) { toast('이 숙제는 이미 지워졌어요'); closeModalEl($('#addModal')); return; }
      item = { ...old, academy, date, weekStart: weekStartOf(d), dayOfWeek: dayKR(d), title, detail, updatedAt: now, updatedBy: who };
      state.homework = state.homework.map((h) => (h.id === editingId ? item : h));
      if (formState.imageData !== undefined) setImage(editingId, formState.imageData);
      closeModalEl($('#addModal'));
      ensureDateVisible(date);
      renderAll();
      persistLocal();
      pushOp('updateHomework', item);
      toast('숙제를 고쳤어요 ✏️');
    } else {
      item = { id: genId('hw'), weekStart: weekStartOf(d), date, dayOfWeek: dayKR(d), academy, title, detail, done: false, updatedAt: now, updatedBy: who };
      state.homework.push(item);
      if (formState.imageData) setImage(item.id, formState.imageData);
      closeModalEl($('#addModal'));
      ensureDateVisible(date);
      renderAll();
      persistLocal();
      pushOp('addHomework', item);
      toast(state.apiUrl ? '숙제를 올렸어요! 시트로 보내는 중… ✏️' : '숙제를 올렸어요 ✏️');
    }
  }

  /* ================================================================ */
  /* 설정 모달                                                         */
  /* ================================================================ */

  function buildShareLink() {
    const base = location.href.split(/[?#]/)[0];
    if (!state.apiUrl) return base;
    return base + '?api=' + encodeURIComponent(state.apiUrl);
  }
  function updateShareLink() {
    const input = $('#shareLink');
    if (input) input.value = buildShareLink();
  }

  function renderSettingsAcList() {
    const wrap = $('#acList');
    wrap.innerHTML = state.academies.map((a) => {
      const isOn = (c) => safeColor(a.color).toUpperCase() === c.toUpperCase();
      const sw = PALETTE.map((c) => `<button type="button" class="swatch ${isOn(c) ? 'on' : ''}" data-color="${c}" style="--c:${c}" aria-label="색 ${c}" aria-pressed="${isOn(c) ? 'true' : 'false'}"></button>`).join('');
      const days = DAYS.map((d) => `<button type="button" class="adbtn ${a.defaultDays.includes(d) ? 'on' : ''}" data-day="${d}" aria-pressed="${a.defaultDays.includes(d) ? 'true' : 'false'}" aria-label="${d}요일">${d}</button>`).join('');
      return `<div class="ac-row" data-id="${esc(a.id)}">
        <div class="ac-row-top">
          <input type="text" class="ac-icon-input" data-f="icon" value="${esc(a.icon || '📚')}" maxlength="4" aria-label="아이콘" autocomplete="off">
          <input type="text" class="ac-name-input" data-f="name" value="${esc(a.name)}" maxlength="20" aria-label="학원 이름" autocomplete="off">
          <button type="button" class="ac-del" data-ac-del title="학원 삭제" aria-label="${esc(a.name)} 삭제">✕</button>
        </div>
        <div class="ac-row-mid">
          <div class="swatches" role="group" aria-label="색">${sw}</div>
          <div class="ac-days" role="group" aria-label="기본 요일">${days}</div>
        </div>
      </div>`;
    }).join('');
  }

  function addAcademyRowToSettings(name) {
    const n = String(name || '').trim();
    if (!n) { toast('학원 이름을 적어 주세요'); return; }
    if (state.academies.some((a) => a.name === n)) { toast('이미 있는 학원이에요'); return; }
    const draft = { id: genId('ah'), name: n, color: PALETTE[state.academies.length % PALETTE.length], defaultDays: [], icon: '📚' };
    state.academies.push(draft);
    renderSettingsAcList();
    $('#acNewName').value = '';
    const row = $(`#acList .ac-row[data-id="${cssEscape(draft.id)}"]`);
    if (row) {
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const inp = row.querySelector('.ac-name-input');
      if (inp) { inp.focus(); inp.select(); }
    }
  }

  function collectAcademiesFromSettings() {
    const out = [];
    $$('#acList .ac-row').forEach((row) => {
      const name = (row.querySelector('.ac-name-input').value || '').trim();
      if (!name) return;
      const icon = (row.querySelector('.ac-icon-input').value || '').trim() || '📚';
      const sw = row.querySelector('.swatch.on');
      const color = sw ? sw.dataset.color : PALETTE[out.length % PALETTE.length];
      const days = $$('.adbtn.on', row).map((b) => b.dataset.day).sort((a, b) => DAYS.indexOf(a) - DAYS.indexOf(b));
      out.push({ id: row.dataset.id || genId('ah'), name, color, defaultDays: days, icon });
    });
    return out;
  }

  function saveAcademiesFromSettings() {
    const list = collectAcademiesFromSettings();
    if (!list.length) { toast('학원은 하나 이상 있어야 해요'); return; }
    const oldById = new Map(state.academies.map((a) => [a.id, a]));
    const renamed = new Map();
    list.forEach((a) => {
      const old = oldById.get(a.id);
      if (old && old.name !== a.name) renamed.set(old.name, a.name);
    });
    state.academies = list;
    const changedHw = [];
    if (renamed.size) {
      state.homework = state.homework.map((h) => {
        if (renamed.has(h.academy)) {
          const upd = { ...h, academy: renamed.get(h.academy), updatedAt: new Date().toISOString(), updatedBy: state.role === 'mom' ? '엄마' : '아이' };
          changedHw.push(upd);
          return upd;
        }
        return h;
      });
    }
    persistLocal();
    renderAll();
    renderSettingsAcList();
    updateShareLink();
    pushOp('saveAcademies', { academies: state.academies });
    changedHw.forEach((h) => pushOp('updateHomework', h));
    toast('학원 목록을 저장했어요 🏫');
  }

  function openSettings() {
    $('#apiInput').value = state.apiUrl || '';
    $('#apiTestResult').textContent = '';
    $('#apiTestResult').className = 'api-result';
    $('#disconnectBtn').hidden = !state.apiUrl;
    renderSettingsAcList();
    updateShareLink();
    openModal('#settingsModal');
  }

  function validApiUrl(u) {
    return /^https:\/\/.+/ .test(u) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(u);
  }

  async function testApiConnection() {
    const u = $('#apiInput').value.trim();
    const out = $('#apiTestResult');
    out.className = 'api-result';
    if (!validApiUrl(u)) { out.textContent = '웹앱 URL을 확인해 주세요. https://script.google.com/macros/s/…/exec 모양이어야 해요.'; out.classList.add('err'); return; }
    out.textContent = '연결을 확인하는 중…';
    const btn = $('#testBtn');
    btn.disabled = true;
    try {
      const data = await apiGetList(u);
      if (data && data.ok && Array.isArray(data.homework) && Array.isArray(data.academies)) {
        out.textContent = `✅ 연결 성공! 숙제 ${data.homework.length}개 · 학원 ${data.academies.length}개 · 쿠폰 ${(data.coupons || []).length}개를 찾았어요.`;
        out.classList.add('ok');
      } else {
        out.textContent = '❌ 응답은 왔지만 시트 모양이 아니에요. 배포한 웹앱 URL인지 확인해 주세요.';
        out.classList.add('err');
      }
    } catch (e) {
      out.textContent = '❌ 연결하지 못했어요. URL·배포 권한(모든 사용자)을 확인하고 다시 시도해 주세요.';
      out.classList.add('err');
    } finally {
      btn.disabled = false;
    }
  }

  function saveApiUrl() {
    const u = $('#apiInput').value.trim();
    if (!u) { toast('웹앱 URL을 붙여넣어 주세요'); return; }
    if (!validApiUrl(u)) { toast('웹앱 URL 모양을 다시 확인해 주세요'); return; }
    const changed = u !== state.apiUrl;
    state.apiUrl = u;
    storeSet(KEYS.api, u);
    $('#disconnectBtn').hidden = false;
    updateShareLink();
    closeModalEl($('#settingsModal'));
    if (changed) storeDel(KEYS.migrated);
    renderStatus();
    syncNow({ manual: true });
  }

  function disconnectApi() {
    state.apiUrl = '';
    storeDel(KEYS.api);
    storeDel(KEYS.migrated);
    state.pending = [];
    persistPending();
    state.status = 'local';
    state.lastSync = 0;
    $('#disconnectBtn').hidden = true;
    $('#apiInput').value = '';
    $('#apiTestResult').textContent = '';
    updateShareLink();
    renderStatus();
    toast('연결을 해제했어요. 이제 이 기기에만 저장돼요.');
  }

  async function copyShareLink() {
    const input = $('#shareLink');
    input.value = buildShareLink();
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(input.value);
        ok = true;
      }
    } catch (e) { ok = false; }
    if (!ok) {
      try { input.focus(); input.select(); input.setSelectionRange(0, input.value.length); ok = document.execCommand('copy'); } catch (e) { ok = false; }
    }
    toast(ok ? (state.apiUrl ? '아이에게 보낼 링크를 복사했어요! 📋 카톡으로 보내 주세요.' : '링크를 복사했어요. 시트를 연결하면 ?api= 링크가 돼요.') : '복사가 안 됐어요. 링크 칸을 길게 눌러 복사해 주세요.');
  }

  /* ================================================================ */
  /* 🐾 캐릭터 도감                                                     */
  /* ================================================================ */

  function renderCollection() {
    const ps = pointsSummary();
    const eq = equippedCharacter();
    $('#colPoints').textContent = ps.available;
    $('#colRank').textContent = ps.rank;
    const unlockedCount = unlockedCharacters(ps.rank).length;
    $('#colSub').textContent = `${unlockedCount}/${CHARACTERS.length} 해금`;
    $('#colGrid').innerHTML = CHARACTERS.map((c) => {
      const unlocked = ps.rank >= c.need;
      const equipped = eq.id === c.id;
      const left = Math.max(0, c.need - ps.rank);
      const stateTxt = equipped ? '✓ 사용 중' : unlocked ? '눌러서 장착' : `🔒 ${left}P 남음`;
      return `<button type="button" class="col-card ${unlocked ? '' : 'locked'} ${equipped ? 'equipped' : ''}" data-char="${c.id}" ${unlocked ? '' : 'disabled'} aria-label="${esc(c.name)} · ${stateTxt}" aria-pressed="${equipped ? 'true' : 'false'}">
        <span class="col-cat">${c.cat}</span>
        <span class="col-art">${charImg(c.id)}</span>
        <span class="col-name">${c.emoji} ${esc(c.name)}</span>
        <span class="col-need">${c.need === 0 ? '기본 친구' : `랭크 ${c.need}P`}</span>
        <span class="col-state">${stateTxt}</span>
      </button>`;
    }).join('');
  }

  function openCollection() {
    renderCollection();
    openModal('#collectionModal');
    const m = $('#collectionModal .modal');
    if (m) m.scrollTop = 0;
  }

  function equipCharacter(id) {
    const c = charById(id);
    const rank = pointsSummary().rank;
    if (rank < c.need) { toast(`아직 ${c.name}은(는) ${c.need}P에 열려요! (지금 ${rank}P)`); return; }
    state.selectedCharacter = id;
    persistLocal();
    renderAll();
    renderCollection();
    pushOp('saveSetting', { key: 'selectedCharacter', value: id, updatedBy: state.role === 'mom' ? '엄마' : '아이' });
    toast(`${c.emoji} ${c.name} 장착! 이제 메인 배너에서 응원해요.`);
  }

  /* ================================================================ */
  /* 🎁 보석 쿠폰 상점                                                  */
  /* ================================================================ */

  const REQ_STATUS_LABEL = { requested: '신청 중', approved: '승인됨', used: '사용 완료 ✓' };

  function renderShop() {
    const ps = pointsSummary();
    const isMom = state.role === 'mom';
    $('#shopBalance').textContent = ps.free;
    const resEl = $('#shopReserved');
    if (ps.reserved > 0) { resEl.hidden = false; resEl.textContent = `신청 중 예약 💎 ${ps.reserved}`; } else resEl.hidden = true;
    $('#shopModeHint').textContent = isMom
      ? '엄마 모드 · 쿠폰을 추가·수정하고, 아이가 신청한 쿠폰을 승인·사용완료로 처리해요.'
      : '아이 모드 · 💎 보석을 모아 쿠폰을 신청하면 엄마가 승인해 줘요!';

    const reqs = state.requests.slice().sort((a, b) => String(b.requestedAt || '').localeCompare(String(a.requestedAt || '')));
    const pendingCount = reqs.filter((r) => r.status === 'requested').length;
    const rc = $('#reqCount');
    rc.hidden = pendingCount === 0;
    rc.textContent = String(pendingCount);
    $('#reqList').innerHTML = reqs.length ? reqs.map((r) => {
      const cp = state.coupons.find((c) => c.id === r.couponId);
      const icon = cp ? cp.icon : '🎁';
      let actions = '';
      if (isMom) {
        if (r.status === 'requested') actions = `<button type="button" class="mini-btn approve" data-req-action="approve" data-id="${esc(r.id)}">승인하기</button><button type="button" class="ghost-btn small" data-req-action="reject" data-id="${esc(r.id)}">거절</button>`;
        else if (r.status === 'approved') actions = `<button type="button" class="primary-btn small" data-req-action="used" data-id="${esc(r.id)}">사용완료</button>`;
      } else if (r.status === 'requested') {
        actions = `<button type="button" class="ghost-btn small" data-req-action="cancel" data-id="${esc(r.id)}">신청 취소</button>`;
      }
      return `<div class="req-row ${r.status}" data-req-id="${esc(r.id)}">
        <span class="req-icon" aria-hidden="true">${esc(icon)}</span>
        <div class="req-body">
          <p class="req-title">${esc(r.title)} <span class="req-cost">💎${r.cost}</span></p>
          <p class="req-meta"><span class="req-status ${r.status}">${REQ_STATUS_LABEL[r.status] || r.status}</span> · ${esc(r.requestedBy || '아이')} 신청${r.requestedAt ? ' · ' + fmtTime(r.requestedAt) : ''}</p>
        </div>
        <div class="req-actions">${actions}</div>
      </div>`;
    }).join('') : '<p class="day-empty">아직 교환 신청 내역이 없어요.</p>';

    if (isMom) {
      $('#couponList').innerHTML = '';
      $('#couponEditor').hidden = false;
      renderCouponEditor();
    } else {
      $('#couponEditor').hidden = true;
      $('#couponList').innerHTML = state.coupons.length ? state.coupons.map((c) => {
        const can = ps.free >= c.cost;
        return `<div class="coupon-card" data-coupon="${esc(c.id)}">
          <span class="coupon-icon" aria-hidden="true">${esc(c.icon || '🎁')}</span>
          <div class="coupon-body"><p class="coupon-title">${esc(c.title)}</p><p class="coupon-desc">${esc(c.desc || '')}</p></div>
          <div class="coupon-side"><span class="coupon-cost">💎 ${c.cost}</span><button type="button" class="mini-btn request-btn" data-coupon-request="${esc(c.id)}" ${can ? '' : 'disabled'}>${can ? '교환 신청' : `💎 ${Math.max(0, c.cost - ps.free)} 부족`}</button></div>
        </div>`;
      }).join('') : '<p class="day-empty">아직 등록된 쿠폰이 없어요. 엄마 모드에서 쿠폰을 추가해 주세요.</p>';
    }
  }

  function couponEditRowHtml(c) {
    return `<div class="cp-edit-row" data-cp-id="${esc(c.id || '')}">
      <input type="text" class="cp-icon" data-f="icon" value="${esc(c.icon || '🎁')}" maxlength="4" aria-label="아이콘" autocomplete="off">
      <input type="text" class="cp-title" data-f="title" value="${esc(c.title || '')}" maxlength="24" placeholder="쿠폰 이름" aria-label="쿠폰 이름" autocomplete="off">
      <input type="number" class="cp-cost" data-f="cost" value="${Number(c.cost) || 0}" min="0" step="10" aria-label="필요 보석">
      <button type="button" class="ac-del cp-del" data-cp-del aria-label="쿠폰 삭제">✕</button>
      <input type="text" class="cp-desc" data-f="desc" value="${esc(c.desc || '')}" maxlength="60" placeholder="설명 (선택)" aria-label="쿠폰 설명" autocomplete="off">
    </div>`;
  }
  function renderCouponEditor() {
    $('#cpEditList').innerHTML = state.coupons.map(couponEditRowHtml).join('');
  }
  function addCouponDraft() {
    const title = $('#cpNewTitle').value.trim();
    if (!title) { toast('쿠폰 이름을 적어 주세요'); $('#cpNewTitle').focus(); return; }
    const cost = Math.max(0, parseInt($('#cpNewCost').value, 10) || 0);
    const icon = $('#cpNewIcon').value.trim() || '🎁';
    const desc = $('#cpNewDesc').value.trim();
    const draft = { id: genId('cp'), title, cost, icon, desc };
    $('#cpEditList').insertAdjacentHTML('beforeend', couponEditRowHtml(draft));
    $('#cpNewTitle').value = ''; $('#cpNewCost').value = ''; $('#cpNewIcon').value = ''; $('#cpNewDesc').value = '';
    toast(`'${title}' 쿠폰을 목록에 추가했어요. 쿠폰 저장을 눌러 반영해요.`);
    const rows = $$('#cpEditList .cp-edit-row');
    if (rows.length) rows[rows.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function saveCouponsFromEditor() {
    const list = [];
    $$('#cpEditList .cp-edit-row').forEach((row) => {
      const title = row.querySelector('.cp-title').value.trim();
      if (!title) return;
      list.push({
        id: row.dataset.cpId || genId('cp'),
        title,
        cost: Math.max(0, parseInt(row.querySelector('.cp-cost').value, 10) || 0),
        icon: row.querySelector('.cp-icon').value.trim() || '🎁',
        desc: row.querySelector('.cp-desc').value.trim(),
      });
    });
    state.coupons = list;
    persistLocal();
    renderShop();
    renderAll();
    pushOp('saveCoupons', { coupons: state.coupons, updatedBy: state.role === 'mom' ? '엄마' : '아이' });
    toast('쿠폰을 저장했어요 🎁');
  }
  function requestCoupon(couponId) {
    const c = state.coupons.find((x) => x.id === couponId);
    if (!c) return;
    const ps = pointsSummary();
    if (c.cost > ps.free) { toast(`보석이 ${c.cost - ps.free}💎 부족해요. 숙제를 더 해서 모아 보자!`); return; }
    const who = state.role === 'mom' ? '엄마' : '아이';
    const now = new Date().toISOString();
    const req = { id: genId('cr'), couponId: c.id, title: c.title, cost: c.cost, status: 'requested', requestedBy: who, requestedAt: now, updatedAt: now, updatedBy: who };
    state.requests.push(req);
    persistLocal();
    renderShop();
    renderAll();
    pushOp('addCouponRequest', req);
    toast(`🎁 '${c.title}' 쿠폰을 신청했어요! 엄마가 확인하면 승인돼요.`);
  }
  function updateRequestStatus(id, status) {
    const r = state.requests.find((x) => x.id === id);
    if (!r) return;
    const who = state.role === 'mom' ? '엄마' : '아이';
    if (status === 'approved') {
      const ps = pointsSummary();
      const otherReserved = state.requests.filter((x) => x.id !== id && x.status === 'requested').reduce((s, x) => s + (Number(x.cost) || 0), 0);
      const left = Math.max(0, ps.rank - ps.spent - otherReserved);
      if (r.cost > left) { toast(`보석이 부족해서 승인할 수 없어요. (필요 💎${r.cost} · 남은 💎${left})`); return; }
    }
    r.status = status;
    r.updatedAt = new Date().toISOString();
    r.updatedBy = who;
    persistLocal();
    renderShop();
    renderAll();
    pushOp('updateCouponRequest', { id, status, updatedBy: who });
    toast(status === 'approved' ? `승인 완료! 💎${r.cost} 보석이 차감됐어요.` : status === 'used' ? '사용 완료! 맛있게 즐겨요 🎉' : '상태를 바꿨어요.');
  }
  function deleteRequest(id) {
    const r = state.requests.find((x) => x.id === id);
    if (!r) return;
    state.requests = state.requests.filter((x) => x.id !== id);
    persistLocal();
    renderShop();
    renderAll();
    pushOp('deleteCouponRequest', { id, updatedBy: state.role === 'mom' ? '엄마' : '아이' });
    toast(state.role === 'mom' ? '요청을 거절했어요.' : '신청을 취소했어요.');
  }
  function openShop() {
    renderShop();
    openModal('#shopModal');
    const m = $('#shopModal .modal');
    if (m) m.scrollTop = 0;
  }

  /* ================================================================ */
  /* 이벤트 연결                                                       */
  /* ================================================================ */

  function shrinkImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          try {
            const max = 900;
            const scale = Math.min(1, max / Math.max(img.width, img.height));
            const c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(img.width * scale));
            c.height = Math.max(1, Math.round(img.height * scale));
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            resolve(c.toDataURL('image/jpeg', 0.8));
          } catch (e) { resolve(reader.result); }
        };
        img.onerror = () => reject(new Error('image_load_failed'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('read_failed'));
      reader.readAsDataURL(file);
    });
  }

  function bindEvents() {
    $$('.role-btn').forEach((b) => b.addEventListener('click', () => {
      state.role = b.dataset.role;
      storeSet(KEYS.role, state.role);
      renderAll();
      if (!$('#collectionModal').hidden) renderCollection();
      if (!$('#shopModal').hidden) renderShop();
    }));
    $$('.tab').forEach((t) => t.addEventListener('click', () => { state.view = t.dataset.view; renderAll(); }));
    $$('.density-btn').forEach((b) => b.addEventListener('click', () => {
      state.density = b.dataset.density === 'roomy' ? 'roomy' : 'compact';
      storeSet(KEYS.density, state.density);
      renderDensity();
    }));
    $('#syncBtn').addEventListener('click', () => syncNow({ manual: true }));
    $('#settingsBtn').addEventListener('click', openSettings);
    $('#addBtn').addEventListener('click', () => openAddModal(null));
    $('#collectionBtn').addEventListener('click', openCollection);
    $('#shopBtn').addEventListener('click', openShop);

    // 보드
    $('#board').addEventListener('click', (e) => {
      const ov = e.target.closest('[data-ov-week]');
      if (ov) { gotoDate(ov.dataset.date, ov.dataset.ovWeek); return; }
      const t = e.target.closest('[data-action]');
      if (!t) return;
      const id = t.dataset.id;
      if (t.dataset.action === 'toggle') onToggle(id);
      else if (t.dataset.action === 'edit') openEditModal(id);
    });

    // 모달 공통
    $$('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => { if (e.target === bd) closeModalEl(bd); });
      $$('[data-close]', bd).forEach((btn) => btn.addEventListener('click', () => closeModalEl(bd)));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const open = $$('.modal-backdrop').filter((m) => !m.hidden);
      if (open.length) closeModalEl(open[open.length - 1]);
    });

    // 숙제 모달
    $('#acPick').addEventListener('click', (e) => {
      const b = e.target.closest('.ac-pick');
      if (!b) return;
      formState.academyTouched = true;
      selectAcademy(b.dataset.acName);
    });
    $('#newAcAdd').addEventListener('click', () => {
      const inp = $('#newAcInput');
      const name = inp.value.trim();
      if (!name) { toast('새 학원 이름을 적어 주세요'); inp.focus(); return; }
      let ac = state.academies.find((a) => a.name === name);
      if (!ac) {
        ac = { id: genId('ah'), name, color: PALETTE[state.academies.length % PALETTE.length], defaultDays: [], icon: '📚' };
        state.academies.push(ac);
        persistLocal();
        pushOp('saveAcademies', { academies: state.academies });
      }
      formState.academyTouched = true;
      inp.value = '';
      selectAcademy(ac.name);
      toast(`'${name}' 학원을 추가했어요`);
    });
    $('#pasteBox').addEventListener('input', () => {
      clearTimeout(parseTimer);
      parseTimer = setTimeout(() => runParse(), 220);
    });
    $('#parseBtn').addEventListener('click', () => { clearTimeout(parseTimer); runParse({ forceDate: true }); });
    $('#pasteClear').addEventListener('click', () => { $('#pasteBox').value = ''; $('#parseResult').hidden = true; parseCtx = null; });
    $('#parseResult').addEventListener('click', (e) => {
      const chip = e.target.closest('.pr-chip');
      if (!chip) return;
      setDateField(chip.dataset.date, { silentChips: true });
      $$('.pr-chip', $('#parseResult')).forEach((c) => {
        const on = c === chip;
        c.classList.toggle('on', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
    $('#dateStrip').addEventListener('click', (e) => {
      const b = e.target.closest('.dbtn');
      if (b) setDateField(b.dataset.date, { manual: true });
    });
    $('#dateInput').addEventListener('change', () => { if (parseYmd($('#dateInput').value)) setDateField($('#dateInput').value, { manual: true }); });
    $('#titleInput').addEventListener('input', () => { formState.titleTouched = true; });
    $('#imgInput').addEventListener('change', async () => {
      const file = $('#imgInput').files && $('#imgInput').files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) { toast('이미지 파일만 붙일 수 있어요'); $('#imgInput').value = ''; return; }
      try {
        const dataUrl = await shrinkImage(file);
        formState.imageData = dataUrl;
        $('#imgPreviewEl').src = dataUrl;
        $('#imgPreview').hidden = false;
      } catch (e) { toast('사진을 읽지 못했어요. 다른 사진으로 해 보세요.'); }
    });
    $('#imgRemove').addEventListener('click', () => { formState.imageData = null; resetImagePreview(); });
    $('#hwForm').addEventListener('submit', saveHomeworkForm);
    $('#deleteBtn').addEventListener('click', () => {
      if (!deleteArmed) {
        deleteArmed = true;
        $('#deleteBtn').textContent = '한 번 더 누르면 삭제!';
        clearTimeout(deleteArmTimer);
        deleteArmTimer = setTimeout(() => { deleteArmed = false; $('#deleteBtn').textContent = '삭제하기'; }, 3000);
        return;
      }
      clearTimeout(deleteArmTimer);
      deleteEditing();
    });

    // 설정 모달
    $('#testBtn').addEventListener('click', testApiConnection);
    $('#saveApiBtn').addEventListener('click', saveApiUrl);
    $('#disconnectBtn').addEventListener('click', disconnectApi);
    $('#copyLinkBtn').addEventListener('click', copyShareLink);
    $('#acList').addEventListener('click', (e) => {
      const sw = e.target.closest('.swatch');
      if (sw) {
        $$('.swatch', sw.closest('.swatches')).forEach((s) => { s.classList.remove('on'); s.setAttribute('aria-pressed', 'false'); });
        sw.classList.add('on'); sw.setAttribute('aria-pressed', 'true');
        return;
      }
      const day = e.target.closest('.adbtn');
      if (day) {
        const on = !day.classList.contains('on');
        day.classList.toggle('on', on);
        day.setAttribute('aria-pressed', on ? 'true' : 'false');
        return;
      }
      const del = e.target.closest('.ac-del');
      if (del) {
        const row = del.closest('.ac-row');
        const name = row.querySelector('.ac-name-input').value.trim();
        if ($$('#acList .ac-row').length <= 1) { toast('학원은 하나 이상 남아 있어야 해요'); return; }
        row.remove();
        toast(`'${name}' 학원을 목록에서 뺐어요. 저장을 눌러 반영해요.`);
      }
    });
    $('#acAddBtn').addEventListener('click', () => addAcademyRowToSettings($('#acNewName').value));
    $('#acNewName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addAcademyRowToSettings($('#acNewName').value); } });
    $('#saveAcBtn').addEventListener('click', saveAcademiesFromSettings);

    // 도감 모달
    $('#colGrid').addEventListener('click', (e) => {
      const card = e.target.closest('.col-card');
      if (!card || card.disabled) return;
      equipCharacter(card.dataset.char);
    });

    // 쿠폰 상점 모달
    $('#reqList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-req-action]');
      if (!btn) return;
      const id = btn.dataset.id;
      const act = btn.dataset.reqAction;
      if (act === 'approve') updateRequestStatus(id, 'approved');
      else if (act === 'used') updateRequestStatus(id, 'used');
      else if (act === 'reject' || act === 'cancel') deleteRequest(id);
    });
    $('#couponList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-coupon-request]');
      if (btn && !btn.disabled) requestCoupon(btn.dataset.couponRequest);
    });
    $('#cpEditList').addEventListener('click', (e) => {
      const del = e.target.closest('[data-cp-del]');
      if (del) { const row = del.closest('.cp-edit-row'); if (row) row.remove(); }
    });
    $('#cpAddBtn').addEventListener('click', addCouponDraft);
    $('#cpSaveBtn').addEventListener('click', saveCouponsFromEditor);

    // 자동 동기화
    setInterval(() => {
      if (state.apiUrl && document.visibilityState === 'visible' && !state.syncing) syncNow({ silent: true });
    }, AUTO_SYNC_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.apiUrl && !state.syncing) syncNow({ silent: true });
    });
    window.addEventListener('online', () => {
      if (state.apiUrl && !state.syncing) syncNow({ silent: true });
    });
  }

  /* ================================================================ */
  /* 시작                                                              */
  /* ================================================================ */

  function applyApiFromUrl() {
    try {
      const params = new URLSearchParams(location.search);
      const api = params.get('api');
      if (api) {
        const decoded = api.trim();
        if (/^https?:\/\//.test(decoded)) {
          if (decoded !== state.apiUrl) storeDel(KEYS.migrated);
          state.apiUrl = decoded;
          storeSet(KEYS.api, decoded);
        }
      }
    } catch (e) { /* ignore */ }
  }

  function init() {
    loadLocal();
    applyApiFromUrl();
    applyRealHomeworkSeed();
    applyRealHomeworkSeedV2();
    applyMscBookSeed();
    bindEvents();
    renderAll();
    if (state.apiUrl) syncNow({ silent: true });
  }

  // 테스트·디버그용으로 읽기 전용 창구를 열어 둡니다.
  window.__aca = {
    state, parseAnnouncement, pointsSummary, computeRankPoints, CHARACTERS, syncNow, today: today0, charById,
    sceneSvg, sceneArt, miffyImg, mascotImg, charImg,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
