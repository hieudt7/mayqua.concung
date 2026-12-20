// window.CatminoShell: khả năng hệ điều hành cho phần nuôi mèo ảo (giao ước với máy Windows, 19/11/2026).
// Mọi hàm trả Promise, không ném lỗi. Hàm nào thiếu thư viện thì không khai (game tự ẩn nút).
//   remind({id, title, body, at}) → true|false   đặt MỘT thông báo cục bộ lúc `at` (ms epoch), thay thông báo cũ cùng id;
//                                                 lần đầu xin quyền, người chơi từ chối thì false
//   remindOff(id)                 → true|false   huỷ thông báo có id đó
//   sharePng({base64, name, text}) → true|false  ảnh PNG base64 (không tiền tố data:) → bảng chia sẻ của máy (có Lưu ảnh)
// Thông báo dùng @capacitor/local-notifications (Android: thông báo thường, không cần báo thức chính xác).
// Chia sẻ: ghi ảnh vào thư mục đệm của app (@capacitor/filesystem, không xin quyền bộ nhớ) rồi @capacitor/share.
(function (goc) {
  'use strict';

  var MA_HOP_LE = /^[A-Za-z0-9._-]{1,64}$/;
  var TEN_TEP_HOP_LE = /^[A-Za-z0-9._-]{1,80}\.png$/;
  var BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
  var CHU_TOI_DA = 240;
  var ANH_TOI_DA_KY_TU = 30 * 1024 * 1024;   // ~22 MB ảnh: đủ cho ảnh chụp màn hình cỡ lớn
  var KENH_ANDROID = 'nhac-nhe';
  var THU_MUC_ANH = 'chia-se';

  function bao(viec, loi) { try { console.warn('[he-thong] ' + viec, loi && loi.message ? loi.message : loi); } catch (e) { /* bỏ */ } }

  /** Mã chuỗi của game → số nguyên dương 31 bit (thông báo cục bộ cần id số). Cùng chuỗi luôn ra cùng số. */
  function maSo(chuoi) {
    var h = 0;
    for (var i = 0; i < chuoi.length; i++) h = (Math.imul(h, 31) + chuoi.charCodeAt(i)) | 0;
    return (h & 0x7fffffff) || 1;
  }

  function chu(x) { return typeof x === 'string' ? x.slice(0, CHU_TOI_DA) : ''; }

  function taoHeThong(moiTruong) {
    var p = (moiTruong.Capacitor && moiTruong.Capacitor.Plugins) || {};
    var tb = p.LocalNotifications;
    var tep = p.Filesystem;
    var chiaSe = p.Share;
    var laAndroid = moiTruong.Capacitor && moiTruong.Capacitor.getPlatform && moiTruong.Capacitor.getPlatform() === 'android';
    var daTaoKenh = null;
    var ra = {};

    function coQuyen() {
      return tb.checkPermissions().then(function (q) {
        if (q.display === 'granted') return true;
        if (q.display === 'denied') return false;
        return tb.requestPermissions().then(function (q2) { return q2.display === 'granted'; });
      });
    }

    function kenh() {
      if (!laAndroid || typeof tb.createChannel !== 'function') return Promise.resolve();
      daTaoKenh = daTaoKenh || tb.createChannel({ id: KENH_ANDROID, name: 'Catmino', importance: 3, visibility: 1 })
        .catch(function (loi) { bao('không tạo được kênh thông báo', loi); });
      return daTaoKenh;
    }

    if (tb) {
      ra.remind = function (o) {
        var dl = o || {};
        if (!MA_HOP_LE.test(String(dl.id)) || !Number.isFinite(dl.at) || dl.at <= Date.now() || !chu(dl.title)) return Promise.resolve(false);
        var id = maSo(String(dl.id));
        return coQuyen().then(function (duoc) {
          if (!duoc) return false;
          return kenh().then(function () { return tb.cancel({ notifications: [{ id: id }] }).catch(function () { /* chưa có thì thôi */ }); })
            .then(function () {
              return tb.schedule({ notifications: [{
                id: id, title: chu(dl.title), body: chu(dl.body), schedule: { at: new Date(dl.at), allowWhileIdle: false },
                channelId: laAndroid ? KENH_ANDROID : undefined,
              }] });
            }).then(function () { return true; });
        }).catch(function (loi) { bao('không đặt được nhắc', loi); return false; });
      };
      ra.remindOff = function (id) {
        if (!MA_HOP_LE.test(String(id))) return Promise.resolve(false);
        return tb.cancel({ notifications: [{ id: maSo(String(id)) }] }).then(function () { return true; }, function (loi) { bao('không huỷ được nhắc', loi); return false; });
      };
    }

    if (tep && chiaSe) {
      ra.sharePng = function (o) {
        var dl = o || {};
        var b64 = typeof dl.base64 === 'string' ? dl.base64.replace(/\s+/g, '') : '';
        var ten = TEN_TEP_HOP_LE.test(String(dl.name)) ? dl.name : 'catmino.png';
        if (!b64 || b64.length > ANH_TOI_DA_KY_TU || !BASE64.test(b64)) return Promise.resolve(false);
        return tep.writeFile({ path: THU_MUC_ANH + '/' + ten, data: b64, directory: 'CACHE', recursive: true })
          .then(function (kq) { return chiaSe.share({ text: chu(dl.text) || undefined, files: [kq.uri] }); })
          .then(function () { return true; }, function (loi) {
            if (/cancel/i.test(String((loi && loi.message) || loi))) return false;   // người chơi đóng bảng chia sẻ
            bao('không chia sẻ được ảnh', loi);
            return false;
          });
      };
    }
    return ra;
  }

  goc.CatminoShellNoi = { taoHeThong: taoHeThong, maSo: maSo };
  if (goc.Capacitor && goc.Capacitor.isNativePlatform && goc.Capacitor.isNativePlatform()) {
    try { goc.CatminoShell = Object.freeze(taoHeThong(goc)); } catch (loi) { bao('không khởi tạo được', loi); }
  }
})(typeof window !== 'undefined' ? window : globalThis);
