// window.CatminoAds: quảng cáo chen giữa (interstitial) cho Catmino, ĐỂ NGỎ (anh Kiên 19/11/2026: "để ngỏ việc quảng cáo
// chen giữa khi chơi xong màn hoặc mở đầu"). Thư viện AdMob nằm sẵn trong vỏ nhưng TẮT: không khởi động, không hỏi đồng
// ý, không xin quảng cáo, cho tới khi máy chủ nội dung bật (<kênh>/cau-hinh.json). Bật về sau không cần ra vỏ mới.
//
// Trước khi bật phải: tạo đơn vị quảng cáo chen giữa trong AdMob, ghi mã vào cau-hinh.json, sửa khai báo "Có quảng cáo"
// trên Google Play và nhãn quyền riêng tư App Store, cập nhật trang chính sách (web/privacy.html).
//
// cau-hinh.json (mọi trường tuỳ chọn, thiếu là tắt):
//   {"quang_cao": {"bat": true, "android": "ca-app-pub-.../...", "ios": "ca-app-pub-.../...",
//                  "luc_mo": false, "sau_moi_man": 3, "cach_toi_thieu_giay": 120}}
// Giao diện game, mọi hàm trả Promise, không bao giờ ném lỗi:
//   CatminoAds.moment(cho)  cho = 'level-end' | 'launch' → {shown: boolean}
//     Vỏ tự quyết có chiếu không: đã bật, đúng chỗ, đủ số màn, đủ giãn cách, người chơi CHƯA mua gói nào.
(function (goc) {
  'use strict';

  var KHOA_CAU_HINH = 'catmino-vo-cau-hinh';
  var KHOA_SO_HUU = 'catmino-vo-so-huu';
  var CHO_CAU_HINH_MS = 3000;
  var MA_QC = /^ca-app-pub-\d{16}\/\d{6,12}$/;
  var SAU_MOI_MAN_MAC_DINH = 3;
  var CACH_TOI_THIEU_MAC_DINH_GIAY = 120;
  var TAT = { bat: false };

  function bao(viec, loi) { try { console.warn('[quang-cao] ' + viec, loi && loi.message ? loi.message : loi); } catch (e) { /* bỏ */ } }

  /** Đọc phần quang_cao của cấu hình, trả bản đã kiểm (thiếu, sai thì tắt). */
  function chuanHoa(ch, laIos) {
    var q = ch && ch.quang_cao;
    if (!q || q.bat !== true) return TAT;
    var ma = laIos ? q.ios : q.android;
    if (typeof ma !== 'string' || !MA_QC.test(ma)) return TAT;
    var soMan = Number.isInteger(q.sau_moi_man) && q.sau_moi_man > 0 ? q.sau_moi_man : SAU_MOI_MAN_MAC_DINH;
    var cach = Number.isFinite(q.cach_toi_thieu_giay) && q.cach_toi_thieu_giay >= 0 ? q.cach_toi_thieu_giay : CACH_TOI_THIEU_MAC_DINH_GIAY;
    return { bat: true, ma: ma, lucMo: q.luc_mo === true, sauMoiMan: soMan, cachMs: cach * 1000 };
  }

  /** Có chiếu ở thời điểm này không. trangThai: {soManTuLanTruoc, lanTruocMs, nayMs, daMua}. */
  function nenChieu(cfg, cho, tt) {
    if (!cfg.bat || tt.daMua) return false;
    if (tt.nayMs - tt.lanTruocMs < cfg.cachMs) return false;
    if (cho === 'launch') return cfg.lucMo;
    if (cho === 'level-end') return tt.soManTuLanTruoc >= cfg.sauMoiMan;
    return false;
  }

  function taoQuangCao(moiTruong) {
    var cap = moiTruong.Capacitor;
    var tv = cap && cap.Plugins && cap.Plugins.AdMob;
    var luu = moiTruong.localStorage;
    var laIos = cap && cap.getPlatform && cap.getPlatform() === 'ios';
    var vo = moiTruong.CatminoVo;
    var cfg = null;
    var viecCauHinh = null;
    var viecKhoiDong = null;
    var soMan = 0;
    var lanTruoc = 0;
    var dangChieu = false;

    function docJson(k) { try { return JSON.parse(luu.getItem(k)); } catch (e) { return null; } }
    function daMuaGoiNao() { var s = docJson(KHOA_SO_HUU); return Array.isArray(s) && s.length > 0; }

    function layCauHinh() {
      if (viecCauHinh) return viecCauHinh;
      var daLuu = chuanHoa(docJson(KHOA_CAU_HINH), laIos);
      if (!vo || !moiTruong.fetch) return (viecCauHinh = Promise.resolve((cfg = daLuu)));
      var url = vo.thuMucCua(vo.CAC_TRANG[0]) + 'cau-hinh.json';
      var het = new Promise(function (r) { moiTruong.setTimeout(function () { r(undefined); }, CHO_CAU_HINH_MS); });
      var hoi = moiTruong.fetch(url, { cache: 'no-store' }).then(function (tl) { return tl.ok ? tl.json() : null; }, function () { return undefined; });
      viecCauHinh = Promise.race([hoi, het]).then(function (ch) {
        if (ch === undefined) return (cfg = daLuu);     // không hỏi được: giữ cấu hình đã lưu
        try { luu.setItem(KHOA_CAU_HINH, JSON.stringify(ch || {})); } catch (e) { bao('không lưu được cấu hình', e); }
        return (cfg = chuanHoa(ch, laIos));             // máy chủ trả 404 / rỗng: tắt
      });
      return viecCauHinh;
    }

    /** Chỉ khi đã bật: hỏi đồng ý (UMP, GDPR) rồi khởi động AdMob. Một lần mỗi lần mở game. */
    function khoiDong() {
      if (viecKhoiDong) return viecKhoiDong;
      viecKhoiDong = Promise.resolve().then(function () { return tv.requestConsentInfo(); }).then(function (tt) {
        if (tt.status === 'REQUIRED' && tt.isConsentFormAvailable) return tv.showConsentForm();
        return tt;
      }).then(function (tt) {
        if (!tt.canRequestAds) return false;
        return tv.initialize({ initializeForTesting: false }).then(function () { return true; });
      }).catch(function (loi) { bao('khởi động lỗi', loi); viecKhoiDong = null; return false; });
      return viecKhoiDong;
    }

    function chieu(ma) {
      return tv.prepareInterstitial({ adId: ma }).then(function () { return tv.showInterstitial(); })
        .then(function () { return true; }, function (loi) { bao('không chiếu được', loi); return false; });
    }

    function moment(cho) {
      if (cho === 'level-end') soMan += 1;
      if (!tv || dangChieu) return Promise.resolve({ shown: false });
      return layCauHinh().then(function (c) {
        var tt = { soManTuLanTruoc: soMan, lanTruocMs: lanTruoc, nayMs: Date.now(), daMua: daMuaGoiNao() };
        if (!nenChieu(c, cho, tt)) return { shown: false };
        dangChieu = true;
        return khoiDong().then(function (duoc) { return duoc ? chieu(c.ma) : false; }).then(function (daChieu) {
          if (daChieu) { soMan = 0; lanTruoc = Date.now(); }
          return { shown: daChieu };
        });
      }).catch(function (loi) { bao('lỗi', loi); return { shown: false }; })
        .then(function (kq) { dangChieu = false; return kq; });
    }

    return { moment: moment };
  }

  goc.CatminoAdsNoi = { taoQuangCao: taoQuangCao, chuanHoa: chuanHoa, nenChieu: nenChieu };
  if (goc.Capacitor && goc.Capacitor.isNativePlatform && goc.Capacitor.isNativePlatform()) {
    try { goc.CatminoAds = Object.freeze(taoQuangCao(goc)); } catch (loi) { bao('không khởi tạo được', loi); }
  }
})(typeof window !== 'undefined' ? window : globalThis);
