// ================================================================
//  api-shim.js — จำลอง google.script.run ให้ทำงานนอก Apps Script ได้
//  ใช้ตอนโฮสต์หน้าเว็บนี้แยกจาก Apps Script (เช่น GitHub Pages)
//  โค้ดฝั่ง client เดิม (google.script.run.withSuccessHandler(...)...)
//  ไม่ต้องแก้อะไรเลยแม้แต่บรรทัดเดียว — ตัวนี้แทนที่กลไกเบื้องหลังให้เท่านั้น
//
//  เพิ่มจากเวอร์ชันแรก:
//  - แคชผลลัพธ์ของฟังก์ชันอ่านข้อมูลอย่างเดียว (ไม่ใช่ login/save/delete) ไว้สั้นๆ
//    ฝั่ง browser เอง เพื่อให้สลับแท็บ/กลับมาหน้าเดิมไม่ต้องรอ network ทุกครั้ง
//  - รวมคำขอซ้ำที่ยิงพร้อมกัน (dedupe) ไม่ให้ยิงซ้ำโดยไม่จำเป็น
//  - แถบโหลดด้านบนจอ ให้เห็นว่ากำลังทำงานอยู่ (ไม่รู้สึกว่าเว็บค้าง)
// ================================================================
(function () {
  'use strict';

  // ลิงก์ deploy ของ Apps Script เดิม (ตัวเดียวกับที่ระบบเดิมใช้อยู่ ไม่ต้อง deploy ใหม่)
  var API_URL = 'https://script.google.com/macros/s/AKfycbwBwuhglKgtmZjU_PqUhRKoJqLRs0ewq6evL78fhoEIO_2QfbXHL0roFdNRAtx_S2SG6Q/exec';

  // ฟังก์ชันอ่านข้อมูลอย่างเดียว (ไม่แก้ไขอะไร) ที่ปลอดภัยจะแคชไว้สั้นๆ — ห้ามใส่ login/save/delete/upload
  var CACHEABLE = {
    getEvents: 15000, getCoopCompanies: 15000, getMyData: 8000,
    getCommunityPosts: 10000, getCommunityReplies: 8000, getSkillProfile: 8000,
    getMyCoopApplications: 8000, getEventRegistrations: 8000, getCoopDocSteps: 6000,
    getStudentNotifications: 5000, getTeachersForBooking: 20000,
    getTeacherAvailableMonth: 8000, getTeacherMonthCalendar: 6000,
    getMyAppointments: 8000, adminGetMyAppointments: 6000,
    adminGetAll: 8000, adminGetTeacherList: 15000, adminGetCoopCompanies: 10000,
    adminGetCoopTeachers: 15000, adminGetAllCoopApplications: 8000,
    adminGetRecentActivity: 4000, adminGetEventStats: 8000, adminGetStudentFull: 20000
  };

  var _cache = {};      // key -> {t, data}
  var _inflight = {};   // key -> promise
  var _pending = 0;

  function showLoadingBar() {
    _pending++;
    var bar = document.getElementById('__apiLoadingBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = '__apiLoadingBar';
      bar.style.cssText = 'position:fixed;top:0;left:0;height:3px;width:0%;z-index:99999;' +
        'background:linear-gradient(90deg,#22c55e,#0f9d58);transition:width .25s ease,opacity .3s ease;opacity:0';
      document.body.appendChild(bar);
    }
    bar.style.opacity = '1';
    bar.style.width = '75%';
  }
  function hideLoadingBar() {
    _pending = Math.max(0, _pending - 1);
    if (_pending > 0) return;
    var bar = document.getElementById('__apiLoadingBar');
    if (!bar) return;
    bar.style.width = '100%';
    setTimeout(function () {
      if (_pending > 0) return;
      bar.style.opacity = '0';
      setTimeout(function () { bar.style.width = '0%'; }, 300);
    }, 150);
  }

  function cacheKey(fnName, args) { return fnName + ':' + JSON.stringify(args); }

  // เรียกจริงผ่านเครือข่าย (ไม่แคช) — คืน Promise เสมอ
  function fetchApi(fnName, args) {
    return fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: fnName, args: args })
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      });
  }

  function callApi(fnName, args, successHandler, failureHandler) {
    var ttl = CACHEABLE[fnName];
    var key = ttl ? cacheKey(fnName, args) : null;

    if (key) {
      var hit = _cache[key];
      if (hit && (Date.now() - hit.t) < ttl) {
        // เจอในแคช — ตอบกลับทันทีแบบ async (ไม่บล็อก call stack) ไม่ยิง network เลย
        Promise.resolve().then(function () { if (successHandler) successHandler(hit.data); });
        return;
      }
      if (_inflight[key]) {
        // มีคำขอเดียวกันกำลังวิ่งอยู่แล้ว — ต่อคิวรอผลเดียวกัน ไม่ยิงซ้ำ
        _inflight[key].then(
          function (data) { if (successHandler) successHandler(data); },
          function (err) { if (failureHandler) failureHandler({ message: String((err && err.message) || err) }); }
        );
        return;
      }
    }

    showLoadingBar();
    var p = fetchApi(fnName, args).finally(hideLoadingBar);
    if (key) _inflight[key] = p;

    p.then(function (data) {
      if (key) { _cache[key] = { t: Date.now(), data: data }; delete _inflight[key]; }
      if (successHandler) successHandler(data);
    }).catch(function (err) {
      if (key) delete _inflight[key];
      if (failureHandler) failureHandler({ message: String((err && err.message) || err) });
      else if (typeof console !== 'undefined') console.error('[api-shim]', fnName, err);
    });
  }

  // เขียนข้อมูล (save/delete/login/upload ฯลฯ) ต้องล้างแคชที่เกี่ยวข้องเสมอ กันเห็นข้อมูลเก่าค้าง
  // ใช้วิธีง่ายและปลอดภัยที่สุด: ล้างแคชทั้งหมดทุกครั้งที่เรียกฟังก์ชันที่ไม่อยู่ใน CACHEABLE
  function clearCacheIfWrite(fnName) {
    if (!CACHEABLE[fnName]) { _cache = {}; }
  }

  // สร้าง "runner" ที่รองรับ .withSuccessHandler().withFailureHandler().someFunction(args)
  // เช่นเดียวกับ google.script.run ของจริงทุกประการ (เรียกสลับลำดับ withSuccess/withFailure ได้ด้วย)
  function createRunner(successHandler, failureHandler) {
    var base = {
      withSuccessHandler: function (cb) { return createRunner(cb, failureHandler); },
      withFailureHandler: function (cb) { return createRunner(successHandler, cb); }
    };
    return new Proxy(base, {
      get: function (target, prop) {
        if (prop in target) return target[prop];
        if (typeof prop !== 'string') return undefined;
        return function () {
          var args = Array.prototype.slice.call(arguments);
          clearCacheIfWrite(prop);
          callApi(prop, args, successHandler, failureHandler);
        };
      }
    });
  }

  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = createRunner(null, null);
})();
