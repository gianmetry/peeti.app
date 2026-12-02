/* Peeti web analytics: Google Analytics 4, opt-in only.
 *
 * 1. Create a GA4 property + Web data stream for https://peeti.app and paste its
 *    Measurement ID (looks like G-ABC123DEF4) below.
 * 2. Leave GA_ID empty to keep analytics fully off: no banner, no requests.
 *
 * Nothing loads until the visitor presses "Yes, count me". Global Privacy Control and
 * Do Not Track are respected. No names, pet names or other typed text are ever sent.
 */
(function () {
  'use strict';
  var GA_ID = '';

  var KEY = 'peetiAnalytics'; // 'granted' | 'denied'
  var loaded = false;

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* ignore */ } }
  var optOut = (navigator.globalPrivacyControl === true) || navigator.doNotTrack === '1' || window.doNotTrack === '1';

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }

  function load() {
    if (loaded || !GA_ID) return;
    loaded = true;
    window['ga-disable-' + GA_ID] = false;
    gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
    gtag('js', new Date());
    gtag('config', GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
    document.head.appendChild(s);
  }
  function unload() {
    if (!GA_ID) return;
    window['ga-disable-' + GA_ID] = true;
    if (loaded) gtag('consent', 'update', { analytics_storage: 'denied' });
    try {
      document.cookie.split(';').forEach(function (c) {
        var n = c.split('=')[0].trim();
        if (n === '_ga' || n.indexOf('_ga_') === 0) document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
      });
    } catch (e) { /* ignore */ }
  }

  // Everything else calls this. It does nothing unless the visitor said yes.
  window.peetiTrack = function (name, params) {
    if (!GA_ID || !loaded || get() !== 'granted') return;
    try { gtag('event', name, params || {}); } catch (e) { /* ignore */ }
  };

  function banner() {
    if (document.getElementById('anBanner')) return;
    var b = document.createElement('div');
    b.id = 'anBanner'; b.className = 'anbanner'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Analytics choice');
    b.innerHTML = '<p><b>Count your visit?</b> This website can use Google Analytics to see how the timer gets used, like starts, sessions and resets. Nothing you type, like your pet&rsquo;s name, is sent. The Peeti app itself has no analytics. <a href="/privacy/#website">Details</a></p>' +
      '<div class="anbtns"><button class="pill" id="anYes">Yes, count me</button><button class="pill anno" id="anNo">No thanks</button></div>';
    document.body.appendChild(b);
    document.getElementById('anYes').addEventListener('click', function () { set('granted'); b.remove(); load(); });
    document.getElementById('anNo').addEventListener('click', function () { set('denied'); b.remove(); unload(); });
  }

  function addFooterLink() {
    var nav = document.querySelector('footer nav');
    if (!nav) return;
    var a = document.createElement('a');
    a.href = '#'; a.textContent = 'Analytics choices';
    a.addEventListener('click', function (e) { e.preventDefault(); banner(); });
    nav.appendChild(a);
  }

  function init() {
    if (!GA_ID) return;
    addFooterLink();
    if (optOut) { unload(); return; }
    var c = get();
    if (c === 'granted') load();
    else if (c !== 'denied') banner();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
