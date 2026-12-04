/* UNDERVOLT – strona gry: przełącznik języka, skala woltomierza, podgląd zrzutów. Bez bibliotek. */
(function () {
  "use strict";
  var root = document.documentElement;

  /* ---------------------------------------------------------------- język */
  var TYTUL = { pl: "UNDERVOLT – kooperacyjna gra FPP na PC", en: "UNDERVOLT – a co-op first-person game for PC" };
  var OPIS = {
    pl: "UNDERVOLT – kooperacyjna gra FPP o technikach zamkniętych w podziemiach zakładu energetycznego. Naprawiacie, ciągniecie kable i walczycie ze spadkami napięcia.",
    en: "UNDERVOLT – a co-op first-person game about technicians stuck in the underground of a power plant. Repair, run cables and fight voltage drops."
  };
  function ustawJezyk(l, zapisz) {
    root.setAttribute("data-lang", l);
    root.lang = l;
    document.querySelectorAll("[data-ustaw-jezyk]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-ustaw-jezyk") === l));
    });
    document.querySelectorAll("img[data-alt-en]").forEach(function (img) {
      if (!img.hasAttribute("data-alt-pl")) img.setAttribute("data-alt-pl", img.alt);
      img.alt = img.getAttribute(l === "en" ? "data-alt-en" : "data-alt-pl");
    });
    /* zrzuty z napisami w grze: wersja EN to ten sam plik z końcówką -en (z-winda-800.webp -> z-winda-en-800.webp) */
    var naEn = function (u) { return u.replace(/(-\d+)?\.webp$/, function (m, r) { return "-en" + (r || "") + ".webp"; }); };
    var naEnSet = function (set) { return set.split(",").map(function (c) { var p = c.trim().split(/\s+/); p[0] = naEn(p[0]); return p.join(" "); }).join(", "); };
    document.querySelectorAll("img[data-jezykowy]").forEach(function (img) {
      var kadr = img.closest(".kadr");
      if (!img.hasAttribute("data-src-pl")) {
        img.setAttribute("data-src-pl", img.getAttribute("src"));
        if (img.hasAttribute("srcset")) img.setAttribute("data-srcset-pl", img.getAttribute("srcset"));
        if (kadr) kadr.setAttribute("data-pelny-pl", kadr.getAttribute("data-pelny"));
      }
      var en = l === "en";
      var src = img.getAttribute("data-src-pl"), set = img.getAttribute("data-srcset-pl");
      if (set) img.setAttribute("srcset", en ? naEnSet(set) : set);
      img.setAttribute("src", en ? naEn(src) : src);
      if (kadr) {
        var duzy = kadr.getAttribute("data-pelny-pl");
        kadr.setAttribute("data-pelny", en ? naEn(duzy) : duzy);
      }
    });
    var m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute("content", OPIS[l]);
    document.title = TYTUL[l];
    if (zapisz) { try { localStorage.setItem("uv-lang", l); } catch (e) {} }
  }
  document.querySelectorAll("[data-ustaw-jezyk]").forEach(function (b) {
    b.addEventListener("click", function () { ustawJezyk(b.getAttribute("data-ustaw-jezyk"), true); });
  });
  ustawJezyk(root.getAttribute("data-lang") === "en" ? "en" : "pl", false);

  /* ---------------------------------------------------------------- skala woltomierza: 0–300 V na łuku 240° */
  var skala = document.getElementById("skala");
  if (skala) {
    var NS = "http://www.w3.org/2000/svg";
    var kat = function (v) { return (-120 + v / 300 * 240) * Math.PI / 180; };
    var luk = function (v0, v1, r, kolor, szer) {
      var a0 = kat(v0), a1 = kat(v1);
      var p = document.createElementNS(NS, "path");
      p.setAttribute("d", "M " + (r * Math.sin(a0)).toFixed(2) + " " + (-r * Math.cos(a0)).toFixed(2) +
        " A " + r + " " + r + " 0 0 1 " + (r * Math.sin(a1)).toFixed(2) + " " + (-r * Math.cos(a1)).toFixed(2));
      p.setAttribute("fill", "none"); p.setAttribute("stroke", kolor); p.setAttribute("stroke-width", szer);
      skala.appendChild(p);
    };
    luk(150, 207, 102, "#b4321f", 7);   // za niskie napięcie
    luk(207, 253, 102, "#36574a", 7);   // norma 230 V ±10 %
    for (var v = 0; v <= 300; v += 10) {
      var a = kat(v), dl = v % 50 === 0 ? 14 : 7;
      var l = document.createElementNS(NS, "line");
      l.setAttribute("x1", (108 * Math.sin(a)).toFixed(2)); l.setAttribute("y1", (-108 * Math.cos(a)).toFixed(2));
      l.setAttribute("x2", ((108 - dl) * Math.sin(a)).toFixed(2)); l.setAttribute("y2", (-(108 - dl) * Math.cos(a)).toFixed(2));
      l.setAttribute("stroke", "#1c2124"); l.setAttribute("stroke-width", v % 50 === 0 ? 2 : 1);
      skala.appendChild(l);
      if (v % 50 === 0) {
        var t = document.createElementNS(NS, "text");
        t.setAttribute("x", (84 * Math.sin(a)).toFixed(2)); t.setAttribute("y", (-84 * Math.cos(a) + 5).toFixed(2));
        t.setAttribute("text-anchor", "middle"); t.textContent = String(v);
        skala.appendChild(t);
      }
    }
  }
  /* ---------------------------------------------------------------- wahania napięcia: wskazówka siada, światło przygasa
     Po zapaleniu się zdjęcia i opadnięciu wskazówki do 196 V sieć „żyje”: napięcie pływa o kilka woltów, a co kilka-
     kilkanaście sekund coś ciężkiego rusza gdzieś w zakładzie i napięcie siada do ~172–186 V. Wskazówka to ustrój
     wychyłowy (sprężyna + tłumienie, lekko przestrzeliwuje), świetlówki na zdjęciu przygasają i mrugają razem z nią. */
  var wsk = document.querySelector(".wskazowka");
  var tlo = document.querySelector(".hero-tlo img");
  var spokojnie = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (wsk && tlo && !spokojnie) {
    var KAT = function (v) { return -120 + v / 300 * 240; };
    var U_SIEC = 196, JASNOSC = 0.82;
    var gotoweWsk = false, gotoweTlo = false, start = null;
    var u = U_SIEC, dryf = 0, kat0 = KAT(U_SIEC), w = 0;
    var spadek = null, nastepny = 0, mrug = 1, mrugT = 0, widoczne = true, poprzedni = 0;
    var losuj = function (a, b) { return a + Math.random() * (b - a); };
    var ruszaj = function () {
      if (start !== null || !gotoweWsk || !gotoweTlo) return;
      wsk.style.animation = "none";
      tlo.style.animation = "none";
      wsk.style.transform = "rotate(" + kat0.toFixed(2) + "deg)";
      tlo.style.filter = "brightness(" + JASNOSC + ") saturate(.9)";
      start = performance.now();
      nastepny = start + losuj(2500, 5000);
      requestAnimationFrame(krok);
    };
    wsk.addEventListener("animationend", function (e) { if (e.animationName === "spadek") { gotoweWsk = true; ruszaj(); } });
    tlo.addEventListener("animationend", function (e) { if (e.animationName === "zaplon-tla") { gotoweTlo = true; ruszaj(); } });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (wpisy) { widoczne = wpisy[0].isIntersecting; }).observe(tlo);
    }
    var krok = function (t) {
      requestAnimationFrame(krok);
      var dt = Math.min((t - (poprzedni || t)) / 1000, 0.05);
      poprzedni = t;
      if (!widoczne || document.hidden) return;
      /* tło: powolne pływanie ±2 V */
      dryf += (losuj(-1, 1) * 2.2 - dryf) * Math.min(dt * 0.8, 1);
      var cel = U_SIEC + dryf;
      if (!spadek && t >= nastepny) {
        spadek = { od: t, dl: losuj(550, 1500), dno: losuj(172, 186) };
      }
      if (spadek) {
        var f = (t - spadek.od) / spadek.dl;
        if (f >= 1) {
          spadek = null;
          nastepny = t + losuj(6000, 13000);
        } else {
          /* szybki spadek, chwiejne dno, wolniejszy powrót */
          var g = f < 0.18 ? f / 0.18 : (f < 0.7 ? 1 : 1 - (f - 0.7) / 0.3);
          cel = cel + (spadek.dno - U_SIEC) * g + (f > 0.18 && f < 0.7 ? losuj(-2.5, 2.5) : 0);
        }
      }
      u = cel;
      /* ustrój wychyłowy: sprężyna z tłumieniem */
      var a = (KAT(u) - kat0) * 70 - w * 10;
      w += a * dt;
      kat0 += w * dt;
      wsk.style.transform = "rotate(" + kat0.toFixed(2) + "deg)";
      /* świetlówki: jasność za napięciem, poniżej ~188 V niespokojne mruganie */
      var jas = JASNOSC * Math.pow(Math.max(0, Math.min(1, (u - 150) / (U_SIEC - 150))), 1.4);
      mrugT -= dt;
      if (u < 188 && mrugT <= 0) {
        mrug = Math.random() < 0.3 ? losuj(0.35, 0.65) : losuj(0.85, 1);
        mrugT = losuj(0.03, 0.12);
      } else if (u >= 188) {
        mrug = 1;
      }
      tlo.style.filter = "brightness(" + (jas * mrug).toFixed(3) + ") saturate(.9)";
    };
  }

  /* ---------------------------------------------------------------- podgląd zrzutów */
  var dlg = document.querySelector(".podglad");
  var kadry = Array.prototype.slice.call(document.querySelectorAll(".kadr"));
  if (dlg && typeof dlg.showModal === "function" && kadry.length) {
    var img = dlg.querySelector("img");
    var nr = 0;
    var pokaz = function (i) {
      nr = (i + kadry.length) % kadry.length;
      var k = kadry[nr], mini = k.querySelector("img");
      img.src = k.getAttribute("data-pelny");
      img.alt = mini ? mini.alt : "";
    };
    kadry.forEach(function (k, i) {
      k.addEventListener("click", function () { pokaz(i); dlg.showModal(); });
    });
    dlg.querySelectorAll("[data-krok]").forEach(function (b) {
      b.addEventListener("click", function () { pokaz(nr + Number(b.getAttribute("data-krok"))); });
    });
    dlg.querySelector("[data-zamknij]").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") pokaz(nr + 1);
      if (e.key === "ArrowLeft") pokaz(nr - 1);
    });
    dlg.addEventListener("close", function () { kadry[nr].focus(); });
  } else {
    kadry.forEach(function (k) {   // przeglądarki bez <dialog>: zwykłe otwarcie obrazu
      k.addEventListener("click", function () { window.location.href = k.getAttribute("data-pelny"); });
    });
  }
})();
