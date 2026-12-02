// Decodes a GIF's frames to RGBA with Chrome's ImageDecoder (needs `npm run serve` on 4173
// for a secure page). Usage: node tools/gif-decode.mjs in.gif frames.json
import { chromium } from 'playwright';
import fs from 'fs';
const [,, src, out] = process.argv;
const b64 = fs.readFileSync(src).toString('base64');
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage(); await page.goto('http://localhost:4173/robots.txt').catch(()=>page.goto('http://localhost:4173/'));
const frames = await page.evaluate(async (b64) => {
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const dec = new ImageDecoder({ data: bytes, type: 'image/gif' });
  await dec.tracks.ready;
  const n = dec.tracks.selectedTrack.frameCount;
  const res = [];
  for (let i = 0; i < n; i++) {
    const { image } = await dec.decode({ frameIndex: i });
    const c = new OffscreenCanvas(image.displayWidth, image.displayHeight);
    const ctx = c.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let s = ''; for (let k = 0; k < d.length; k += 0x8000) s += String.fromCharCode.apply(null, d.subarray(k, k + 0x8000));
    res.push({ w: c.width, h: c.height, dur: image.duration, rgba: btoa(s) });
    image.close();
  }
  return res;
}, b64);
await browser.close();
fs.writeFileSync(out, JSON.stringify(frames));
console.log(frames.length, 'frames', frames.map(f => f.w + 'x' + f.h + ' ' + f.dur).join(', '));
