/* =====================================================================================
   [MODULE 8] Main Bootstrap (v2.0 應用程式入口點)
   ===================================================================================== */
window.addEventListener('DOMContentLoaded', () => {
  initThreeScene();
  renderEntryTalents();
  renderSetupTeams();
  renderEmoteButtons();
  syncSettingsUI();
  animateLoop();
  NetworkAdapter.init();
});
