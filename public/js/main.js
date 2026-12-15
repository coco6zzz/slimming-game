/* =====================================================================================
   [MODULE 8] Main Bootstrap (v3.5 應用程式入口點)
   ===================================================================================== */
window.addEventListener('DOMContentLoaded', () => {
  FXOverlay.init();
  initThreeScene();
  renderEntryTalents();
  renderSetupTeams();
  renderEmoteButtons();
  syncSettingsUI();
  animateLoop();
  NetworkAdapter.init();
});
