// ================================================================
//  api-shim.js — จำลอง google.script.run ให้ทำงานนอก Apps Script ได้
//  ใช้ตอนโฮสต์หน้าเว็บนี้แยกจาก Apps Script (เช่น GitHub Pages)
//  โค้ดฝั่ง client เดิม (google.script.run.withSuccessHandler(...)...)
//  ไม่ต้องแก้อะไรเลยแม้แต่บรรทัดเดียว — ตัวนี้แทนที่กลไกเบื้องหลังให้เท่านั้น
// ================================================================
(function () {
  'use strict';

  // ลิงก์ deploy ของ Apps Script เดิม (ตัวเดียวกับที่ระบบเดิมใช้อยู่ ไม่ต้อง deploy ใหม่)
  var API_URL = 'https://script.google.com/macros/s/AKfycbwBwuhglKgtmZjU_PqUhRKoJqLRs0ewq6evL78fhoEIO_2QfbXHL0roFdNRAtx_S2SG6Q/exec';

  function callApi(fnName, args, successHandler, failureHandler) {
    fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: fnName, args: args })
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (result) {
        if (successHandler) successHandler(result);
      })
      .catch(function (err) {
        if (failureHandler) failureHandler({ message: String((err && err.message) || err) });
        else if (typeof console !== 'undefined') console.error('[api-shim]', fnName, err);
      });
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
          callApi(prop, args, successHandler, failureHandler);
        };
      }
    });
  }

  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = createRunner(null, null);
})();
