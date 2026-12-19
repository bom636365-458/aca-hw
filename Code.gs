/**
 * 🎒 학원 주간 숙제 알림표 — Google Apps Script 백엔드 (Code.gs)
 * ------------------------------------------------------------------
 * ■ 붙이는 법 (자세한 내용은 README.md)
 *   1) 시트를 연 뒤 [확장 프로그램] → [Apps Script]
 *   2) 기본 코드를 지우고 이 파일 내용을 붙여넣고 저장
 *   3) [배포] → [새 배포] → 웹앱
 *        - 실행 계정: 나
 *        - 액세스 권한: 모든 사용자 (아이 폰에서 로그인 없이 동기화하려면 '모든 사용자')
 *   4) 나온 웹앱 URL(…/exec)을 웹앱 ⚙️ 설정에 붙여넣기
 *
 * ■ 보안 주의
 *   - '모든 사용자' 배포 + 이 URL을 아는 사람은 누구나 이 시트를 읽고 쓸 수 있습니다.
 *     가족 밖에는 URL을 공유하지 마세요.
 *   - 코드를 고친 뒤에는 [배포] → [배포 관리] → ✏️ 수정 → [새 버전]으로 다시 배포해야 반영됩니다.
 *     (웹앱 URL은 그대로이고, 새 배포를 만들면 URL이 새로 나옵니다.)
 *
 * ■ 구글 시트 「학원 주간 숙제 알림표」 탭: 숙제 / 학원 / 설정 / 쿠폰 / 쿠폰내역
 *   - 숙제: id | weekStart | date | dayOfWeek | academy | title | detail | done | updatedAt | updatedBy
 *   - 학원: id | name | color | defaultDays | icon
 *   - 설정: key | value | updatedAt | updatedBy  (points=랭크 보석, spent=쿠폰 사용 보석, selectedCharacter=장착 캐릭터)
 *   - 쿠폰: id | title | cost | icon | desc | updatedAt | updatedBy
 *   - 쿠폰내역: id | couponId | title | cost | status | requestedBy | requestedAt | updatedAt | updatedBy
 *
 * ■ API 모양
 *   GET  <웹앱 URL>                      → { ok, homework, academies, settings, coupons, couponRequests }
 *   GET  <웹앱 URL>?callback=cb          → cb({...})  (JSONP)
 *   GET  <웹앱 URL>?action=addHomework&data=<JSON>&callback=cb
 *                                        → JSONP 쓰기 대체 경로(브라우저 CORS로 POST가 막힐 때)
 *   POST <웹앱 URL>  body: text/plain JSON  { action, data }
 *        action: addHomework | updateHomework | toggleDone | deleteHomework | saveAcademies
 *              | saveSetting | saveCoupons | addCouponRequest | updateCouponRequest | deleteCouponRequest | ping
 *   - 포인트(💎): 숙제 1개 완료 +10, 그 날짜 숙제를 모두 완료하면 +20 보너스.
 *     숙제가 바뀔 때마다 '설정' 탭의 points(랭크)·spent(쿠폰 사용)를 자동 계산해 적어 둠.
 */

/** 비워 두면 이 스크립트가 붙어 있는 스프레드시트를 씁니다. 별도 스크립트로 만들면 시트 ID를 넣으세요. */
var SPREADSHEET_ID = '';

var HW_SHEET = '숙제';
var AC_SHEET = '학원';
var SET_SHEET = '설정';
var CP_SHEET = '쿠폰';
var LOG_SHEET = '쿠폰내역';
var HW_HEADERS = ['id', 'weekStart', 'date', 'dayOfWeek', 'academy', 'title', 'detail', 'done', 'updatedAt', 'updatedBy'];
var AC_HEADERS = ['id', 'name', 'color', 'defaultDays', 'icon'];
var SET_HEADERS = ['key', 'value', 'updatedAt', 'updatedBy'];
var CP_HEADERS = ['id', 'title', 'cost', 'icon', 'desc', 'updatedAt', 'updatedBy'];
var LOG_HEADERS = ['id', 'couponId', 'title', 'cost', 'status', 'requestedBy', 'requestedAt', 'updatedAt', 'updatedBy'];
var DAY_KR = ['일', '월', '화', '수', '목', '금', '토'];
// 포인트(💎 보석) 규칙: 숙제 1개 완료 = 10P, 그 날짜 숙제를 모두 완료하면 보너스 20P
var PT_PER_HOMEWORK = 10;
var PT_DAY_BONUS = 20;

