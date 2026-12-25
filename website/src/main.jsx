import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { Toaster } from 'react-hot-toast';
import App from './App';
import { SiteProvider, useSite } from './context/SiteContext';
import './index.css';

/** Notifications on the reading side of the page: top-right in English, top-left in Urdu (RTL). */
function SiteToaster() {
  const { isRtl } = useSite();
  return (
    <Toaster
      position={isRtl ? 'top-left' : 'top-right'}
      toastOptions={{
        style: { borderRadius: '14px', background: '#25104A', color: '#fff', fontSize: '14px', lineHeight: isRtl ? 2 : 1.4 },
        success: { iconTheme: { primary: '#E9BE3B', secondary: '#25104A' } },
      }}
    />
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider>
      <BrowserRouter>
        <SiteProvider>
          <App />
          <SiteToaster />
        </SiteProvider>
      </BrowserRouter>
    </HelmetProvider>
  </React.StrictMode>,
);
