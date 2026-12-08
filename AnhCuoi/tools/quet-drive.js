// Chạy bởi GitHub Action (Node 20+): quét các thư mục gốc trong config.json → ghi data/index.json
// Trang web dùng file này khi mở bằng trình duyệt (trình duyệt không tự đọc được Drive do chặn CORS).
const fs = require('fs');
const path = require('path');
const DriveScan = require('../drive-scan.js');
const dir = path.join(__dirname, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
const fetchText = async (url) => {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'vi,en' } });
      if (r.ok) return await r.text();
      throw new Error('HTTP ' + r.status);
    } catch (e) { if (i === 2) throw e; await new Promise(s => setTimeout(s, 2000 * (i + 1))); }
  }
};
(async () => {
  const roots = [];
  for (const link of cfg.roots) {
    const id = DriveScan.folderIdFromLink(link);
    if (!id) continue;
    try { roots.push(await DriveScan.scanFolder(id, fetchText, { onError: e => console.error(e.message) })); }
    catch (e) { console.error('Lỗi', id, e.message); process.exitCode = 1; return; }
  }
  const file = path.join(dir, 'data', 'index.json');
  const body = JSON.stringify({ roots });
  let old = '';
  try { old = JSON.stringify({ roots: JSON.parse(fs.readFileSync(file, 'utf8')).roots }); } catch (e) {}
  if (old === body) { console.log('Không có thay đổi'); return; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ updated: new Date().toISOString(), roots }) + '\n');
  const count = n => n.images.length + n.folders.reduce((s, c) => s + count(c), 0);
  console.log('Đã cập nhật:', roots.map(r => r.name + ' (' + count(r) + ' ảnh)').join(', '));
})();