/* ------------------------------------------------------------------ */
/* 진입점 (구글 시트 「학원 주간 숙제 알림표」와 웹앱을 이어 주는 코드)      */
/* ------------------------------------------------------------------ */

/** GET: 숙제·학원 목록 JSON (callback 파라미터가 있으면 JSONP) */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var cb = p.callback || '';
  try {
    var action = p.action || 'list';
    var result;
    if (action === 'list') {
      result = listAll_();
    } else {
      // 브라우저 fetch POST가 CORS로 막힐 때를 위한 JSONP 쓰기 대체 경로
      var data = {};
      if (p.data) {
        try { data = JSON.parse(p.data); } catch (err) { data = {}; }
      }
      result = handleAction_(action, data);
    }
    return jsonOut_(result, cb);
  } catch (err) {
    return jsonOut_({ ok: false, error: String((err && err.message) || err) }, cb);
  }
}

/** POST: text/plain JSON body { action, data } (CORS preflight를 피하려고 text/plain) */
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || '{}';
    var body = JSON.parse(raw);
    var action = body.action || 'list';
    var data = body.data || body.payload || {};
    if (action === 'list') return jsonOut_(listAll_(), '');
    return jsonOut_(handleAction_(action, data), '');
  } catch (err) {
    return jsonOut_({ ok: false, error: String((err && err.message) || err) }, '');
  }
}

/* ------------------------------------------------------------------ */
/* 액션 처리                                                           */
/* ------------------------------------------------------------------ */

