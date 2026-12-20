export {};

const THEME_KEY = 'calthi_theme';

function initTheme() {
  const themeBtn = document.getElementById('themeBtn');

  function applySavedTheme() {
    const isLight = localStorage.getItem(THEME_KEY) === 'light';
    document.body.classList.toggle('light-mode', isLight);
    if (themeBtn) {
      themeBtn.textContent = isLight ? '🌙 Dark' : '☀ Light';
    }
  }

  if (themeBtn) {
    themeBtn.onclick = () => {
      const nextLight = !document.body.classList.contains('light-mode');
      localStorage.setItem(THEME_KEY, nextLight ? 'light' : 'dark');
      applySavedTheme();
    };
  }

  applySavedTheme();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTheme);
} else {
  initTheme();
}
