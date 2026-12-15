/* =====================================================================================
   [MODULE 8] Main Bootstrap (v5.1 應用程式入口點)
   ===================================================================================== */
window.addEventListener('DOMContentLoaded', () => {
  FXOverlay.init();
  initThreeScene();
  renderEntryModels();
  renderEntryTalents();
  renderSetupTeams();
  renderEmoteButtons();
  setupStatusInspectorHandlers();
  syncSettingsUI();
  animateLoop();
  NetworkAdapter.init();
});
