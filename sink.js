// Going from one page to another is a dive: the view sinks to a deeper model and rises to a shallower one, while one colour fades into the next.
// Browsers without page transitions, and people who asked for less motion, just get the next page.
document.head.insertAdjacentHTML('beforeend', `<style>
@media (prefers-reduced-motion: no-preference) {
  @view-transition { navigation: auto; }
  .nav { view-transition-name: nav; }
  ::view-transition-old(root), ::view-transition-new(root) { animation-duration: 1.1s; animation-timing-function: cubic-bezier(.45, .05, .25, 1); }
  ::view-transition-group(nav) { animation-duration: .5s; }
  .sink::view-transition-old(root) { animation-name: sink-out; } .sink::view-transition-new(root) { animation-name: sink-in; }
  .rise::view-transition-old(root) { animation-name: rise-out; } .rise::view-transition-new(root) { animation-name: rise-in; }
}
@keyframes sink-out { 68% { opacity: 0; } to { transform: translateY(-22%) scale(1.45); opacity: 0; } } @keyframes sink-in { from { transform: translateY(22%) scale(1.45); opacity: 0; } 28% { opacity: 0; } }
@keyframes rise-out { 68% { opacity: 0; } to { transform: translateY(22%) scale(1.45); opacity: 0; } } @keyframes rise-in { from { transform: translateY(-22%) scale(1.45); opacity: 0; } 28% { opacity: 0; } }
</style>`);
addEventListener('pagereveal', e => {
  const deep = Math.max(0, ['', 'sunlight', 'twilight', 'midnight', 'abyssal', 'hadal'].indexOf(location.pathname.split('/').pop().replace(/-article|\.html/g, ''))), c = document.documentElement.classList; let was = null;
  try { was = sessionStorage.getItem('deep'); sessionStorage.setItem('deep', deep) } catch { }
  c.remove('sink', 'rise'); if (e.viewTransition && was !== null && +was !== deep) { c.add(deep > was ? 'sink' : 'rise'); e.viewTransition.finished.finally(() => c.remove('sink', 'rise')) }
});
