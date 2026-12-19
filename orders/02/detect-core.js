/**
 * 车流检测核心 —— 修正 COCO-SSD 官方包对「非机动车」的两个致命缺陷：
 *
 *  1. 跨类 NMS：官方包把所有类别的候选框丢进同一次 nonMaxSuppression，
 *     且 iouThreshold 被写成 = minScore（见 coco-ssd.min.js: nonMaxSuppression(e,c,a,m,m)）。
 *     骑车人的 bicycle 框与得分更高的 person 框重叠度极高，IoU>0.2 直接被吞掉，
 *     所以永远只看到「行人」看不到「自行车」。
 *  2. 标签表有空洞 + 解码即抛异常：官方 m[argmax+1] 在 id 12/26/29/30/45/66/68/69/71/83
 *     处取不到，buildDetectedObjects 抛错 → detect() 整体 reject → 画面一个框都没有。
 *
 * 本模块自行读取模型原始输出（scores 1x1917x90、boxes 1x1917x1x4），
 * 用「位置正确」的标签表解码，做「同类别内」NMS，并对大图做 2x2 重叠分块推理，
 * 让远处/小的非机动车有更高有效分辨率。返回值形状与官方一致：
 *   [{ bbox:[x,y,w,h], class:'bicycle', score:0.75 }]
 */
