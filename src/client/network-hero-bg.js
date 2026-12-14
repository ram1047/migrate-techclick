// Subtle animated Network Topology hero background (<5 KB, max 60 nodes)
// Pauses on tab hidden, disabled for prefers-reduced-motion, light/dark aware, zero CLS.
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var canvases = document.querySelectorAll('canvas.hero-topo-canvas');
  if (!canvases.length) return;

  canvases.forEach(function (canvas) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var nodes = [], edges = [], packets = [], pulses = [];
    var rafId = null;
    var paused = false;

    function isDark() {
      return document.documentElement.getAttribute('data-theme') === 'dark';
    }

    function initGraph() {
      var rect = canvas.parentElement.getBoundingClientRect();
      w = Math.max(320, rect.width);
      h = Math.max(240, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var count = Math.min(44, Math.max(18, Math.floor((w * h) / 14500)));
      var kinds = ['router', 'firewall', 'cloud'];
      nodes = [];
      for (var i = 0; i < count; i++) {
        nodes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.22,
          vy: (Math.random() - 0.5) * 0.22,
          kind: kinds[i % kinds.length],
          r: i % 3 === 1 ? 4.2 : 3.2,
        });
      }
      packets = [];
      for (var p = 0; p < Math.min(18, Math.floor(count / 2)); p++) {
        packets.push({ a: 0, b: 1, t: Math.random(), speed: 0.004 + Math.random() * 0.006, secure: p % 4 === 0 });
      }
      pulses = [];
    }

    function rebuildEdges() {
      edges = [];
      var maxDist = Math.min(185, w * 0.24);
      for (var i = 0; i < nodes.length; i++) {
        for (var j = i + 1; j < nodes.length; j++) {
          var dx = nodes[i].x - nodes[j].x;
          var dy = nodes[i].y - nodes[j].y;
          var d = Math.hypot(dx, dy);
          if (d < maxDist) edges.push({ a: i, b: j, alpha: 1 - d / maxDist });
        }
      }
    }

    function drawNode(n, dark) {
      ctx.save();
      ctx.translate(n.x, n.y);
      if (n.kind === 'firewall') {
        ctx.fillStyle = dark ? 'rgba(56,189,248,0.55)' : 'rgba(26,86,219,0.42)';
        ctx.fillRect(-n.r, -n.r, n.r * 2, n.r * 2);
      } else if (n.kind === 'cloud') {
        ctx.strokeStyle = dark ? 'rgba(129,140,248,0.65)' : 'rgba(99,102,241,0.48)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, n.r + 1.2, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = dark ? 'rgba(6,182,212,0.55)' : 'rgba(26,86,219,0.38)';
        ctx.beginPath();
        ctx.arc(0, 0, n.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    var tick = 0;
    function frame() {
      if (paused) return;
      tick++;
      var dark = isDark();
      ctx.clearRect(0, 0, w, h);

      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 10 || n.x > w - 10) n.vx *= -1;
        if (n.y < 10 || n.y > h - 10) n.vy *= -1;
      }

      rebuildEdges();

      // Draw links
      ctx.lineWidth = 1;
      for (var e = 0; e < edges.length; e++) {
        var ed = edges[e];
        var a = nodes[ed.a], b = nodes[ed.b];
        ctx.strokeStyle = dark
          ? 'rgba(56,189,248,' + (ed.alpha * 0.18).toFixed(3) + ')'
          : 'rgba(26,86,219,' + (ed.alpha * 0.14).toFixed(3) + ')';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Draw packets along active edges
      if (edges.length > 0) {
        for (var p = 0; p < packets.length; p++) {
          var pk = packets[p];
          pk.t += pk.speed;
          if (pk.t >= 1) {
            var pick = edges[Math.floor(Math.random() * edges.length)];
            pk.a = pick.a;
            pk.b = pick.b;
            pk.t = 0;
          }
          var na = nodes[pk.a], nb = nodes[pk.b];
          if (!na || !nb) continue;
          var px = na.x + (nb.x - na.x) * pk.t;
          var py = na.y + (nb.y - na.y) * pk.t;
          ctx.fillStyle = pk.secure
            ? (dark ? 'rgba(52,211,153,0.8)' : 'rgba(16,185,129,0.75)')
            : (dark ? 'rgba(56,189,248,0.75)' : 'rgba(26,86,219,0.65)');
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Occasional green "secure" pulse on a firewall/cloud node
      if (tick % 110 === 0 && nodes.length) {
        var target = nodes[Math.floor(Math.random() * nodes.length)];
        pulses.push({ x: target.x, y: target.y, r: 4, maxR: 28, alpha: 0.65 });
      }
      for (var s = pulses.length - 1; s >= 0; s--) {
        var pl = pulses[s];
        pl.r += 0.45;
        pl.alpha *= 0.96;
        ctx.strokeStyle = 'rgba(16,185,129,' + pl.alpha.toFixed(3) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2);
        ctx.stroke();
        if (pl.r >= pl.maxR || pl.alpha < 0.03) pulses.splice(s, 1);
      }

      for (var k = 0; k < nodes.length; k++) drawNode(nodes[k], dark);
      rafId = window.requestAnimationFrame(frame);
    }

    initGraph();
    rafId = window.requestAnimationFrame(frame);

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(initGraph, 200);
    });

    document.addEventListener('visibilitychange', function () {
      paused = document.hidden;
      if (!paused && !rafId) rafId = window.requestAnimationFrame(frame);
      if (paused && rafId) { window.cancelAnimationFrame(rafId); rafId = null; }
    });
  });
})();
