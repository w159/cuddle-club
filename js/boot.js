window.PP = window.PP || {};
PP.boot();
// Offline support needs http(s); opening index.html from disk keeps working without it.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('./sw.js').catch(err => console.warn('Offline mode unavailable:', err));
}
// END boot.js
