import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { registerServiceWorker } from '@/app/registerServiceWorker';
import { useUpdateBanner } from '@/stores/updateStore';
import '@/styles/index.css';

registerServiceWorker((apply) => useUpdateBanner.setState({ apply }));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
