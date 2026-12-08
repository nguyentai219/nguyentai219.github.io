// Đọc danh sách thư mục/ảnh của 1 thư mục Google Drive được chia sẻ công khai ("Bất kỳ ai có đường liên kết").
// Dùng chung cho: trang web (qua cầu nối của app Android), và GitHub Action (Node) tạo file data/index.json.
// Không cần khoá API: đọc trang https://drive.google.com/embeddedfolderview?id=<ID> (trang xem thư mục nhúng).
(function (root) {
  'use strict';

  function decode(s) {
    return String(s)
      .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(+n); })
      .replace(/&#x([0-9a-f]+);/gi, function (_, n) { return String.fromCharCode(parseInt(n, 16)); })
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&').trim();
  }

  // Lấy ID thư mục từ đường liên kết Drive (hoặc trả về chính chuỗi nếu đã là ID)
  function folderIdFromLink(link) {
    link = String(link || '').trim();
    var m = link.match(/\/folders\/([A-Za-z0-9_-]{10,})/) || link.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
    if (m) return m[1];
    return /^[A-Za-z0-9_-]{10,}$/.test(link) ? link : '';
  }

  // Phân tích HTML trang embeddedfolderview → { title, folders:[{id,name}], images:[{id,name}] }
  function parseFolderHtml(html) {
    var t = html.match(/<title>([^<]*)<\/title>/);
    var out = { title: t ? decode(t[1]) : '', folders: [], images: [] };
    var parts = html.split('<div class="flip-entry"').slice(1);
    parts.forEach(function (p) {
      var href = p.match(/<a href="([^"]+)"/);
      var name = p.match(/<div class="flip-entry-title">([^<]*)</);
      var icon = p.match(/flip-entry-list-icon"><img src="[^"]*\/type\/([^"]+)"/);
      if (!href || !name) return;
      var fm = href[1].match(/\/folders\/([A-Za-z0-9_-]+)/);
      if (fm) { out.folders.push({ id: fm[1], name: decode(name[1]) }); return; }
      var im = href[1].match(/\/file\/d\/([A-Za-z0-9_-]+)/);
      var mime = icon ? icon[1] : '';
      var nm = decode(name[1]);
      if (im && (/^image\//.test(mime) || /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(nm))) {
        out.images.push({ id: im[1], name: nm });
      }
    });
    return out;
  }

  // So sánh tên tự nhiên: "Ảnh 2" trước "Ảnh 10"
  var collator = typeof Intl !== 'undefined' ? new Intl.Collator('vi', { numeric: true, sensitivity: 'base' }) : null;
  function byName(a, b) { return collator ? collator.compare(a.name, b.name) : (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); }

  // Quét đệ quy. fetchText(url) → Promise<string>. Kết quả nút: { id, name, images:[[id,name]...], folders:[nút...] }
  function scanFolder(id, fetchText, opts, depth, seen) {
    opts = opts || {}; depth = depth || 0; seen = seen || {};
    if (seen[id] || depth > 8) return Promise.resolve(null);
    seen[id] = 1;
    var url = 'https://drive.google.com/embeddedfolderview?id=' + encodeURIComponent(id);
    return fetchText(url).then(function (html) {
      var info = parseFolderHtml(html);
      if (!info.title && !info.folders.length && !info.images.length && !/flip-list/.test(html)) {
        throw new Error('Không đọc được thư mục ' + id + ' (chưa chia sẻ công khai?)');
      }
      info.folders.sort(byName); info.images.sort(byName);
      if (opts.onProgress) opts.onProgress(info.title || id);
      var node = { id: id, name: info.title || ('Thư mục ' + id.slice(0, 6)), images: info.images.map(function (x) { return [x.id, x.name]; }), folders: [] };
      // Quét các thư mục con lần lượt (tránh gửi quá nhiều yêu cầu cùng lúc)
      var chain = Promise.resolve();
      info.folders.forEach(function (f) {
        chain = chain.then(function () {
          return scanFolder(f.id, fetchText, opts, depth + 1, seen).then(function (child) {
            if (child) { if (!child.name || /^Thư mục /.test(child.name)) child.name = f.name; node.folders.push(child); }
          }, function (e) { if (opts.onError) opts.onError(e); });
        });
      });
      return chain.then(function () { return node; });
    });
  }

  var api = { folderIdFromLink: folderIdFromLink, parseFolderHtml: parseFolderHtml, scanFolder: scanFolder };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DriveScan = api;
})(typeof self !== 'undefined' ? self : this);
