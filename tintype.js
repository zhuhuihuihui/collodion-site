/* Collodion free web tool: a simple tintype-style look on a canvas.
   Runs entirely in the browser; the photo is never uploaded. This is a loose
   approximation, not the Collodion app's wet-plate pipeline. */
(function (root) {
  "use strict";

  var TONES = {
    tintype: { name: "Tintype (warm)", hi: [1.0, 0.92, 0.78], lo: [0.07, 0.055, 0.04] },
    silver: { name: "Silver (cool)", hi: [0.95, 0.97, 1.0], lo: [0.04, 0.045, 0.05] },
    ambrotype: { name: "Ambrotype (milky)", hi: [0.93, 0.9, 0.84], lo: [0.16, 0.15, 0.14] }
  };

  // Tone names for the translated pages, keyed by <html lang>; English is the fallback.
  var TONE_NAMES = {
    de: ["Ferrotypie (warm)", "Silber (kühl)", "Ambrotypie (milchig)"],
    es: ["Ferrotipo (cálido)", "Plata (frío)", "Ambrotipo (lechoso)"],
    fr: ["Ferrotype (chaud)", "Argent (froid)", "Ambrotype (laiteux)"],
    ja: ["ティンタイプ（暖色）", "シルバー（寒色）", "アンブロタイプ（乳白色）"],
    ko: ["틴타입 (따뜻한 톤)", "실버 (차가운 톤)", "암브로타입 (우윳빛)"],
    "zh-Hans": ["锡版（暖调）", "银版（冷调）", "玻璃版（乳白）"],
    "zh-Hant": ["錫版（暖調）", "銀版（冷調）", "玻璃版（乳白）"]
  };
  var LANG = (typeof document !== "undefined" && document.documentElement.lang) || "en";
  if (TONE_NAMES[LANG]) ["tintype", "silver", "ambrotype"].forEach(function (k, i) { TONES[k].name = TONE_NAMES[LANG][i]; });

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  // Monochrome value 0..1. blue = 0 is an ordinary black and white mix (Rec. 709 luma);
  // blue = 1 is a blue-heavy, red-blind mix, roughly how a collodion plate saw colour.
  function plateValue(r, g, b, blue) {
    var wr = 0.2126 + (0.05 - 0.2126) * blue, wg = 0.7152 + (0.3 - 0.7152) * blue, wb = 0.0722 + (0.75 - 0.0722) * blue;
    var sum = wr + wg + wb;
    return clamp01((wr * r + wg * g + wb * b) / (255 * sum));
  }

  // Gentle S-curve for contrast.
  function curve(v) { return clamp01(v * v * (3 - 2 * v) * 0.9 + v * 0.1); }

  // Small deterministic noise so the same photo gives the same plate.
  function noise(i, seed) {
    var x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
    return x - Math.floor(x) - 0.5;
  }

  // Processes RGBA pixels in place. opts: blue, exposure (stops), grain, vignette (0..1), tone key.
  function develop(data, width, height, opts) {
    var tone = TONES[opts.tone] || TONES.tintype, gain = Math.pow(2, opts.exposure || 0);
    var cx = width / 2, cy = height / 2, maxD = Math.sqrt(cx * cx + cy * cy);
    for (var y = 0; y < height; y++) {
      for (var x = 0; x < width; x++) {
        var i = (y * width + x) * 4;
        var v = curve(clamp01(plateValue(data[i], data[i + 1], data[i + 2], opts.blue) * gain));
        if (opts.vignette) {
          var dx = x - cx, dy = y - cy, d = Math.sqrt(dx * dx + dy * dy) / maxD;
          var fall = clamp01((d - 0.45) / 0.55);
          v *= 1 - opts.vignette * 0.85 * fall * fall;
        }
        if (opts.grain) v = clamp01(v + noise(i, 7) * opts.grain * 0.22);
        for (var c = 0; c < 3; c++) data[i + c] = Math.round(255 * (tone.lo[c] + (tone.hi[c] - tone.lo[c]) * v));
      }
    }
    return data;
  }

  root.Tintype = { TONES: TONES, plateValue: plateValue, curve: curve, develop: develop };
  if (typeof module !== "undefined" && module.exports) module.exports = root.Tintype;
})(typeof window !== "undefined" ? window : globalThis);
