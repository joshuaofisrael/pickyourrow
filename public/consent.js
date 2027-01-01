/* Pick Your Row cookie banner (Consent Mode v2).
   Conservative gate: gtag.js and adsbygoogle are fetched only after Accept.
   Reject, withdraw, no choice, and Global Privacy Control (Sec-GPC: 1) keep
   nonessential storage denied and do not load those scripts. Choice is kept in
   localStorage. Elements with data-consent-open reopen the banner. */
(function () {
  var KEY = "mtm-analytics-consent";
  var LEGACY_KEY = "pyr-consent";

  function read() {
    try {
      var v = localStorage.getItem(KEY);
      if (v === "granted" || v === "denied") return v;
      var legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy === "granted" || legacy === "denied") {
        localStorage.setItem(KEY, legacy);
        return legacy;
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  function save(v) {
    try {
      localStorage.setItem(KEY, v);
      localStorage.setItem(LEGACY_KEY, v);
    } catch (e) {}
  }

  function gtagSafe() {
    if (typeof window.gtag === "function") window.gtag.apply(null, arguments);
  }

  function deniedSignals() {
    return {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
      functionality_storage: "denied",
      personalization_storage: "denied",
      security_storage: "granted"
    };
  }

  function grantedSignals() {
    return {
      ad_storage: "granted",
      ad_user_data: "granted",
      ad_personalization: "granted",
      analytics_storage: "granted"
    };
  }

  function cleanPageLocation() {
    try {
      return location.origin + location.pathname;
    } catch (e) {
      return undefined;
    }
  }

  function loadGa() {
    if (window.__mtmGaLoaded) return;
    var id = window.__mtmGaId;
    if (!id) return;
    window.__mtmGaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== "function") {
      window.gtag = function () {
        window.dataLayer.push(arguments);
      };
    }
    window.gtag("set", "ads_data_redaction", true);
    window.gtag("set", "url_passthrough", false);
    window.gtag("consent", "update", grantedSignals());
    window.gtag("js", new Date());
    var cfg = {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      anonymize_ip: true
    };
    var pageLocation = cleanPageLocation();
    if (pageLocation) cfg.page_location = pageLocation;
    window.gtag("config", id, cfg);
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id);
    document.head.appendChild(s);
  }

  function loadAds() {
    if (window.__mtmAdsLoaded) return;
    if (!window.__mtmAdsEnabled) return;
    var client = window.__mtmAdsClient;
    if (!client) return;
    window.__mtmAdsLoaded = true;
    var s = document.createElement("script");
    s.async = true;
    s.crossOrigin = "anonymous";
    s.src =
      "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" +
      encodeURIComponent(client);
    document.head.appendChild(s);
  }

  function clearGaCookies() {
    var host = location.hostname.replace(/^www\./, "");
    document.cookie.split(";").forEach(function (c) {
      var name = c.split("=")[0].trim();
      if (name === "_ga" || name.indexOf("_ga_") === 0) {
        ["", "; domain=." + host, "; domain=" + host].forEach(function (d) {
          document.cookie =
            name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + d;
        });
      }
    });
  }

  function hasGpc() {
    try {
      return navigator.globalPrivacyControl === true;
    } catch (e) {
      return false;
    }
  }

  var css =
    "#mtm-consent{position:fixed;left:0;right:0;bottom:0;z-index:50;background:#fff;color:#111;border-top:2px solid #0b3d5c;box-shadow:0 -2px 8px rgba(0,0,0,.12);padding:.75rem 1rem;font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}" +
    "#mtm-consent .in{max-width:64rem;margin:0 auto;display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;justify-content:space-between}" +
    "#mtm-consent p{margin:0;flex:1 1 22rem}#mtm-consent a{color:#0b3d5c;text-decoration:underline}" +
    "#mtm-consent .b{display:flex;gap:.5rem;flex-wrap:wrap}#mtm-consent button{font:inherit;padding:.45rem 1rem;border-radius:4px;border:2px solid #0b3d5c;cursor:pointer;min-height:44px}" +
    "#mtm-consent .acc{background:#0b3d5c;color:#fff}#mtm-consent .rej{background:#fff;color:#0b3d5c}" +
    "#mtm-consent button:focus-visible{outline:3px solid #b45309;outline-offset:2px}" +
    ".consent-link{background:none;border:0;padding:0;font:inherit;color:inherit;text-decoration:underline;cursor:pointer}";

  function ensureStyle() {
    if (document.getElementById("mtm-consent-css")) return;
    var s = document.createElement("style");
    s.id = "mtm-consent-css";
    s.textContent = css;
    document.head.appendChild(s);
  }

  function close() {
    var el = document.getElementById("mtm-consent");
    if (el) el.parentNode.removeChild(el);
  }

  function applyDenied() {
    gtagSafe("consent", "update", deniedSignals());
    clearGaCookies();
  }

  function choose(v) {
    if (hasGpc()) v = "denied";
    save(v);
    if (v === "granted") {
      loadGa();
      loadAds();
    } else {
      applyDenied();
    }
    close();
  }

  function show(focus) {
    ensureStyle();
    if (document.getElementById("mtm-consent")) return;
    var box = document.createElement("div");
    box.id = "mtm-consent";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "false");
    box.setAttribute("aria-label", "Cookie choices");
    box.setAttribute("aria-describedby", "mtm-consent-text");
    var gpcOn = hasGpc();
    var adsLine = window.__mtmAdsEnabled
      ? "Google Analytics and Google AdSense scripts load only after Accept. "
      : "Google Analytics loads only after Accept. AdSense is not currently served on this build. ";
    var gpcLine = gpcOn
      ? "Your browser sent Global Privacy Control, so nonessential cookies stay off. "
      : "";
    box.innerHTML =
      '<div class="in"><p id="mtm-consent-text">' +
      adsLine +
      gpcLine +
      "Reject keeps nonessential cookies off. Cloudflare Web Analytics (cookieless) runs either way. " +
      '<a href="/privacy/#google-analytics">Privacy Policy</a></p>' +
      '<div class="b"><button type="button" class="acc"' +
      (gpcOn ? " disabled" : "") +
      ">Accept</button>" +
      '<button type="button" class="rej">Reject</button></div></div>';
    box.querySelector(".acc").addEventListener("click", function () {
      choose("granted");
    });
    box.querySelector(".rej").addEventListener("click", function () {
      choose("denied");
    });
    document.body.appendChild(box);
    if (focus) box.querySelector(".rej").focus();
  }

  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("[data-consent-open]") : null;
    if (t) {
      e.preventDefault();
      show(true);
    }
  });

  function init() {
    ensureStyle();
    if (hasGpc()) {
      save("denied");
      applyDenied();
      return;
    }
    var v = read();
    if (v === "granted") {
      loadGa();
      loadAds();
    } else if (v === "denied") {
      applyDenied();
    } else {
      show(false);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
