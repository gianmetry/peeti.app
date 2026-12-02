/* Peeti web analytics: Google Analytics 4, opt-in only.
 *
 * Google loads ONLY after the visitor presses "Yes, count me". Global Privacy Control and Do Not Track
 * are respected. No names, pet names or other typed text are ever sent.
 * Set GA_ID (direct) or GTM_ID (Tag Manager, with a Google tag inside it), not both.
 * Leave both empty to keep analytics fully off: no banner, no requests.
 */
(function () {
  'use strict';
  var GA_ID = 'G-THM4VRBC5H';   // Google Analytics 4 Measurement ID (loaded directly)
  var GTM_ID = '';              // Optional: a Google Tag Manager container ID. Use this OR GA_ID, not both.

  var KEY = 'peetiAnalytics'; // 'granted' | 'denied'
  var loaded = false;

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* ignore */ } }
  var optOut = (navigator.globalPrivacyControl === true) || navigator.doNotTrack === '1' || window.doNotTrack === '1';

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }

  var ON = !!(GA_ID || GTM_ID);
  function load() {
    if (loaded || !ON) return;
    loaded = true;
    gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
    var s = document.createElement('script');
    s.async = true;
    if (GTM_ID) {
      window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      s.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(GTM_ID);
    } else {
      window['ga-disable-' + GA_ID] = false;
      gtag('js', new Date());
      gtag('config', GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
    }
    document.head.appendChild(s);
  }
  function unload() {
    if (!ON) return;
    if (GA_ID) window['ga-disable-' + GA_ID] = true;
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
    if (!ON || !loaded || get() !== 'granted') return;
    try {
      gtag('event', name, params || {});
      if (GTM_ID) { var o = { event: name }; for (var k in (params || {})) o[k] = params[k]; window.dataLayer.push(o); }
    } catch (e) { /* ignore */ }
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
    if (!ON) return;
    addFooterLink();
    if (optOut) { unload(); return; }
    var c = get();
    if (c === 'granted') load();
    else if (c !== 'denied') banner();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
