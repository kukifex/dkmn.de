/* helfer.js - läuft vor jeder Variante und spricht mit dem Umschalter (index.html).
   1. passt die Auflösung an das Gerät an: Startwert ?tempo=0.35..1 vom Umschalter, danach sofort herunter, wenn es ruckelt
   2. meldet, wann das erste Bild wirklich steht, ob die Grafik abgebrochen ist, und reicht Bild auf / Bild ab weiter
   3. ?bewegung=1: volle Bewegung, auch wenn das Gerät Animationen abgeschaltet hat (der Besucher hat es in der Leiste gewählt) */
(function () {
    'use strict';
    var q = new URLSearchParams(location.search), f = Math.min(1, Math.max(.35, +q.get('tempo') || 1)), bereit = false, vor = false, aussen = window.parent !== window;
    var raf = window.requestAnimationFrame.bind(window);
    function sag(was, wert) { if (aussen) { window.parent.postMessage({ dkmn: was, wert: wert }, '*'); } }

    if (q.get('bewegung') === '1') { var m = window.matchMedia; window.matchMedia = function (x) { return m.call(window, /reduced-motion/.test(x) ? 'not all' : x); }; }

    // ---------- Auflösung: alle Varianten rechnen mit devicePixelRatio ----------
    var d = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio'), echt = d && d.get ? d.get.bind(window) : function () { return 1; };
    if (d && d.configurable) { Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: function () { return f === 1 ? echt() : Math.min(echt(), 1.5) * f; } }); }
    function runter(mal) {
        if (f <= .36) { return; }
        f = Math.max(.35, f * mal); sag('tempo', f);
        setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 0);
    }

    // ---------- erstes Bild, Abbruch ----------
    // Solange eine Variante nur ihr einfaches Startbild zeichnet, traegt <html> data-vorstufe: dann bleibt das Vorschaubild noch stehen
    function fertig() { if (document.documentElement.dataset.vorstufe) { if (!vor) { vor = true; sag('vorstufe'); } return; } if (!bereit) { bereit = true; raf(function () { raf(function () { sag('bereit'); }); }); } }
    var hole = HTMLCanvasElement.prototype.getContext, gl = false;
    HTMLCanvasElement.prototype.getContext = function (art) {
        var c = hole.apply(this, arguments);
        if (!/webgl/.test(art)) { return c; }
        if (!c) { sag('ohnegrafik'); return c; }
        if (!c.__helfer) {
            c.__helfer = true; gl = true;
            var ziel = null, bind = c.bindFramebuffer;
            c.bindFramebuffer = function (t, b) { if (t !== 0x8CA8) { ziel = b; } bind.call(c, t, b); };      // 0x8CA8 = READ_FRAMEBUFFER
            ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'blitFramebuffer'].forEach(function (n) {
                var alt = c[n]; if (alt) { c[n] = function () { alt.apply(c, arguments); if (!ziel) { fertig(); } }; }
            });
            this.addEventListener('webglcontextlost', function () { f = Math.max(.35, f * .5); sag('verloren', f); });
        }
        return c;
    };
    addEventListener('load', function () { setTimeout(function () { if (!gl) { fertig(); } }, 60); });
    addEventListener('error', function (e) { if (e.message) { sag('fehler', String(e.message).slice(0, 200)); } });

    // ---------- Bildzeit = Wartezeit zwischen Bestellung und Bild; schlafende Seiten zählen so nicht als langsam ----------
    var bestellt = 0, letztes = 0, seit = 0, lang = 0, summe = 0, n = 0;
    function miss(t) {
        var ms = performance.now() - bestellt; if (!seit) { seit = t; }
        if (t - seit < 700 || document.hidden || ms > 6000) { return; }
        if (ms > 350) { if (++lang === 2) { lang = n = summe = 0; seit = t; runter(.55); } return; }
        summe += ms;
        if (++n === 14) { var s = summe / n; n = summe = lang = 0; if (s > 48) { seit = t; runter(s > 90 ? .6 : .78); } }
    }
    window.requestAnimationFrame = function (g) {
        bestellt = performance.now();
        return raf(function (t) { if (bereit && t !== letztes) { letztes = t; miss(t); } g(t); });
    };

    addEventListener('keydown', function (e) { if (e.key === 'PageDown' || e.key === 'PageUp') { e.preventDefault(); sag('taste', e.key); } });
})();
