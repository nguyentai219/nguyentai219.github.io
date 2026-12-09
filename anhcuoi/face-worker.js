// Dò khuôn mặt trong luồng riêng (Web Worker) để không làm giật hiệu ứng thu phóng trên luồng chính.
// Nhận: { id, bitmap: ImageBitmap (đã thu nhỏ) } → Trả: { id, ok, boxes: [[x,y,w,h] tỉ lệ 0..1], backend }
/* global faceapi */
importScripts('lib/face-api.js');
// Trong Worker không có document/window → khai báo môi trường cho face-api bằng OffscreenCanvas
faceapi.env.setEnv({
  Canvas: OffscreenCanvas,
  CanvasRenderingContext2D: OffscreenCanvasRenderingContext2D,
  Image: ImageBitmap,
  ImageData: ImageData,
  Video: class {},
  createCanvasElement: () => new OffscreenCanvas(1, 1),
  createImageElement: () => { throw new Error('no image element in worker'); },
  createVideoElement: () => { throw new Error('no video element in worker'); },
  fetch: (...a) => self.fetch(...a),
  readFile: () => { throw new Error('no filesystem'); }
});
let ready = null;
async function init() {
  const tf = faceapi.tf;
  // Ưu tiên WASM (chạy bằng CPU trong luồng riêng, không tranh card đồ hoạ với hiệu ứng thu phóng → mượt nhất);
  // không được thì WebGL (OffscreenCanvas), cuối cùng là CPU thuần.
  let backend = '';
  try {
    if (typeof WebAssembly !== 'undefined' && tf.setWasmPaths) {
      tf.setWasmPaths({ 'tfjs-backend-wasm.wasm': 'lib/tfjs-backend-wasm.wasm', 'tfjs-backend-wasm-simd.wasm': 'lib/tfjs-backend-wasm-simd.wasm',
        'tfjs-backend-wasm-threaded-simd.wasm': 'lib/tfjs-backend-wasm-simd.wasm' });
      if (await tf.setBackend('wasm')) backend = 'wasm';
    }
  } catch (e) {}
  if (!backend) { try { if (typeof OffscreenCanvas !== 'undefined' && await tf.setBackend('webgl')) backend = 'webgl'; } catch (e) {} }
  if (!backend) await tf.setBackend('cpu');
  await tf.ready();
  await faceapi.nets.ssdMobilenetv1.loadFromUri('lib/model');
}
onmessage = async e => {
  const { id, bitmap } = e.data;
  try {
    ready = ready || init().catch(err => { ready = null; throw err; });
    await ready;
    const W = bitmap.width, H = bitmap.height;
    const c = new OffscreenCanvas(W, H);
    const ctx = c.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const t = faceapi.tf.browser.fromPixels(ctx.getImageData(0, 0, W, H));
    const dets = await faceapi.detectAllFaces(t, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.35, maxResults: 40 }));
    t.dispose();
    postMessage({ id, ok: true, backend: faceapi.tf.getBackend(), boxes: dets.map(d => [d.box.x / W, d.box.y / H, d.box.width / W, d.box.height / H]) });
  } catch (err) {
    try { bitmap.close(); } catch (x) {}
    postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
};