function handleAction_(action, data) {
  data = data || {};
  action = String(action || '').trim();
  if (action === 'ping') {
    var ss = getSpreadsheet_();
    return { ok: true, message: 'pong', spreadsheetId: ss.getId(), spreadsheetName: ss.getName(), serverTime: new Date().toISOString() };
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    switch (action) {
      case 'addHomework': return addHomework_(data);
      case 'updateHomework': return updateHomework_(data);
      case 'toggleDone': return toggleDone_(data);
      case 'deleteHomework': return deleteHomework_(data);
      case 'saveAcademies': return saveAcademies_(data);
      case 'saveSetting': return saveSetting_(data);
      case 'saveCoupons': return saveCoupons_(data);
      case 'addCouponRequest': return addCouponRequest_(data);
      case 'updateCouponRequest': return updateCouponRequest_(data);
      case 'deleteCouponRequest': return deleteCouponRequest_(data);
      default: return { ok: false, error: 'unknown_action', action: action };
    }
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

function listAll_() {
  var hw = readHomework_().map(function (h) {
    return {
      id: h.id, weekStart: h.weekStart, date: h.date, dayOfWeek: h.dayOfWeek,
      academy: h.academy, title: h.title, detail: h.detail, done: h.done,
      updatedAt: h.updatedAt, updatedBy: h.updatedBy
    };
  });
  return { ok: true, homework: hw, academies: readAcademies_(), settings: readSettings_(), coupons: readCoupons_(), couponRequests: readCouponRequests_(), serverTime: new Date().toISOString() };
}

/** 숙제 상태로부터 포인트를 다시 계산해 '설정' 탭 points에 적어 둡니다. */
function computePoints_(hwList) {
  var pts = 0;
  var byDate = {};
  for (var i = 0; i < hwList.length; i++) {
    var h = hwList[i];
    if (h.done) pts += PT_PER_HOMEWORK;
    if (!byDate[h.date]) byDate[h.date] = [];
    byDate[h.date].push(h);
  }
  var dates = Object.keys(byDate);
  for (var j = 0; j < dates.length; j++) {
    var arr = byDate[dates[j]];
    var all = arr.length > 0;
    for (var k = 0; k < arr.length; k++) {
      if (!arr[k].done) { all = false; break; }
    }
    if (all) pts += PT_DAY_BONUS;
  }
  return pts;
}

function syncPointsSetting_(by) {
  var pts = computePoints_(readHomework_());
  writeSetting_('points', String(pts), by || '자동');
  // 쿠폰 상점에서 이미 쓴 보석(승인·사용완료)도 함께 기록해 둡니다.
  var spent = 0;
  var reqs = readCouponRequests_();
  for (var i = 0; i < reqs.length; i++) {
    if (reqs[i].status === 'approved' || reqs[i].status === 'used') spent += Number(reqs[i].cost) || 0;
  }
  writeSetting_('spent', String(spent), by || '자동');
  return pts;
}

function addHomework_(data) {
  var sh = getSheet_(HW_SHEET, HW_HEADERS);
  var date = dateStr_(data.date || '');
  var title = String(data.title == null ? '' : data.title).trim();
  if (!title) return { ok: false, error: 'title_required' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'date_required' };
  var id = String(data.id == null ? '' : data.id).trim();
  if (!id) id = 'hw-' + Date.now() + '-' + Math.floor(Math.random() * 900 + 100);
  var item = {
    id: id,
    weekStart: weekStartOf_(date),
    date: date,
    dayOfWeek: dayOfWeekOf_(date),
    academy: String(data.academy == null ? '기타' : data.academy).trim() || '기타',
    title: title,
    detail: String(data.detail == null ? '' : data.detail),
    done: parseBool_(data.done),
    updatedAt: new Date().toISOString(),
    updatedBy: String(data.updatedBy == null ? '엄마' : data.updatedBy)
  };
  // 같은 id가 있으면 새 줄을 만들지 않고 덮어써요(재시도해도 중복 없음).
  var row = findRow_(sh, id);
  if (row) {
    sh.getRange(row, 1, 1, HW_HEADERS.length).setValues([hwToRow_(item)]);
  } else {
    var next = Math.max(sh.getLastRow() + 1, 2);
    sh.getRange(next, 1, 1, HW_HEADERS.length).setValues([hwToRow_(item)]);
  }
  var points = syncPointsSetting_(item.updatedBy);
  return { ok: true, item: item, points: points };
}

function updateHomework_(data) {
  var sh = getSheet_(HW_SHEET, HW_HEADERS);
  var id = String(data.id == null ? '' : data.id).trim();
  var row = findRow_(sh, id);
  if (!row) return { ok: false, error: 'not_found' };
  var cur = sh.getRange(row, 1, 1, HW_HEADERS.length).getValues()[0];
  var date = dateStr_(data.date !== undefined ? data.date : cur[2]);
  var item = {
    id: id,
    weekStart: weekStartOf_(date),
    date: date,
    dayOfWeek: dayOfWeekOf_(date),
    academy: String(data.academy !== undefined ? data.academy : (cur[4] == null ? '' : cur[4])).trim() || '기타',
    title: String(data.title !== undefined ? data.title : (cur[5] == null ? '' : cur[5])).trim(),
    detail: String(data.detail !== undefined ? data.detail : (cur[6] == null ? '' : cur[6])),
    done: parseBool_(data.done !== undefined ? data.done : cur[7]),
    updatedAt: new Date().toISOString(),
    updatedBy: String(data.updatedBy !== undefined ? data.updatedBy : (cur[9] == null ? '' : cur[9]))
  };
  if (!item.title) return { ok: false, error: 'title_required' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date)) return { ok: false, error: 'date_required' };
  sh.getRange(row, 1, 1, HW_HEADERS.length).setValues([hwToRow_(item)]);
  var points = syncPointsSetting_(item.updatedBy);
  return { ok: true, item: item, points: points };
}

function toggleDone_(data) {
  var sh = getSheet_(HW_SHEET, HW_HEADERS);
  var id = String(data.id == null ? '' : data.id).trim();
  var row = findRow_(sh, id);
  if (!row) return { ok: false, error: 'not_found' };
  var done = parseBool_(data.done);
  var now = new Date().toISOString();
  var by = String(data.updatedBy == null ? '' : data.updatedBy);
  sh.getRange(row, 8).setValue(done);
  sh.getRange(row, 9).setValue(now);
  sh.getRange(row, 10).setValue(by);
  var points = syncPointsSetting_(by);
  return { ok: true, item: { id: id, done: done, updatedAt: now, updatedBy: by }, points: points };
}

function deleteHomework_(data) {
  var sh = getSheet_(HW_SHEET, HW_HEADERS);
  var id = String(data.id == null ? '' : data.id).trim();
  var row = findRow_(sh, id);
  if (row) sh.deleteRow(row);
  var points = syncPointsSetting_(data.updatedBy || '자동');
  return { ok: true, deleted: id, existed: !!row, points: points };
}

function saveAcademies_(data) {
  var sh = getSheet_(AC_SHEET, AC_HEADERS);
  var list = Array.isArray(data.academies) ? data.academies : [];
  var rows = [];
  for (var i = 0; i < list.length; i++) {
    var a = list[i];
    if (!a) continue;
    var name = String(a.name == null ? '' : a.name).trim();
    if (!name) continue;
    rows.push([
      String(a.id || ('ah-' + (rows.length + 1))),
      name,
      String(a.color || '#C9BDFF'),
      parseDays_(a.defaultDays).join(','),
      String(a.icon || '📚')
    ]);
  }
  var last = sh.getLastRow();
  if (last >= 2) sh.getRange(2, 1, last - 1, AC_HEADERS.length).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, AC_HEADERS.length).setValues(rows);
  return { ok: true, academies: readAcademies_() };
}

