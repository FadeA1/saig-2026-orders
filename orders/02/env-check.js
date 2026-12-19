/* 环境自检 · 纯 ES5 · 独立于主脚本
   主脚本用了 const/箭头函数，若浏览器内核不支持会整体解析失败，
   此时 loadModel() 根本不会被调用，页面就永远停在"加载中"。
   这段脚本负责把那种静默卡死变成明确提示。 */
(function () {
  var DEADLINE = 30000;

  function es6Broken() {
    try {
      new Function('"use strict"; const f = () => 1; let y = f(); return y;');
      return false;
    } catch (e) { return true; }
  }

  // kind: 'fail' 判定环境不可用；'warn' 只是慢，稍后主脚本成功会自行覆盖
  function render(kind, text) {
    var bar = document.getElementById('modelBar');
    if (!bar) return;
    var sp = bar.querySelector('.spinner');
    if (sp && sp.parentNode) sp.parentNode.removeChild(sp);
    var color = kind === 'fail' ? 'var(--red)' : 'var(--amber)';
    bar.innerHTML = '<span style="color:' + color + '">' + text + '</span>';
    var badge = document.getElementById('statusBadge');
    if (kind === 'fail' && badge) {
      badge.innerHTML = '环境不支持';
      badge.className = 'badge live';
    }
  }

  function diagnose() {
    var why = [];
    if (es6Broken()) why.push('浏览器内核不支持 ES6（多为 360/QQ/搜狗处于“兼容模式”或 IE 内核）');
    if (typeof window.tf === 'undefined') why.push('tf.min.js 未能加载（文件夹缺文件或复制不完整）');
    if (typeof window.cocoSsd === 'undefined') why.push('coco-ssd.min.js 未能加载');
    if (typeof window.TrafficDetect === 'undefined') why.push('detect-core.js 未能加载');
    if (!window.__mainBooted) why.push('页面主脚本没有运行（内核语法不兼容，或脚本被拦截）');
    return why;
  }

  window.setTimeout(function () {
    // 注意不能用 badge 文案判断：初始 badge 是"离线就绪"，同样含"就绪"
    if (window.__modelReady) return;
    var reasons = diagnose();
    if (reasons.length) {
      render('fail', '&#10007; 模型无法启动：' + reasons.join('；') +
        '。请改用 Chrome / Edge，或在 360 浏览器把内核切到“极速模式”后重新打开本页。');
    } else {
      render('warn', '&#9888; 模型仍在加载中（已超 30 秒）。这台机器解码 67MB 权重较慢，' +
        '请再等 1–2 分钟，别关闭黑色命令行窗口。若长时间不变，请关掉本页重新双击 start.bat，' +
        '并确认地址是 http://127.0.0.1:8080 而不是 file:// 开头。');
    }
  }, DEADLINE);
})();
