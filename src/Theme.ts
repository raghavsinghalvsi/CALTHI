import './bg3d';

const THEME_KEY = 'calthi_theme';
const DB_NAME = 'calthi_docs_db';
const STORE_NAME = 'files';

function openWpDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getSavedWp(): Promise<any> {
  const db = await openWpDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get('calthi_wallpaper');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveWp(record: { id: string; name: string; type: string; size: number; blob: Blob }) {
  const db = await openWpDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function removeWp() {
  const db = await openWpDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete('calthi_wallpaper');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function initGlobalUI() {
  const themeBtn = document.getElementById('themeBtn');
  const wpClearBtn = document.getElementById('wpClearBtn');
  const wpInput = document.getElementById('wpInput') as HTMLInputElement | null;
  let currentWpUrl: string | null = null;

  // 1. Dark / Light Theme Sync
  const applySavedTheme = () => {
    const isLight = localStorage.getItem(THEME_KEY) === 'light';
    document.body.classList.toggle('light-mode', isLight);
    if (themeBtn) {
      themeBtn.textContent = isLight ? '🌙 Dark' : '☀ Light';
    }
  };

  if (themeBtn) {
    themeBtn.onclick = () => {
      const nextLight = !document.body.classList.contains('light-mode');
      localStorage.setItem(THEME_KEY, nextLight ? 'light' : 'dark');
      applySavedTheme();
    };
  }

  // 2. Wallpaper Sync Across Every HTML Page
  const applySavedWallpaper = async () => {
    try {
      const rec = await getSavedWp();
      if (currentWpUrl) URL.revokeObjectURL(currentWpUrl);
      if (!rec || !rec.blob) {
        document.body.style.backgroundImage = '';
        document.body.classList.remove('has-wallpaper');
        if (wpClearBtn) wpClearBtn.style.display = 'none';
        return;
      }
      currentWpUrl = URL.createObjectURL(rec.blob);
      document.body.style.backgroundImage = 'url("' + currentWpUrl + '")';
      document.body.classList.add('has-wallpaper');
      if (wpClearBtn) wpClearBtn.style.display = 'inline-block';
    } catch {}
  };

  if (wpInput) {
    wpInput.onchange = async () => {
      const file = wpInput.files && wpInput.files[0];
      if (!file) return;
      await saveWp({ id: 'calthi_wallpaper', name: file.name, type: file.type, size: file.size, blob: file });
      wpInput.value = '';
      await applySavedWallpaper();
    };
  }

  if (wpClearBtn) {
    wpClearBtn.onclick = async () => {
      await removeWp().catch(() => {});
      await applySavedWallpaper();
    };
  }

  applySavedTheme();
  applySavedWallpaper();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGlobalUI);
} else {
  initGlobalUI();
}
