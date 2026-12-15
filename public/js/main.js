/* =====================================================================================
   [MODULE 8] Main Bootstrap (應用程式入口點)
   ===================================================================================== */
window.addEventListener('DOMContentLoaded', () => {
  initThreeScene();
  renderSetupTeams();
  animateLoop();
  NetworkAdapter.init();
});
