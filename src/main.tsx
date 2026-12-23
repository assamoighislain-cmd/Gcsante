import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

const UPDATE_CHECK_INTERVAL_MS = 10 * 60 * 1000;
const UPDATE_CHECK_MIN_GAP_MS = 2 * 60 * 1000;

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let lastCheckAt = 0;

  registerSW({
    immediate: true,
    // Prevent abrupt mid-work reload: the updated service worker downloads and
    // activates silently in the background and serves on the next natural reload.
    onNeedReload() {
      window.dispatchEvent(new CustomEvent('gcsante:app-update-ready'));
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;

      const checkSilently = () => {
        if (!navigator.onLine) return;
        const now = Date.now();
        if (now - lastCheckAt < UPDATE_CHECK_MIN_GAP_MS) return;
        lastCheckAt = now;
        void registration.update().catch(() => {
          // Silent background check: ignore transient network errors
        });
      };

      window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          checkSilently();
        }
      }, UPDATE_CHECK_INTERVAL_MS);

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          checkSilently();
        }
      });

      window.addEventListener('online', checkSilently);
    },
    onRegisterError(err) {
      console.warn('Service worker registration skipped:', err);
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
