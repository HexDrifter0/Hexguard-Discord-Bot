/* Keeps animations cheap on slow machines: pauses looping animations that are
   off screen and flags low-end devices so CSS can lighten blur. Nothing is removed. */
(function () {
  var d = document.documentElement;
  var cores = navigator.hardwareConcurrency || 8;
  var mem = navigator.deviceMemory || 8;
  if (cores <= 4 || mem <= 4) d.classList.add('lite');
  if (!('IntersectionObserver' in window)) return;
  function scan() {
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        entries[i].target.classList.toggle('anim-off', !entries[i].isIntersecting);
      }
    }, { rootMargin: '150px' });
    var all = document.body.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) {
      var cs = getComputedStyle(all[i]);
      if (cs.animationName !== 'none' && cs.animationIterationCount.indexOf('infinite') > -1 &&
          cs.position !== 'fixed') io.observe(all[i]);
    }
  }
  if ('requestIdleCallback' in window) requestIdleCallback(scan, { timeout: 2500 });
  else setTimeout(scan, 1500);
})();
