/* =====================================================================================
   [MODULE 8] Main Bootstrap (v4.2 應用程式入口點)
   ===================================================================================== */
window.addEventListener('DOMContentLoaded', () => {
  FXOverlay.init();
  initThreeScene();
  renderEntryModels();
  renderEntryTalents();
  renderSetupTeams();
  renderEmoteButtons();
  syncSettingsUI();
  animateLoop();
  NetworkAdapter.init();
});
