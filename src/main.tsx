import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      updateSW(true);
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      // Check for new deployed updates every 10 minutes and whenever user returns to the app
      window.setInterval(() => {
        registration.update().catch(() => {});
      }, 10 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          registration.update().catch(() => {});
        }
      });
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
