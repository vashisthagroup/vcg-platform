/*
 * Festival backgrounds, shared by the Next.js homepage and the static Emploi page.
 *
 * The theme is picked from the visitor's local date and removes itself when the
 * festival is over. Preview any theme with ?festival=<id>, or hide with ?festival=off
 * ids: christmas, newyear, republic, holi, eid, independence, raksha,
 *      ganesh, navratri, diwali
 *
 * Festivals in MOVING change date every year: add new years before 2031.
 * Eid depends on moon sighting, so its window covers a day either side.
 */
(function () {
  "use strict";
  if (window.VCGFestive) return;

  // [id, first day, last day] as MMDD, inclusive.
  var FIXED = [
    ["newyear", 101, 103],
    ["republic", 125, 126],
    ["independence", 814, 815],
    ["christmas", 1215, 1226],
    ["newyear", 1227, 1231],
  ];
  // Main day as MMDD, plus how many days before/after to show the theme.
  var MOVING = {
    holi: { before: 2, after: 1, days: { 2027: 322, 2028: 311, 2029: 301, 2030: 320 } },
    eid: { before: 1, after: 1, days: { 2027: 310, 2028: 227, 2029: 215, 2030: 205 } },
    raksha: { before: 1, after: 0, days: { 2027: 817, 2028: 805, 2029: 823, 2030: 813 } },
    // Through Anant Chaturdashi (visarjan).
    ganesh: { before: 1, after: 10, days: { 2027: 904, 2028: 823, 2029: 911, 2030: 901 } },
    // Dated by Dussehra, so it covers all nine nights plus Dussehra itself.
    navratri: { before: 9, after: 0, days: { 2027: 1009, 2028: 927, 2029: 1016, 2030: 1006 } },
    diwali: { before: 4, after: 2, days: { 2027: 1029, 2028: 1017, 2029: 1105, 2030: 1026 } },
  };

  function pick(date) {
    var y = date.getFullYear();
    var today = Date.UTC(y, date.getMonth(), date.getDate());
    for (var id in MOVING) {
      var m = MOVING[id];
      var d = m.days[y];
      if (!d) continue;
      var diff = Math.round((today - Date.UTC(y, Math.floor(d / 100) - 1, d % 100)) / 864e5);
      if (diff >= -m.before && diff <= m.after) return id;
    }
    var md = (date.getMonth() + 1) * 100 + date.getDate();
    for (var i = 0; i < FIXED.length; i++) {
      if (md >= FIXED[i][1] && md <= FIXED[i][2]) return FIXED[i][0];
    }
    return null;
  }

  /* ---------- Scenery (SVG, 1440 x 300, sits on the bottom edge) ---------- */
  function repeat(n, fn) {
    var s = "";
    for (var i = 0; i < n; i++) s += fn(i);
    return s;
  }
  function tree(x, y, k, c) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + k + ')"><rect x="-5" y="-12" width="10" height="16" fill="#8a6a52"/>' +
      '<path d="M0-130 32-78H16L46-38H24L58-8H-58L-24-38H-46L-16-78H-32Z" fill="' + c + '"/>' +
      '<path d="M0-130 32-78H16Q0-90-16-78H-32Z" fill="#fff" opacity=".75"/></g>';
  }
  function diya(x, y, k) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + k + ')"><circle cy="-34" r="46" fill="#ffc857" opacity=".28"/>' +
      '<path class="vcgf-flame" d="M0-62C15-42 13-22 0-18-13-22-15-42 0-62Z" fill="#f59a23"/><path d="M0-46C7-35 6-24 0-21-6-24-7-35 0-46Z" fill="#fff1b8"/>' +
      '<path d="M-44-20Q0-6 44-20 36 16 0 16T-44-20Z" fill="#b4532a"/><path d="M-44-20Q0-6 44-20" fill="none" stroke="#f0b14a" stroke-width="4"/></g>';
  }
  function dome(x, w, h, c) {
    return '<path fill="' + c + '" d="M' + (x - w) + " 300V" + (300 - h) + "C" + (x - w * 1.2) + " " + (300 - h - w * 0.9) + " " + (x - w * 0.2) + " " + (300 - h - w * 1.1) + " " + x + " " + (300 - h - w * 1.7) +
      "C" + (x + w * 0.2) + " " + (300 - h - w * 1.1) + " " + (x + w * 1.2) + " " + (300 - h - w * 0.9) + " " + (x + w) + " " + (300 - h) + 'V300Z"/>';
  }
  function minaret(x, h, c) {
    return '<path fill="' + c + '" d="M' + (x - 11) + " 300V" + (300 - h) + "h-6v-9h6l11-34 11 34h6v9h-6V300Z\"/>";
  }
  function tricolour() {
    var bands = [["#ff9933", 0], ["#ffffff", 46], ["#138808", 92]];
    return bands.map(function (b) {
      var y = 130 + b[1];
      return '<path fill="' + b[0] + '" opacity=".38" d="M0 ' + y + "C240 " + (y - 80) + " 480 " + (y + 80) + " 720 " + y + "S1200 " + (y - 80) + " 1440 " + y + 'V300H0Z"/>';
    }).join("");
  }

  function flower(x, y, r, c1, c2) {
    return '<g transform="translate(' + x + " " + y + ')">' + repeat(10, function (i) {
      return '<circle r="' + r * 0.36 + '" cx="' + (Math.cos(i * 0.6283) * r * 0.7).toFixed(1) + '" cy="' + (Math.sin(i * 0.6283) * r * 0.7).toFixed(1) + '" fill="' + c1 + '"/>';
    }) + '<circle r="' + r * 0.66 + '" fill="' + c2 + '"/><circle r="' + r * 0.32 + '" fill="' + c1 + '"/></g>';
  }
  function modak(x, y, k) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + k + ')"><path d="M0-74C8-52 46-38 46-8 46 12 24 16 0 16S-46 12-46-8C-46-38-8-52 0-74Z" fill="#fff3d9" stroke="#dba75c" stroke-width="2.5"/>' +
      '<path d="M0-70C-3-40-26-24-26 13M0-70C3-40 26-24 26 13M0-70V15" fill="none" stroke="#dba75c" stroke-width="2.5"/></g>';
  }
  function modakPlate(x) {
    return modak(x - 62, 252, 0.8) + modak(x + 62, 252, 0.8) + modak(x, 252, 0.8) + modak(x - 31, 206, 0.8) + modak(x + 31, 206, 0.8) + modak(x, 160, 0.8) +
      '<path d="M' + (x - 135) + " 260H" + (x + 135) + "Q" + (x + 100) + " 290 " + x + " 290T" + (x - 135) + ' 260Z" fill="#d99a35"/><path d="M' + (x - 135) + " 260H" + (x + 135) + '" stroke="#f3c768" stroke-width="6"/>';
  }
  function garbo(x, y, k, c) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + k + ')"><circle cy="-52" r="86" fill="#ffc857" opacity=".25"/>' +
      '<path class="vcgf-flame" d="M0-152C13-134 11-118 0-113-11-118-13-134 0-152Z" fill="#f59a23"/><path d="M-30-104H30L22-92C64-78 66-14 30 10H-30C-66-14-64-78-22-92Z" fill="' + c + '"/><ellipse cy="-104" rx="32" ry="7" fill="#fff" opacity=".45"/>' +
      '<path d="M-52-62 -39-72 -26-62 -13-72 0-62 13-72 26-62 39-72 52-62" fill="none" stroke="#fff" stroke-width="4"/><path d="M-46-8H46" stroke="#fff" stroke-width="4" stroke-dasharray="7 6"/>' +
      [-34, 0, 34].map(function (q) { return '<path d="M' + q + '-50l10 14-10 14-10-14Z" fill="#ffd66b"/>'; }).join("") + "</g>";
  }
  function dandiya(x, y, k) {
    function stick(a, c) {
      return '<g transform="rotate(' + a + ')"><rect x="-7" y="-95" width="14" height="190" rx="7" fill="' + c + '"/>' + repeat(6, function (i) {
        return '<path d="M-7 ' + (-70 + i * 26) + 'l14-9v9l-14 9Z" fill="#ffd66b"/>';
      }) + '<path d="M0 95l-9 24M0 95v27M0 95l9 24" stroke="' + c + '" stroke-width="4" stroke-linecap="round"/></g>';
    }
    return '<g transform="translate(' + x + " " + y + ") scale(" + k + ')">' + stick(38, "#d6336c") + stick(-38, "#2f8f6b") + "</g>";
  }
  function rakhi(x, y, r, c1, c2) {
    return '<g transform="translate(' + x + " " + y + ')">' + repeat(16, function (i) {
      return '<ellipse rx="' + r * 0.17 + '" ry="' + r * 0.36 + '" transform="rotate(' + i * 22.5 + ") translate(0 " + -r * 0.72 + ')" fill="' + (i % 2 ? c1 : c2) + '"/>';
    }) + '<circle r="' + r * 0.56 + '" fill="#f3c768"/><circle r="' + r * 0.42 + '" fill="' + c1 + '"/>' + repeat(8, function (i) {
      return '<circle r="' + r * 0.07 + '" transform="rotate(' + i * 45 + ") translate(0 " + -r * 0.31 + ')" fill="#fff"/>';
    }) + '<circle r="' + r * 0.16 + '" fill="#fff6d8"/></g>';
  }
  function thread(y, c) {
    return '<path d="M0 ' + y + "Q180 " + (y - 50) + " 360 " + y + "T720 " + y + "T1080 " + y + "T1440 " + y + '" fill="none" stroke="' + c + '" stroke-width="5" stroke-dasharray="14 5"/>';
  }

  var THEMES = {
    christmas: {
      wash: "linear-gradient(180deg,#dcebfa 0%,#eef5fc 45%,#f8fbfe 100%)",
      lights: ["#d64545", "#2e9e5b", "#f0b429", "#3d7fd6"],
      particles: "snow",
      scene: function () {
        return '<path d="M0 190Q240 110 520 180T1040 160 1440 190V300H0Z" fill="#d3e4f4"/>' +
          tree(90, 215, 1, "#4f9a78") + tree(185, 235, 0.72, "#68ad8d") + tree(1345, 215, 1.05, "#4f9a78") + tree(1240, 235, 0.75, "#68ad8d") +
          tree(400, 225, 0.5, "#8fc4ab") + tree(1010, 215, 0.5, "#8fc4ab") +
          '<path d="M0 235Q300 185 700 240T1440 225V300H0Z" fill="#fff"/>';
      },
    },
    newyear: {
      wash: "linear-gradient(180deg,#e4e3fb 0%,#f3effc 45%,#fff8ec 100%)",
      lights: ["#f0b429", "#8a6fe0", "#f5923e", "#4f7fe8"],
      particles: "fireworks",
      scene: function () {
        var hs = [90, 150, 110, 190, 130, 80, 170, 120, 100, 85, 140, 105, 180, 125, 95, 200, 135, 110, 160, 90];
        return repeat(20, function (i) {
          var h = hs[i], x = i * 72;
          return '<rect x="' + x + '" y="' + (300 - h) + '" width="66" height="' + h + '" fill="' + (i % 2 ? "#cfcbee" : "#dcd9f4") + '"/>' +
            repeat(Math.floor(h / 34), function (r) {
              return '<rect x="' + (x + 13) + '" y="' + (300 - h + 14 + r * 32) + '" width="11" height="13" fill="#ffd67a"/>' +
                ((i + r) % 3 ? '<rect x="' + (x + 41) + '" y="' + (300 - h + 14 + r * 32) + '" width="11" height="13" fill="#ffd67a"/>' : "");
            });
        });
      },
    },
    diwali: {
      wash: "linear-gradient(180deg,#ffe9c9 0%,#fff4e1 45%,#fffaf2 100%)",
      lights: ["#f59a23", "#e2574c", "#f7c948", "#b0499b"],
      particles: "embers",
      scene: function () {
        return repeat(13, function (i) {
          return '<g transform="translate(' + i * 120 + ' 300)"><circle r="58" fill="#f3b7c8" opacity=".55"/><circle r="40" fill="#f9cf7a" opacity=".7"/><circle r="22" fill="#e98a5b" opacity=".6"/></g>';
        }) + diya(100, 262, 1.15) + diya(230, 276, 0.8) + diya(1340, 262, 1.15) + diya(1210, 276, 0.8) + diya(480, 280, 0.6) + diya(720, 280, 0.7) + diya(960, 280, 0.6);
      },
    },
    holi: {
      wash: "linear-gradient(120deg,#ffe3ef 0%,#fff6d8 35%,#e2f8e8 68%,#e3ecff 100%)",
      particles: "powder",
      scene: function () {
        var c = ["#f2559a", "#f9b826", "#3fbf77", "#4b8df0", "#9a5be0", "#ff7a3d"];
        return '<defs><filter id="vcgfBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter></defs>' +
          repeat(12, function (i) {
            return '<circle cx="' + (i * 130) + '" cy="' + (270 + (i % 3) * 14) + '" r="' + (62 + (i % 4) * 14) + '" fill="' + c[i % 6] + '" opacity=".42" filter="url(#vcgfBlur)"/>';
          });
      },
    },
    ganesh: {
      wash: "linear-gradient(180deg,#ffe0bd 0%,#fff0da 45%,#fffaf0 100%)",
      lights: ["#f28c28", "#f9b826", "#d9483b"],
      garland: "flowers",
      particles: "petals",
      scene: function () {
        return '<path d="M0 282H1440V300H0Z" fill="#f2c48a" opacity=".6"/>' + modakPlate(185) + modakPlate(1255) +
          repeat(9, function (i) { return flower(400 + i * 80, 280, i % 2 ? 17 : 23, i % 2 ? "#f9b826" : "#f28c28", i % 2 ? "#f28c28" : "#f9b826"); });
      },
    },
    navratri: {
      wash: "linear-gradient(180deg,#fbdcea 0%,#fdeef0 45%,#fff9ec 100%)",
      lights: ["#d6336c", "#f59a23", "#2f8f6b", "#6a4fc4", "#f2c230", "#2f7fd1"],
      garland: "flags",
      particles: "festive",
      scene: function () {
        return garbo(110, 280, 1.15, "#c8434f") + garbo(1330, 280, 1.15, "#c8434f") + dandiya(285, 205, 0.8) + dandiya(1155, 205, 0.8) +
          repeat(48, function (i) {
            var c = ["#d6336c", "#f59a23", "#2f8f6b", "#6a4fc4"][i % 4];
            return '<path d="M' + i * 30 + ' 300l15-24 15 24Z" fill="' + c + '" opacity=".55"/><circle cx="' + (i * 30 + 15) + '" cy="291" r="3.5" fill="#fff"/>';
          });
      },
    },
    raksha: {
      wash: "linear-gradient(180deg,#fde2e6 0%,#fff0ec 45%,#fffaf1 100%)",
      lights: ["#e2557a", "#f3b93c", "#f08a5d"],
      garland: "flowers",
      particles: "petals",
      scene: function () {
        return thread(262, "#d9483b") + thread(272, "#f0b14a") +
          rakhi(180, 226, 62, "#d6336c", "#f59a23") + rakhi(1260, 226, 62, "#d6336c", "#f59a23") +
          rakhi(540, 262, 30, "#2f8f6b", "#f2c230") + rakhi(900, 262, 30, "#6a4fc4", "#f08a5d") + rakhi(360, 266, 22, "#f08a5d", "#e2557a") + rakhi(1080, 266, 22, "#f08a5d", "#e2557a");
      },
    },
    eid: {
      wash: "linear-gradient(180deg,#d5efe8 0%,#eaf7f2 45%,#fdfaf0 100%)",
      lights: ["#e0b040", "#2f9e85", "#e0b040", "#5db7a2"],
      particles: "stars",
      moon: true,
      scene: function () {
        var a = "#b9ddd1", b = "#9dcdbd";
        return dome(330, 60, 60, a) + dome(1110, 60, 60, a) + dome(180, 88, 80, b) + dome(1260, 88, 80, b) +
          minaret(60, 215, b) + minaret(300, 180, b) + minaret(1140, 180, b) + minaret(1380, 215, b) +
          '<path d="M0 278H1440V300H0Z" fill="' + b + '"/>';
      },
    },
    republic: {
      wash: "linear-gradient(180deg,#ffe8d0 0%,#ffffff 48%,#e6f5e4 100%)",
      lights: ["#ff9933", "#ffffff", "#138808"],
      particles: "tricolour",
      scene: tricolour,
    },
  };
  THEMES.independence = THEMES.republic;

  // style: undefined (string lights), "flowers" (marigold strings) or "flags" (bunting)
  function garland(colors, style) {
    var w = 120, n = 24;
    return '<svg class="vcgf-top" width="' + w * n + '" height="60" viewBox="0 0 ' + w * n + ' 60">' + repeat(n, function (i) {
      return '<path d="M' + i * w + " 0Q" + (i * w + w / 2) + " 52 " + (i + 1) * w + ' 0" fill="none" stroke="#7b8696" stroke-width="1.5"/>' +
        (style ? [0.1, 0.26, 0.42, 0.58, 0.74, 0.9] : []).map(function (t, j) {
          var x = (i + t) * w, y = 104 * t * (1 - t), c = colors[(i * 6 + j) % colors.length];
          return style === "flags" ? '<path d="M' + (x - 8) + " " + y + "h16l-8 19Z\" fill=\"" + c + '"/>' : flower(x, y + 2, 9, c, colors[(j + 1) % colors.length]);
        }).join("") +
        (style ? [] : [0.22, 0.5, 0.78]).map(function (t, j) {
          var c = colors[(i * 3 + j) % colors.length];
          return '<g class="vcgf-bulb" style="animation-delay:' + ((i + j) % 4) * 0.45 + 's"><circle cx="' + (i + t) * w + '" cy="' + (104 * t * (1 - t) + 8) + '" r="6" fill="' + c + '"' +
            (c === "#ffffff" ? ' stroke="#c4cad6"' : "") + "/></g>";
        }).join("");
    }) + "</svg>";
  }

  var CSS =
    ".vcgf{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none}" +
    ".vcgf canvas{position:absolute;inset:0;width:100%;height:100%}" +
    ".vcgf-top{position:absolute;top:64px;left:0}" +
    ".vcgf-scene{position:absolute;left:0;bottom:0;width:100%;height:min(34vh,300px)}" +
    ".vcgf-moon{position:absolute;top:130px;right:7%;width:92px}" +
    ".vcgf-bulb{animation:vcgfBulb 1.8s ease-in-out infinite alternate}" +
    ".vcgf-flame{animation:vcgfFlame .9s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:50% 100%}" +
    "@keyframes vcgfBulb{from{opacity:.45}to{opacity:1}}" +
    "@keyframes vcgfFlame{from{transform:scaleY(.9)}to{transform:scaleY(1.08) skewX(3deg)}}" +
    "@media (prefers-reduced-motion:reduce){.vcgf-bulb,.vcgf-flame{animation:none}}" +
    "@media print{.vcgf{display:none}}" +
    // Let the scene show through surfaces that are normally solid white.
    "html[data-festival] .festive-surface{background:rgba(255,255,255,.66)}" +
    "html[data-festival] .flag-bg::after{background:radial-gradient(60% 55% at 50% 42%,rgba(255,255,255,.7),rgba(255,255,255,.3) 55%,transparent)}";

  /* ---------- Particles ---------- */
  var PALETTE = {
    snow: ["#ffffff", "#b9d3ec"],
    embers: ["#f59a23", "#f7c948", "#e2774c"],
    powder: ["#f2559a", "#f9b826", "#3fbf77", "#4b8df0", "#9a5be0"],
    stars: ["#e0b040", "#cfa23a"],
    tricolour: ["#ff9933", "#138808", "#7f9ccc"],
    petals: ["#f28c28", "#f9b826", "#e2557a"],
    festive: ["#d6336c", "#f59a23", "#2f8f6b", "#6a4fc4", "#2f7fd1"],
    fireworks: ["#f0a020", "#8a6fe0", "#ef6a5a", "#4f7fe8", "#2fa87c"],
  };
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function animate(canvas, kind) {
    var ctx = canvas.getContext("2d");
    if (!ctx) return function () {};
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var colors = PALETTE[kind], W = 0, H = 0, parts = [], raf = 0, last = 0, nextBurst = 0;

    function color() { return colors[Math.floor(Math.random() * colors.length)]; }
    function make() {
      var up = kind === "embers" || kind === "powder";
      return {
        x: rnd(0, W), y: rnd(0, H), c: color(), a: rnd(0, 6.28), spin: rnd(-1.5, 1.5),
        r: kind === "powder" ? rnd(3, 9) : kind === "stars" ? rnd(3, 7) : rnd(1.8, 4.5),
        vx: rnd(-10, 10), vy: kind === "stars" ? 0 : (up ? -1 : 1) * rnd(16, 48),
      };
    }
    function burst(age) {
      var x = rnd(0.05, 0.95) * W, y = rnd(0.14, 0.55) * H, c = color(), s = rnd(60, 130);
      for (var i = 0; i < 34; i++) {
        var t = (i / 34) * 6.283, v = s * (i % 2 ? 1 : 0.62);
        parts.push({ x: x + Math.cos(t) * v * age, y: y + Math.sin(t) * v * age, vx: Math.cos(t) * v, vy: Math.sin(t) * v, c: c, r: 2.4, life: 1.8 - age });
      }
    }
    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      parts = [];
      if (kind === "fireworks") {
        for (var b = 0; b < 3; b++) burst(0.6);
      } else {
        var n = Math.min(90, Math.round((W * H) / 15000));
        for (var i = 0; i < n; i++) parts.push(make());
      }
      draw();
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      parts.forEach(function (p) {
        ctx.fillStyle = p.c;
        ctx.globalAlpha = kind === "fireworks" ? Math.max(0, Math.min(1, p.life)) * 0.85
          : kind === "stars" ? 0.35 + 0.35 * Math.sin(p.a)
          : kind === "powder" ? 0.35 : kind === "snow" ? 0.95 : 0.6;
        ctx.beginPath();
        if (kind === "stars") {
          for (var i = 0; i < 8; i++) {
            var q = i % 2 ? p.r * 0.35 : p.r, t = (i * Math.PI) / 4;
            ctx.lineTo(p.x + Math.cos(t) * q, p.y + Math.sin(t) * q);
          }
        } else if (kind === "tricolour" || kind === "petals" || kind === "festive") {
          ctx.ellipse(p.x, p.y, p.r * 1.6, p.r * (0.35 + 0.65 * Math.abs(Math.cos(p.a))), p.a, 0, 6.283);
        } else {
          ctx.arc(p.x, p.y, p.r, 0, 6.283);
        }
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    function step(now) {
      raf = requestAnimationFrame(step);
      if (now - last < 30) return; // ~30fps is plenty for ambient motion
      var dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (kind === "fireworks") {
        parts = parts.filter(function (p) {
          p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.975; p.vy = p.vy * 0.975 + 22 * dt; p.life -= dt;
          return p.life > 0;
        });
        if (now > nextBurst) { burst(0); nextBurst = now + rnd(500, 1300); }
      } else {
        parts.forEach(function (p) {
          p.a += (p.spin || 1) * dt;
          if (kind === "stars") return;
          p.x += (p.vx + Math.sin(p.a) * 12) * dt; p.y += p.vy * dt;
          if (p.y > H + 12) p.y = -12; else if (p.y < -12) p.y = H + 12;
          if (p.x > W + 12) p.x = -12; else if (p.x < -12) p.x = W + 12;
        });
      }
      draw();
    }

    // Mobile browsers fire resize while scrolling (URL bar); ignore height-only changes.
    function onResize() { if (window.innerWidth !== W || window.innerHeight > H) resize(); }
    resize();
    window.addEventListener("resize", onResize);
    if (!still) raf = requestAnimationFrame(step);
    return function () {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }

  /* ---------- Mount / unmount ---------- */
  var layer = null, stop = null;

  function unmount() {
    if (!layer) return;
    stop();
    layer.remove();
    layer = stop = null;
    document.documentElement.removeAttribute("data-festival");
  }

  function mount() {
    unmount();
    var forced = new URLSearchParams(window.location.search).get("festival");
    var id = forced === null ? pick(new Date()) : forced;
    if (!id || !Object.prototype.hasOwnProperty.call(THEMES, id)) return;
    var theme = THEMES[id];

    if (!document.getElementById("vcgf-css")) {
      var style = document.createElement("style");
      style.id = "vcgf-css";
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    layer = document.createElement("div");
    layer.className = "vcgf";
    layer.setAttribute("aria-hidden", "true");
    layer.style.background = theme.wash;
    layer.innerHTML =
      '<svg class="vcgf-scene" viewBox="0 0 1440 300" preserveAspectRatio="xMinYMax slice">' + theme.scene() + "</svg><canvas></canvas>" +
      (theme.moon ? '<svg class="vcgf-moon" viewBox="0 0 100 100"><path d="M64 6A46 46 0 1 0 94 66 38 38 0 1 1 64 6Z" fill="#e8bf55"/></svg>' : "") +
      (theme.lights ? garland(theme.lights, theme.garland) : "");
    document.body.appendChild(layer);
    document.documentElement.setAttribute("data-festival", id);
    stop = animate(layer.querySelector("canvas"), theme.particles);
  }

  window.VCGFestive = { mount: mount, unmount: unmount, pick: pick };

  // Static pages opt in with <script src="/festive.js" data-auto>.
  if (document.currentScript && document.currentScript.hasAttribute("data-auto")) mount();
})();
