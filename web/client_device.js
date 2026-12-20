// Browser capabilities only. Never infer identity from these values or probe
// for fingerprints. Storage and optional browser APIs can be unavailable.
(() => {
  let transient;
  function id() {
    const key = 'evil_space_device_id_v1';
    try {
      const saved = localStorage.getItem(key);
      if (/^[A-Za-z0-9_-]{16,100}$/.test(saved || '')) return saved;
    } catch {}
    transient ||= 'dev_' + crypto.randomUUID();
    try {
      localStorage.setItem(key, transient);
    } catch {}
    return transient;
  }
  const pref = 'evil_device_choice_v1';
  let preference;
  window.evilDeviceAllowed = () => {
    try {
      return preference ?? localStorage.getItem(pref) !== 'off';
    } catch {
      return preference ?? false;
    }
  };
  window.evilDeviceChoice = (enabled) => {
    preference = enabled;
    try {
      localStorage.setItem(pref, enabled ? 'on' : 'off');
    } catch {}
    try {
      if (parent !== window && parent.location.origin === location.origin) parent.evilDeviceChoice?.(enabled);
    } catch {}
  };
  window.evilDevice = () => {
    try {
      const n = navigator;
      if (
        !window.evilDeviceAllowed() ||
        n.globalPrivacyControl ||
        n.doNotTrack === '1' ||
        location.pathname.startsWith('/admin')
      )
        return null;
      const ua = n.userAgent,
        data = n.userAgentData;
      const browser =
        ua.match(/(?:EdgA?|EdgiOS|OPR|SamsungBrowser|FxiOS|Firefox|CriOS|Chrome)\/[\d.]+/)?.[0] ||
        ua.match(/Version\/([\d.]+).*Safari/)?.[1]?.replace(/^/, 'Safari/');
      const ios = /iPad|iPhone|iPod/.test(ua) || (n.platform === 'MacIntel' && n.maxTouchPoints > 1);
      const mobile = data?.mobile ?? /Mobile|iPhone/i.test(ua);
      const tablet =
        /iPad|Tablet/.test(ua) || (ios && !/iPhone|iPod/.test(ua)) || (/Android/.test(ua) && !mobile);
      return {
        deviceId: id(),
        platform: n.platform,
        userAgent: ua,
        language: n.language,
        timezoneOffsetMinutes: -new Date().getTimezoneOffset(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        screenWidth: screen.width,
        screenHeight: screen.height,
        viewportWidth: innerWidth,
        viewportHeight: innerHeight,
        pixelRatio: devicePixelRatio,
        touchPoints: n.maxTouchPoints,
        hardwareConcurrency: n.hardwareConcurrency,
        vendor: n.vendor,
        browser,
        os: data?.platform || (ios ? 'iOS / iPadOS' : ua.match(/Android|Windows|Mac OS X|Linux|CrOS/)?.[0]),
        deviceType: tablet ? 'Tablet' : mobile ? 'Mobile' : 'Desktop',
        colorDepth: screen.colorDepth,
        orientation: screen.orientation?.type || (innerWidth > innerHeight ? 'landscape' : 'portrait'),
        memoryGB: n.deviceMemory,
        network: n.connection?.effectiveType,
        mode: matchMedia('(display-mode: standalone)').matches || n.standalone ? 'PWA' : 'Browser',
        colorScheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
        referrer: document.referrer ? new URL(document.referrer).origin : '',
      };
    } catch {
      return null;
    }
  };
  // Correlate the initiating browser with a Telegram booking, never the
  // hardware running Telegram. Retain the direct link if offline.
  window.evilBookingSuffix = () => {
    try {
      const device = window.evilDevice();
      if (!device) return '';
      const ticket = crypto.randomUUID().replaceAll('-', '');
      fetch('/api/public/desk-device', {
        method: 'POST',
        keepalive: true,
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticket, device }),
      }).catch(() => {});
      return '_' + ticket;
    } catch {
      return '';
    }
  };
  document.addEventListener(
    'click',
    (event) => {
      const a = event.target.closest?.('a[href^="https://t.me/"]');
      if (!a || !/^book_\d{8}_(en|vi|ru)$/.test(new URL(a.href).searchParams.get('start'))) return;
      const base = a.href;
      a.href += window.evilBookingSuffix();
      setTimeout(() => {
        if (a.href.startsWith(base)) a.href = base;
      }, 0);
    },
    true,
  );
})();
