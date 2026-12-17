if ('serviceWorker' in navigator) {
  const workers = navigator.serviceWorker;
  const build = '1797539321';
  let lastNotice = build;

  function showUpdate() {
    if (document.querySelector('.update-notice')) return;
    const notice = document.createElement('aside');
    notice.className = 'update-notice';
    notice.setAttribute('aria-label', 'Site update');
    notice.innerHTML = `
      <span role="status">New version available</span>
      <button type="button" class="refresh">Refresh</button>
      <button type="button" aria-label="Dismiss update">×</button>`;
    notice.querySelector('.refresh').onclick = () => location.reload();
    notice.querySelector('button:last-child').onclick = () => notice.remove();
    document.body.append(notice);
  }

  function checkBuild() {
    workers.controller?.postMessage('get-build');
  }
  workers.addEventListener('message', event => {
    if (event.source !== workers.controller || event.data?.type !== 'blog-build') return;
    if (event.data.build > lastNotice) {
      lastNotice = event.data.build;
      showUpdate();
    }
  });
  workers.addEventListener('controllerchange', checkBuild);

  if (!workers.controller && document.querySelector('.story')) {
    // On the first visit the article loaded before a worker could save it.
    workers.addEventListener('controllerchange', () => {
      fetch(location.pathname).catch(() => {});
    }, { once: true });
  }
  workers.register('/sw.js', { updateViaCache: 'none' })
    .then(async registration => {
      await workers.ready;
      checkBuild();

      function checkForUpdate() {
        if (document.hidden || !navigator.onLine || registration.installing) return;
        registration.update().catch(() => {});
      }
      setInterval(checkForUpdate, 5 * 60 * 1000);
      document.addEventListener('visibilitychange', checkForUpdate);
      window.addEventListener('online', checkForUpdate);
      window.addEventListener('pageshow', event => {
        if (event.persisted) {
          checkBuild();
          checkForUpdate();
        }
      });
    })
    .catch(error => console.warn('Blog updates unavailable', error));
}
