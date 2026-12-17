/* Shows the entrance on the first visit to the home page in a browser session, before the first
   paint (so the home page never flashes first). Deep links are never gated. ?intro=0 skips it. */
(function () {
  try {
    var path = location.pathname;
    var skip = /[?&]intro=0\b/.test(location.search);
    if ((path === '/' || path === '/index.html') && !skip && !sessionStorage.getItem('rbd-entered')) {
      document.documentElement.classList.add('intro-pending');
    }
  } catch (e) {
    /* storage blocked: no entrance */
  }
})();