/* ------------------------------------------------------------------ */
/* '설정' 탭 — 포인트·선택 캐릭터 같은 가족 공용 값                     */
/* ------------------------------------------------------------------ */

function readSettings_() {
  var sh = getSheet_(SET_SHEET, SET_HEADERS);
  var last = sh.getLastRow();
  var out = {};
  if (last < 2) return out;
  var values = sh.getRange(2, 1, last - 1, SET_HEADERS.length).getValues();
  for (var i = 0; i < values.length; i++) {
    var key = String(values[i][0] == null ? '' : values[i][0]).trim();
    if (!key) continue;
    out[key] = String(values[i][1] == null ? '' : values[i][1]);
  }
  return out;
}

function writeSetting_(key, value, by) {
  var sh = getSheet_(SET_SHEET, SET_HEADERS);
  var last = sh.getLastRow();
  var row = 0;
  if (last >= 2) {
    var keys = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (String(keys[i][0] == null ? '' : keys[i][0]).trim() === String(key)) { row = i + 2; break; }
    }
  }
  var now = new Date().toISOString();
  var values = [[String(key), String(value == null ? '' : value), now, String(by || '')]];
  if (row) {
    sh.getRange(row, 1, 1, SET_HEADERS.length).setValues(values);
  } else {
    sh.getRange(Math.max(sh.getLastRow() + 1, 2), 1, 1, SET_HEADERS.length).setValues(values);
  }
  return row || -1;
}

/** 설정 값 하나 저장: { key, value, updatedBy }. 예) selectedCharacter */
function saveSetting_(data) {
  var key = String(data.key == null ? '' : data.key).trim();
  if (!key) return { ok: false, error: 'key_required' };
  var value = String(data.value == null ? '' : data.value);
  writeSetting_(key, value, data.updatedBy || '엄마');
  var settings = readSettings_();
  if (key !== 'points') {
    // 숙제 상태에서 계산한 포인트가 항상 맞도록 함께 맞춰 둡니다.
    var pts = syncPointsSetting_(data.updatedBy || '엄마');
    settings = readSettings_();
    return { ok: true, key: key, value: value, points: pts, settings: settings };
  }
  return { ok: true, key: key, value: value, settings: settings };
}

/* ------------------------------------------------------------------ */
/* '쿠폰' 탭 — 엄마가 정한 보상 쿠폰                                     */
/* ------------------------------------------------------------------ */

function readCoupons_() {
  var sh = getSheet_(CP_SHEET, CP_HEADERS);
  var last = sh.getLastRow();
  var out = [];
  if (last < 2) return out;
  var values = sh.getRange(2, 1, last - 1, CP_HEADERS.length).getValues();
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    var id = String(r[0] == null ? '' : r[0]).trim();
    var title = String(r[1] == null ? '' : r[1]).trim();
    if (!id && !title) continue;
    out.push({
      id: id || ('cp-' + (i + 1)),
      title: title,
      cost: Number(r[2]) || 0,
      icon: String(r[3] || '🎁'),
      desc: String(r[4] == null ? '' : r[4]),
      updatedAt: r[5] instanceof Date ? r[5].toISOString() : String(r[5] == null ? '' : r[5]),
      updatedBy: String(r[6] == null ? '' : r[6])
    });
  }
  return out;
}

function saveCoupons_(data) {
  var sh = getSheet_(CP_SHEET, CP_HEADERS);
  var list = Array.isArray(data.coupons) ? data.coupons : [];
  var now = new Date().toISOString();
  var by = String(data.updatedBy || '엄마');
  var rows = [];
  for (var i = 0; i < list.length; i++) {
    var c = list[i];
    if (!c) continue;
    var title = String(c.title == null ? '' : c.title).trim();
    if (!title) continue;
    rows.push([
      String(c.id || ('cp-' + (rows.length + 1))),
      title,
      Number(c.cost) || 0,
      String(c.icon || '🎁'),
      String(c.desc == null ? '' : c.desc),
      now,
      String(c.updatedBy || by)
    ]);
  }
  var last = sh.getLastRow();
  if (last >= 2) sh.getRange(2, 1, last - 1, CP_HEADERS.length).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, CP_HEADERS.length).setValues(rows);
  return { ok: true, coupons: readCoupons_() };
}