(function (global) {
  'use strict';

  // 按「输出通道位置」对齐的 COCO 80 类名称表（索引 0..89，空洞位置为 null）。
  // 模型第 c 列 == 官方 id (c+1)，因此 gaps 处为 null，不再让解码抛错。
  var LABELS = [
    'person','bicycle','car','motorcycle','airplane','bus','train','truck','boat','traffic light',
    'fire hydrant',null,'stop sign','parking meter','bench','bird','cat','dog','horse','sheep',
    'cow','elephant','bear','zebra','giraffe',null,'backpack','umbrella',null,null,
    'handbag','tie','suitcase','frisbee','skis','snowboard','sports ball','kite','baseball bat','baseball glove',
    'skateboard','surfboard','tennis racket','bottle',null,'wine glass','cup','fork','knife','spoon',
    'bowl','banana','apple','sandwich','orange','broccoli','carrot','hot dog','pizza','donut',
    'cake','chair','couch','potted plant','bed',null,'dining table',null,null,'toilet',
    null,'tv','laptop','mouse','remote','keyboard','cell phone','microwave','oven','toaster',
    'sink','refrigerator',null,'book','clock','vase','scissors','teddy bear','hair drier','toothbrush'
  ];

  // 只关心交通三类，其余通道即使 argmax 命中也丢弃，降低误检噪声。
  var KEEP = {
    person: 1, bicycle: 1, car: 1, motorcycle: 1, bus: 1, train: 1, truck: 1
  };

  function srcSize(source) {
    if (source.videoWidth) return [source.videoWidth, source.videoHeight];
    return [source.naturalWidth || source.width, source.naturalHeight || source.height];
  }

  function iou(a, b) {
    var ax2 = a[0] + a[2], ay2 = a[1] + a[3];
    var bx2 = b[0] + b[2], by2 = b[1] + b[3];
    var iw = Math.max(0, Math.min(ax2, bx2) - Math.max(a[0], b[0]));
    var ih = Math.max(0, Math.min(ay2, by2) - Math.max(a[1], b[1]));
    var inter = iw * ih;
    if (inter <= 0) return 0;
    var union = a[2] * a[3] + b[2] * b[3] - inter;
    return union > 0 ? inter / union : 0;
  }

  // 关键改动一：NMS 在每个类别内部独立进行 → 同一个人形区域的 person 与 bicycle 都能保留。
  // 关键改动二：同一物体在重叠分块里会被检到两次，且几何略有差异（IoU 可能低于阈值而漏合），
  //            因此额外用「中心距 / 目标尺度」做同类合并，避免统计数字虚高。
  function isDup(a, b, iouThr) {
    if (iou(a.bbox, b.bbox) > iouThr) return true;
    var ax = a.bbox[0] + a.bbox[2] / 2, ay = a.bbox[1] + a.bbox[3] / 2;
    var bx = b.bbox[0] + b.bbox[2] / 2, by = b.bbox[1] + b.bbox[3] / 2;
    var scaleA = Math.sqrt(a.bbox[2] * a.bbox[3]);
    var scaleB = Math.sqrt(b.bbox[2] * b.bbox[3]);
    var ref = Math.min(scaleA, scaleB);
    if (ref <= 0) return false;
    return Math.hypot(ax - bx, ay - by) < 0.45 * ref;
  }

  function nmsPerClass(cands, iouThr) {
    var byCls = Object.create(null);
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i];
      (byCls[c.class] || (byCls[c.class] = [])).push(c);
    }
    var keep = [];
    for (var k in byCls) {
      var list = byCls[k].sort(function (a, b) { return b.score - a.score; });
      var acc = [];
      for (var j = 0; j < list.length; j++) {
        var cand = list[j], bad = false;
        for (var m = 0; m < acc.length; m++) {
          if (isDup(acc[m], cand, iouThr)) { bad = true; break; }
        }
        if (!bad) { acc.push(cand); keep.push(cand); }
      }
    }
    return keep.sort(function (a, b) { return b.score - a.score; });
  }

  // 分块方案：整图 1 块 + 2x2 重叠 4 块。
  // 实测重叠 15% 优于 25%：非机动车召回更高（scene1 nm 6 vs 4），行人虚增更少（p 11 vs 15）。
  function buildTiles(W, H, useTiles) {
    var tiles = [{ x: 0, y: 0, w: W, h: H }];
    if (!useTiles) return tiles;
    if (W < 320 || H < 320) return tiles;      // 已经很小，分块无意义
    var ov = 0.15;
    var tw = Math.round(W / 2), th = Math.round(H / 2);
    var ox = Math.round(tw * ov), oy = Math.round(th * ov);
    tiles.push({ x: 0, y: 0, w: tw + ox, h: th + oy });
    tiles.push({ x: tw - ox, y: 0, w: W - tw + ox, h: th + oy });
    tiles.push({ x: 0, y: th - oy, w: tw + ox, h: H - th + oy });
    tiles.push({ x: tw - ox, y: th - oy, w: W - tw + ox, h: H - th + oy });
    return tiles;
  }

  function cropToCanvas(source, tl, canvas) {
    canvas.width = tl.w; canvas.height = tl.h;
    var c = canvas.getContext('2d');
    c.drawImage(source, tl.x, tl.y, tl.w, tl.h, 0, 0, tl.w, tl.h);
    return canvas;
  }

  // 对单块推理并解码为原始候选框（不做 NMS），坐标换算回整图像素系。
  function decodeTile(model, canvas, tl, scoreThr) {
    var input = tf.tidy(function () { return tf.expandDims(tf.browser.fromPixels(canvas)); });
    return model.model.executeAsync(input).then(function (outs) {
      var scores = Float32Array.from(outs[0].dataSync());
      var raw = Float32Array.from(outs[1].dataSync());
      var N = outs[0].shape[1], C = outs[0].shape[2];
      var out = [];
      for (var i = 0; i < N; i++) {
        var base = i * C, best = -1, bi = -1;
        for (var c = 0; c < C; c++) {
          var s = scores[base + c];
          if (s > best) { best = s; bi = c; }
        }
        if (best < scoreThr) continue;
        var name = LABELS[bi];
        if (!name || !KEEP[name]) continue;
        // boxes 顺序 = [y1,x1,y2,x2]，归一化到该块尺寸
        var y1 = raw[i * 4], x1 = raw[i * 4 + 1], y2 = raw[i * 4 + 2], x2 = raw[i * 4 + 3];
        var px = tl.x + x1 * tl.w, py = tl.y + y1 * tl.h;
        var pw = (x2 - x1) * tl.w, ph = (y2 - y1) * tl.h;
        if (pw <= 0 || ph <= 0) continue;
        out.push({ bbox: [px, py, pw, ph], class: name, score: best });
      }
      outs.forEach(function (o) { o.dispose(); });
      input.dispose();
      return out;
    });
  }

  function detect(model, source, opts) {
    opts = opts || {};
    var scoreThr = typeof opts.score === 'number' ? opts.score : 0.30;
    var iouThr = typeof opts.iou === 'number' ? opts.iou : 0.45;
    var useTiles = opts.tiles !== false;
    var dims = srcSize(source);
    var W = Math.max(1, dims[0] | 0), H = Math.max(1, dims[1] | 0);

    // 超大图先整体降采样，避免分块 canvas 内存爆炸（非机动车召回靠分块，不靠原图尺寸）。
    var src = source, scale = 1;
    var MAX_SIDE = 1600;
    if (Math.max(W, H) > MAX_SIDE) {
      scale = MAX_SIDE / Math.max(W, H);
      var sw = Math.round(W * scale), sh = Math.round(H * scale);
      var down = document.createElement('canvas');
      down.width = sw; down.height = sh;
      down.getContext('2d').drawImage(source, 0, 0, sw, sh);
      src = down; W = sw; H = sh;
    }

    var canvas = document.createElement('canvas');
    var tiles = buildTiles(W, H, useTiles);

    // 串行推理：webgl/cpu 后端下 executeAsync 并发反而更慢，且避免显存峰值。
    var chain = Promise.resolve([]);
    tiles.forEach(function (tl) {
      chain = chain.then(function (acc) {
        cropToCanvas(src, tl, canvas);
        return decodeTile(model, canvas, tl, scoreThr).then(function (part) {
          return acc.concat(part);
        });
      });
    });
    return chain.then(function (all) {
      var kept = nmsPerClass(all, iouThr);
      // 分块跨界时归一化坐标可能略越界（SSD 回归值可 <0 或 >1），夹回整图范围
      for (var i = 0; i < kept.length; i++) {
        var b = kept[i].bbox;
        var x0 = Math.min(Math.max(0, b[0]), W), y0 = Math.min(Math.max(0, b[1]), H);
        var x1 = Math.min(Math.max(0, b[0] + b[2]), W), y1 = Math.min(Math.max(0, b[1] + b[3]), H);
        if (x1 <= x0 || y1 <= y0) { kept.splice(i, 1); i--; continue; }
        kept[i].bbox = [x0, y0, x1 - x0, y1 - y0];
      }
      // 还原回原图像素系
      if (scale !== 1) {
        for (var j = 0; j < kept.length; j++) {
          kept[j].bbox = kept[j].bbox.map(function (v) { return v / scale; });
        }
      }
      return kept;
    });
  }

  global.TrafficDetect = {
    version: 4,
    detect: detect,
    LABELS: LABELS,
    nmsPerClass: nmsPerClass,
    buildTiles: buildTiles,
    iou: iou
  };
})(typeof window !== 'undefined' ? window : globalThis);
