// ================================================================
//  form-draft.js — กันข้อมูลที่กรอกในฟอร์มหาย (reload/ปิดแท็บ/เน็ตหลุดกลางคัน)
//  เก็บลง sessionStorage อัตโนมัติ แล้วเติมกลับให้เมื่อเปิดฟอร์มเดิมอีกครั้ง
//  ไม่บันทึกช่อง password ใดๆ ทั้งสิ้น
// ================================================================
(function () {
  'use strict';

  function collect(ids) {
    var data = {};
    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.type !== 'password' && el.type !== 'file' && el.type !== 'hidden') data[id] = el.value;
    });
    return data;
  }

  window.FormDraft = {
    // เติมค่าที่เคยกรอกไว้กลับเข้าฟอร์ม (เฉพาะช่องที่ตอนนี้ยังว่างอยู่ ไม่ทับข้อมูลจริงที่โหลดมาแล้ว)
    restore: function (storageKey, ids) {
      try {
        var saved = sessionStorage.getItem('draft:' + storageKey);
        if (!saved) return false;
        var data = JSON.parse(saved);
        var any = false;
        ids.forEach(function (id) {
          var el = document.getElementById(id);
          if (el && data[id] && !el.value) { el.value = data[id]; any = true; }
        });
        return any;
      } catch (e) { return false; }
    },
    // เริ่มเฝ้าดูการพิมพ์ในฟอร์ม แล้วบันทึกอัตโนมัติ (หน่วงเวลาเล็กน้อยกันเขียนถี่เกินไป)
    watch: function (storageKey, ids) {
      var timer = null;
      ids.forEach(function (id) {
        var el = document.getElementById(id);
        if (!el || el._draftBound) return;
        el._draftBound = true;
        el.addEventListener('input', function () {
          clearTimeout(timer);
          timer = setTimeout(function () {
            try { sessionStorage.setItem('draft:' + storageKey, JSON.stringify(collect(ids))); } catch (e) {}
          }, 350);
        });
      });
    },
    clear: function (storageKey) {
      try { sessionStorage.removeItem('draft:' + storageKey); } catch (e) {}
    }
  };
})();