/* ------------------------------------------------------------------ */
/* '쿠폰내역' 탭 — 아이의 교환 신청 / 엄마의 승인·사용완료                */
/* ------------------------------------------------------------------ */

function readCouponRequests_() {
  var sh = getSheet_(LOG_SHEET, LOG_HEADERS);
  var last = sh.getLastRow();
  var out = [];
  if (last < 2) return out;
  var values = sh.getRange(2, 1, last - 1, LOG_HEADERS.length).getValues();
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    var id = String(r[0] == null ? '' : r[0]).trim();
    if (!id) continue;
    out.push({
      id: id,
      couponId: String(r[1] == null ? '' : r[1]),
      title: String(r[2] == null ? '' : r[2]),
      cost: Number(r[3]) || 0,
      status: String(r[4] || 'requested'),
      requestedBy: String(r[5] == null ? '' : r[5]),
      requestedAt: r[6] instanceof Date ? r[6].toISOString() : String(r[6] == null ? '' : r[6]),
      updatedAt: r[7] instanceof Date ? r[7].toISOString() : String(r[7] == null ? '' : r[7]),
      updatedBy: String(r[8] == null ? '' : r[8])
    });
  }
  return out;
}

function addCouponRequest_(data) {
  var sh = getSheet_(LOG_SHEET, LOG_HEADERS);
  var id = String(data.id || ('cr-' + Date.now()));
  var row = findRow_(sh, id);
  var now = new Date().toISOString();
  var item = {
    id: id,
    couponId: String(data.couponId || ''),
    title: String(data.title || '').trim(),
    cost: Number(data.cost) || 0,
    status: 'requested',
    requestedBy: String(data.requestedBy || '아이'),
    requestedAt: String(data.requestedAt || now),
    updatedAt: now,
    updatedBy: String(data.requestedBy || '아이')
  };
  if (!item.title) return { ok: false, error: 'title_required' };
  var values = [[item.id, item.couponId, item.title, item.cost, item.status, item.requestedBy, item.requestedAt, item.updatedAt, item.updatedBy]];
  if (row) sh.getRange(row, 1, 1, LOG_HEADERS.length).setValues(values);
  else sh.getRange(Math.max(sh.getLastRow() + 1, 2), 1, 1, LOG_HEADERS.length).setValues(values);
  syncPointsSetting_(item.requestedBy);
  return { ok: true, request: item };
}

function updateCouponRequest_(data) {
  var sh = getSheet_(LOG_SHEET, LOG_HEADERS);
  var id = String(data.id || '').trim();
  var row = findRow_(sh, id);
  if (!row) return { ok: false, error: 'not_found' };
  var cur = sh.getRange(row, 1, 1, LOG_HEADERS.length).getValues()[0];
  var allowed = ['requested', 'approved', 'used'];
  var status = String(data.status || cur[4] || 'requested');
  if (allowed.indexOf(status) < 0) return { ok: false, error: 'bad_status' };
  var now = new Date().toISOString();
  var by = String(data.updatedBy || '');
  sh.getRange(row, 5).setValue(status);
  sh.getRange(row, 8).setValue(now);
  sh.getRange(row, 9).setValue(by);
  syncPointsSetting_(by);
  return { ok: true, request: { id: id, status: status, updatedAt: now, updatedBy: by }, settings: readSettings_() };
}

function deleteCouponRequest_(data) {
  var sh = getSheet_(LOG_SHEET, LOG_HEADERS);
  var id = String(data.id || '').trim();
  var row = findRow_(sh, id);
  if (row) sh.deleteRow(row);
  syncPointsSetting_(data.updatedBy || '자동');
  return { ok: true, deleted: id, existed: !!row, settings: readSettings_() };
}

/* ------------------------------------------------------------------ */
/* 시트 읽기/쓰기 도우미                                               */
/* ------------------------------------------------------------------ */

function getSpreadsheet_() {
  if (SPREADSHEET_ID) return SpreadsheetApp.openById(SPREADSHEET_ID);
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) throw new Error('SPREADSHEET_ID가 비어 있고 붙어 있는 스프레드시트도 없습니다.');
  return active;
}

