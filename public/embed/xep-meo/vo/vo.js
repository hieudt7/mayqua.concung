// Lớp vỏ của Catmino chạy TRONG khung web, nạp trước mã game (cong-cu/lay-noi-dung.py tự chèn vào index.html).
// Hai việc:
//  1. Giữ tiến độ: game lưu ở localStorage khoá `catmino-save`. iOS có thể xoá localStorage của khung web khi máy
//     thiếu chỗ, nên mỗi lần game ghi, vỏ chép thêm một bản vào kho lưu trữ gốc của máy (Capacitor Preferences:
//     UserDefaults trên iOS, SharedPreferences trên Android). Mở game mà localStorage trống còn kho gốc có bản sao
//     thì vỏ trả lại rồi nạp lại trang một lần.
//  2. Cập nhật nội dung không qua kho: hỏi catmino.meocam.vn có bản nội dung mới hơn không (latest.json), bản đó
//     hợp với vỏ đang cài không (vo_toi_thieu ≤ số bản dựng của vỏ), tải ngầm những tệp đã đổi (mỗi tệp kiểm mã băm
//     sha256), lần mở sau dùng bản mới. Bản mới không báo "đã chạy" trong 10 giây thì thư viện quay về bản trước.
// Không có Capacitor (mở trong trình duyệt) thì vỏ không làm gì.
(function (goc) {
  'use strict';

  var KHOA_LUU = 'catmino-save';
  var KHOA_SAO = 'catmino-save-saoluu';
  var KHOA_DA_NAP_LAI = 'catmino-vo-da-nap-lai';
  var KHOA_CHO = 'catmino-vo-cho-ban';
  var KENH = 'd17a017a28f0ff59';
  var CAC_TRANG = ['https://catmino.meocam.vn'];
  var MA_BAM = /^[0-9a-f]{64}$/;
  var CHO_GHI_MS = 800;
  var CHO_HOI_MS = 4000;

  var thuMucCua = function (trang) { return trang + '/app-update/' + KENH + '/'; };
  var bao = function (viec, loi) { try { console.warn('[vo] ' + viec, loi && loi.message ? loi.message : loi); } catch (e) { /* bỏ */ } };

  /** Một tệp trong danh sách tải: đường tương đối an toàn, mã băm đúng dạng, đường tải trỏ đúng thư mục của mình. */
  function laTepHopLe(m, thuMuc) {
    return Boolean(m) && typeof m.file_name === 'string' && m.file_name.length > 0
      && m.file_name.charAt(0) !== '/' && m.file_name.split('/').indexOf('..') === -1
      && typeof m.file_hash === 'string' && MA_BAM.test(m.file_hash)
      && m.download_url === thuMuc + 'f/' + m.file_hash;
  }

  /** Lời mời cập nhật dùng được: mới hơn bản đang chạy, vỏ đủ mới, có index.html, mọi tệp hợp lệ. */
  function laLoiMoiDung(loiMoi, banHienTai, banVo, thuMuc) {
    return Boolean(loiMoi) && Number.isInteger(loiMoi.ban) && loiMoi.ban > banHienTai
      && Number.isInteger(loiMoi.vo_toi_thieu) && loiMoi.vo_toi_thieu <= banVo
      && Array.isArray(loiMoi.manifest) && loiMoi.manifest.length > 0
      && loiMoi.manifest.some(function (m) { return m && m.file_name === 'index.html'; })
      && loiMoi.manifest.every(function (m) { return laTepHopLe(m, thuMuc); });
  }

  /** Quyết định lúc mở game: cần trả bản sao lưu về localStorage không. */
  function canTraLai(tuMay, tuSaoLuu) {
    return (tuMay === null || tuMay === '') && typeof tuSaoLuu === 'string' && tuSaoLuu.length > 0;
  }

  function taoVo(moiTruong) {
    var cap = moiTruong.Capacitor;
    var plugins = (cap && cap.Plugins) || {};
    var luu = moiTruong.localStorage;
    var ss = moiTruong.sessionStorage;
    var kho = plugins.Preferences;
    var tv = plugins.CapacitorUpdater;
    var ungDung = plugins.App;
    var henGhi = null;

    function ghiSaoLuu() {
      henGhi = null;
      var giaTri = luu.getItem(KHOA_LUU);
      if (!kho || giaTri === null || giaTri === '') return Promise.resolve('trong');
      return kho.set({ key: KHOA_SAO, value: giaTri }).then(function () { return 'da-ghi'; }, function (loi) {
        bao('không ghi được bản sao lưu', loi);
        return 'loi';
      });
    }

    function henGhiSaoLuu() {
      if (henGhi !== null) moiTruong.clearTimeout(henGhi);
      henGhi = moiTruong.setTimeout(ghiSaoLuu, CHO_GHI_MS);
    }

    /** Bọc localStorage.setItem: game ghi khoá tiến độ thì hẹn chép sang kho gốc. */
    function bocGhi() {
      var proto = Object.getPrototypeOf(luu);
      var goc2 = proto.setItem;
      proto.setItem = function (khoa, giaTri) {
        goc2.call(this, khoa, giaTri);
        if (this === luu && khoa === KHOA_LUU) henGhiSaoLuu();
      };
    }

    function traLaiNeuMat() {
      if (!kho) return Promise.resolve('khong-co-kho');
      return kho.get({ key: KHOA_SAO }).then(function (r) {
        var saoLuu = r && typeof r.value === 'string' ? r.value : null;
        if (!canTraLai(luu.getItem(KHOA_LUU), saoLuu)) return ghiSaoLuu().then(function () { return 'giu-nguyen'; });
        if (ss.getItem(KHOA_DA_NAP_LAI) === '1') return 'da-thu';
        luu.setItem(KHOA_LUU, saoLuu);
        ss.setItem(KHOA_DA_NAP_LAI, '1');
        moiTruong.location.reload();
        return 'da-tra-lai';
      }, function (loi) {
        bao('không đọc được bản sao lưu', loi);
        return 'loi';
      });
    }

    function banNoiDungDangChay() {
      return moiTruong.fetch('version.json', { cache: 'no-store' }).then(function (tl) { return tl.json(); })
        .then(function (v) { return Number.isInteger(v.ban) ? v.ban : 0; }, function () { return 0; });
    }

    function banVoDangCai() {
      if (!ungDung) return Promise.resolve(0);
      return ungDung.getInfo().then(function (i) { return parseInt(i.build, 10) || 0; }, function () { return 0; });
    }

    function hoiNoiPhat() {
      var i = 0;
      function thu() {
        if (i >= CAC_TRANG.length) return Promise.resolve(null);
        var thuMuc = thuMucCua(CAC_TRANG[i++]);
        return moiTruong.fetch(thuMuc + 'latest.json', { cache: 'no-store' }).then(function (tl) {
          if (!tl.ok) return thu();
          return tl.json().then(function (loiMoi) { return { thuMuc: thuMuc, loiMoi: loiMoi }; });
        }, function (loi) { bao('không hỏi được ' + thuMuc, loi); return thu(); });
      }
      return thu();
    }

    /** Tìm và tải bản nội dung mới. Không bao giờ ném lỗi. Trả về chuyện đã xảy ra. */
    function timCapNhat() {
      if (!tv) return Promise.resolve('khong-phai-app');
      return Promise.all([banNoiDungDangChay(), banVoDangCai(), hoiNoiPhat()]).then(function (kq) {
        var hoi = kq[2];
        if (!hoi) return 'khong-hoi-duoc';
        if (!laLoiMoiDung(hoi.loiMoi, kq[0], kq[1], hoi.thuMuc)) return 'da-moi-nhat';
        if (luu.getItem(KHOA_CHO) === String(hoi.loiMoi.ban)) return 'cho-mo-lai';
        return tv.download({ url: hoi.thuMuc + 'latest.json', version: String(hoi.loiMoi.ban), manifest: hoi.loiMoi.manifest })
          .then(function (bo) { return tv.next({ id: bo.id }); })
          .then(function () { luu.setItem(KHOA_CHO, String(hoi.loiMoi.ban)); return 'da-tai'; });
      }).catch(function (loi) { bao('không kiểm được bản mới', loi); return 'loi'; });
    }

    function batDau() {
      if (tv) tv.notifyAppReady().catch(function (loi) { bao('không báo được vỏ là đã chạy', loi); });
      bocGhi();
      moiTruong.document.addEventListener('visibilitychange', function () {
        if (moiTruong.document.visibilityState === 'hidden') ghiSaoLuu();
      });
      moiTruong.addEventListener('pagehide', function () { ghiSaoLuu(); });
      var xong = traLaiNeuMat();
      moiTruong.setTimeout(timCapNhat, CHO_HOI_MS);
      return xong;
    }

    return { batDau: batDau, ghiSaoLuu: ghiSaoLuu, traLaiNeuMat: traLaiNeuMat, timCapNhat: timCapNhat };
  }

  goc.CatminoVo = { taoVo: taoVo, laLoiMoiDung: laLoiMoiDung, laTepHopLe: laTepHopLe, canTraLai: canTraLai, KENH: KENH, CAC_TRANG: CAC_TRANG, thuMucCua: thuMucCua };
  if (goc.Capacitor && goc.Capacitor.isNativePlatform && goc.Capacitor.isNativePlatform()) {
    try { taoVo(goc).batDau(); } catch (loi) { bao('vỏ không khởi động được', loi); }
  }
})(typeof window !== 'undefined' ? window : globalThis);
