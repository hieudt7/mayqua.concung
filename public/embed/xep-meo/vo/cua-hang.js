// window.CatminoStore: mua trong ứng dụng cho game Catmino (anh Kiên chốt 19/11/2026: tải miễn phí, "Bản đầy đủ"
// mua một lần mở 10 phòng còn lại; về sau có thêm gói phòng, gói trang trí). Nạp TRƯỚC mã game.
// Giao diện game dùng (giao ước với máy Windows, PHAT-HANH.md mục "Mua trong ứng dụng"), mọi hàm trả Promise:
//   products() → [{id:'full', price:'79.000 ₫'}]     id là mã trong game; price là chuỗi giá kho đã bản địa hoá
//   owned()    → ['full'] | []                         mã đang sở hữu theo kho; KHÔNG đọc được kho thì Promise bị từ chối
//                                                      (game giữ quyền đã lưu trong catmino-save.own; [] chỉ khi chắc chắn không có)
//   buy(id)    → {ok:true} | {ok:false,cancelled:true} | {ok:false,error:'...'}
//   restore()  → như owned() nhưng gọi khôi phục giao dịch của kho trước
// Mã trong game → mã trên kho đọc từ máy chủ nội dung (<kênh>/san-pham.json: {"full":"catmino_full",...}), có bản
// mặc định trong vỏ, nên thêm gói mới không phải ra vỏ mới. Thư viện: @capgo/native-purchases (StoreKit 2, Play Billing),
// cùng nếp Boba (MeoPhaTiem/src/mua-hang.js). Không có thư viện (mở trên trình duyệt) thì không tạo CatminoStore.
(function (goc) {
  'use strict';

  var MAC_DINH = { full: 'catmino_full' };
  var KHOA_ANH_XA = 'catmino-vo-san-pham';
  var KHOA_SO_HUU = 'catmino-vo-so-huu';
  var MA_HOP_LE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
  var CHO_ANH_XA_MS = 3000;

  function bao(viec, loi) { try { console.warn('[cua-hang] ' + viec, loi && loi.message ? loi.message : loi); } catch (e) { /* bỏ */ } }

  /** Bảng ánh xạ hợp lệ: đối tượng phẳng, khoá và giá trị đều là mã an toàn. */
  function laAnhXaHopLe(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
    var khoa = Object.keys(x);
    return khoa.length > 0 && khoa.every(function (k) { return MA_HOP_LE.test(k) && typeof x[k] === 'string' && MA_HOP_LE.test(x[k]); });
  }

  /** Giao dịch còn hiệu lực. Google: purchaseState "1". App Store (StoreKit 2) không có purchaseState: chỉ cần chưa hoàn tiền. */
  function laGiaoDichDung(m, laIos) {
    return Boolean(m) && !m.revocationDate && m.isActive !== false && (laIos || String(m.purchaseState) === '1');
  }

  function taoCuaHang(moiTruong) {
    var cap = moiTruong.Capacitor;
    var tv = cap && cap.Plugins && cap.Plugins.NativePurchases;
    if (!tv) return null;
    var luu = moiTruong.localStorage;
    var laIos = cap.getPlatform && cap.getPlatform() === 'ios';
    var vo = moiTruong.CatminoVo;
    var anhXa = docAnhXaDaLuu();
    var daTaiAnhXa = null;
    var dangMua = false;

    function docJson(khoa) { try { return JSON.parse(luu.getItem(khoa)); } catch (e) { return null; } }
    function ghiJson(khoa, v) { try { luu.setItem(khoa, JSON.stringify(v)); } catch (e) { bao('không lưu được ' + khoa, e); } }
    function docAnhXaDaLuu() { var x = docJson(KHOA_ANH_XA); return laAnhXaHopLe(x) ? Object.assign({}, MAC_DINH, x) : Object.assign({}, MAC_DINH); }

    /** Hỏi máy chủ bảng ánh xạ mới (một lần mỗi lần mở game); hỏng thì giữ bảng đã lưu. */
    function taiAnhXa() {
      if (daTaiAnhXa) return daTaiAnhXa;
      if (!vo || !moiTruong.fetch) return (daTaiAnhXa = Promise.resolve(anhXa));
      var url = vo.thuMucCua(vo.CAC_TRANG[0]) + 'san-pham.json';
      var het = new Promise(function (r) { moiTruong.setTimeout(function () { r(null); }, CHO_ANH_XA_MS); });
      var hoi = moiTruong.fetch(url, { cache: 'no-store' }).then(function (tl) { return tl.ok ? tl.json() : null; }, function () { return null; });
      daTaiAnhXa = Promise.race([hoi, het]).then(function (x) {
        if (laAnhXaHopLe(x)) { anhXa = Object.assign({}, MAC_DINH, x); ghiJson(KHOA_ANH_XA, x); }
        return anhXa;
      });
      return daTaiAnhXa;
    }

    var maKho = function (id) { return anhXa[id] || null; };
    var maGame = function (ma) { return Object.keys(anhXa).find(function (k) { return anhXa[k] === ma; }) || null; };

    function xacNhan(m) {
      if (laIos || m.isAcknowledged === true || !m.purchaseToken) return Promise.resolve();
      // Google tự hoàn tiền nếu 3 ngày chưa xác nhận; lần mở sau sẽ thử lại
      return tv.acknowledgePurchase({ purchaseToken: m.purchaseToken }).catch(function (loi) { bao('chưa xác nhận được giao dịch', loi); });
    }

    function hoiSoHuu() {
      return taiAnhXa().then(function () {
        return tv.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true });
      }).then(function (kq) {
        var dung = ((kq && kq.purchases) || []).filter(function (m) { return laGiaoDichDung(m, laIos); });
        return Promise.all(dung.map(xacNhan)).then(function () {
          var co = dung.map(function (m) { return maGame(m.productIdentifier); }).filter(Boolean);
          var ds = co.filter(function (x, i) { return co.indexOf(x) === i; });
          ghiJson(KHOA_SO_HUU, ds);
          return ds;
        });
      });
    }

    function owned() {
      return hoiSoHuu().catch(function (loi) {
        bao('không hỏi được kho', loi);
        throw new Error('store-unavailable');
      });
    }

    function products() {
      return taiAnhXa().then(function () {
        var ids = Object.keys(anhXa);
        return tv.getProducts({ productIdentifiers: ids.map(maKho), productType: 'inapp' }).then(function (kq) {
          return ((kq && kq.products) || []).map(function (p) { return { id: maGame(p.identifier), price: p.priceString || '' }; })
            .filter(function (p) { return p.id && p.price; });
        });
      }).catch(function (loi) { bao('không lấy được giá', loi); return []; });
    }

    function buy(id) {
      if (dangMua) return Promise.resolve({ ok: false, error: 'busy' });
      return taiAnhXa().then(function () {
        var ma = maKho(id);
        if (!ma) return { ok: false, error: 'unknown-product' };
        dangMua = true;
        return tv.purchaseProduct({ productIdentifier: ma, productType: 'inapp', quantity: 1, isConsumable: false, autoAcknowledgePurchases: false })
          .then(function (m) {
            if (!laGiaoDichDung(m, laIos)) return { ok: false, cancelled: true };
            return xacNhan(m).then(function () {
              var c = docJson(KHOA_SO_HUU);
              var ds = Array.isArray(c) ? c : [];
              if (ds.indexOf(id) === -1) ghiJson(KHOA_SO_HUU, ds.concat([id]));
              return { ok: true };
            });
          }, function (loi) {
            var chu = String((loi && loi.code) || '') + ' ' + String((loi && loi.message) || loi || '');
            if (/cancel|huỷ|hủy/i.test(chu)) return { ok: false, cancelled: true };
            // Đã sở hữu (mua trên máy khác, Google báo ITEM_ALREADY_OWNED): coi như mua xong sau khi hỏi lại kho
            if (/already.?own/i.test(chu)) {
              return owned().then(function (ds) { return ds.indexOf(id) !== -1 ? { ok: true } : { ok: false, error: chu.trim() }; },
                function () { return { ok: false, error: chu.trim() }; });
            }
            bao('mua không thành', loi);
            return { ok: false, error: chu.trim() || 'error' };
          });
      }).then(function (kq) { dangMua = false; return kq; }, function (loi) { dangMua = false; return { ok: false, error: String((loi && loi.message) || loi) }; });
    }

    function restore() {
      return Promise.resolve(tv.restorePurchases()).catch(function (loi) { bao('khôi phục lỗi', loi); }).then(owned);
    }

    if (typeof tv.addListener === 'function') {
      // Giao dịch tới muộn (Ask to Buy, ngân hàng duyệt chậm, hoàn tiền): làm mới bộ nhớ đệm; game đọc lại khi gọi owned()
      Promise.resolve(tv.addListener('transactionUpdated', function () { owned().catch(function () { /* lần gọi sau thử lại */ }); })).catch(function (loi) { bao('không nghe được giao dịch mới', loi); });
    }
    return { products: products, owned: owned, buy: buy, restore: restore };
  }

  goc.CatminoStoreNoi = { taoCuaHang: taoCuaHang, laAnhXaHopLe: laAnhXaHopLe, laGiaoDichDung: laGiaoDichDung, MAC_DINH: MAC_DINH };
  if (goc.Capacitor && goc.Capacitor.isNativePlatform && goc.Capacitor.isNativePlatform()) {
    try {
      var ch = taoCuaHang(goc);
      if (ch) goc.CatminoStore = Object.freeze(ch);
    } catch (loi) { bao('cửa hàng không khởi động được', loi); }
  }
})(typeof window !== 'undefined' ? window : globalThis);