function getSheet_(name, headers) {
  var ss = getSpreadsheet_();
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  var first = sh.getRange(1, 1, 1, headers.length).getValues()[0];
  if (!String(first[0] == null ? '' : first[0]).trim()) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function readHomework_() {
  var sh = getSheet_(HW_SHEET, HW_HEADERS);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, HW_HEADERS.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    var id = String(r[0] == null ? '' : r[0]).trim();
    if (!id) continue;
    var date = dateStr_(r[2]);
    out.push({
      id: id,
      weekStart: dateStr_(r[1]) || weekStartOf_(date),
      date: date,
      dayOfWeek: String(r[3] || dayOfWeekOf_(date)),
      academy: String(r[4] == null ? '' : r[4]).trim(),
      title: String(r[5] == null ? '' : r[5]).trim(),
      detail: String(r[6] == null ? '' : r[6]),
      done: parseBool_(r[7]),
      updatedAt: r[8] instanceof Date ? r[8].toISOString() : String(r[8] == null ? '' : r[8]),
      updatedBy: String(r[9] == null ? '' : r[9])
    });
  }
  return out;
}

function readAcademies_() {
  var sh = getSheet_(AC_SHEET, AC_HEADERS);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, AC_HEADERS.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    var id = String(r[0] == null ? '' : r[0]).trim();
    var name = String(r[1] == null ? '' : r[1]).trim();
    if (!id && !name) continue;
    out.push({
      id: id || ('ah-' + (i + 1)),
      name: name,
      color: String(r[2] || '#C9BDFF'),
      defaultDays: parseDays_(r[3]),
      icon: String(r[4] || '📚')
    });
  }
  return out;
}

function findRow_(sh, id) {
  if (!id) return 0;
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0] == null ? '' : ids[i][0]).trim() === String(id)) return i + 2;
  }
  return 0;
}

function hwToRow_(item) {
  return [item.id, item.weekStart, item.date, item.dayOfWeek, item.academy, item.title, item.detail, !!item.done, item.updatedAt, item.updatedBy];
}

/* ------------------------------------------------------------------ */
/* 값 정리 도우미                                                      */
/* ------------------------------------------------------------------ */

function pad2_(n) { return (n < 10 ? '0' : '') + n; }

/** 시트가 날짜를 Date 객체로 바꿔 놔도 'YYYY-MM-DD' 문자열로 되돌립니다. */
function dateStr_(v) {
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) {
    return v.getFullYear() + '-' + pad2_(v.getMonth() + 1) + '-' + pad2_(v.getDate());
  }
  var s = String(v).trim();
  var m = s.match(/^(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})/);
  if (m) return m[1] + '-' + pad2_(Number(m[2])) + '-' + pad2_(Number(m[3]));
  return s;
}

function ymdParts_(ds) {
  var m = String(ds || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** 그 날짜가 속한 주의 월요일 */
function weekStartOf_(ds) {
  var p = ymdParts_(ds);
  if (!p) return '';
  var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  var diff = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - diff);
  return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1) + '-' + pad2_(d.getUTCDate());
}

/** '월'~'일' */
function dayOfWeekOf_(ds) {
  var p = ymdParts_(ds);
  if (!p) return '';
  return DAY_KR[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()];
}

function parseBool_(v) {
  if (v === true) return true;
  if (v === false || v === null || v === undefined || v === '') return false;
  if (typeof v === 'number') return v !== 0;
  var s = String(v).trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes' || s === 'y' || s === 'o' || s === '완료' || s === 'done' || s === '✓';
}

/** '월,수,금' 또는 ['월','수','금'] → ['월','수','금'] */
function parseDays_(v) {
  if (Array.isArray(v)) v = v.join(',');
  var out = [];
  var parts = String(v == null ? '' : v).split(/[\s,，·\/|]+/);
  for (var i = 0; i < parts.length; i++) {
    var tok = parts[i].trim().replace(/요일$/, '');
    if (!tok) continue;
    var ch = tok.charAt(0);
    if (DAY_KR.indexOf(ch) >= 0 && out.indexOf(ch) < 0) out.push(ch);
  }
  return out;
}

function jsonOut_(obj, callback) {
  var json = JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  var cb = typeof callback === 'string' && /^[A-Za-z_$][\w$]*$/.test(callback) ? callback : '';
  if (cb) {
    return ContentService.createTextOutput(cb + '(' + json + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------------------------------------------ */
/* 편의 함수: 브라우저 주소창에서 바로 호출해 보기                      */
/* ------------------------------------------------------------------ */

/** 배포 후 브라우저 주소창에 <웹앱 URL>?action=ping 을 붙여 열면 연결을 확인할 수 있어요. */
function testPing() {
  return listAll_();
}
