import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { Buffer } from 'buffer';
window.Buffer = Buffer;

import { Connect } from '@stacks/connect-react';
import { AppConfig, UserSession } from '@stacks/connect';

// --- Create the userSession here, at the top level ---
const appConfig = new AppConfig(['store_write', 'publish_data']);
export const userSession = new UserSession({ appConfig });
// --------------------------------------------------------

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <Connect
      authOptions={{
        appDetails: {
          name: 'SmartLC Platform',
          icon: window.location.origin + '/logo.png',
        },
        redirectTo: '/',
        onFinish: () => {
          window.location.reload();
        },
        userSession, // Pass the created userSession here
      }}
    >
      <App />
    </Connect>
  </React.StrictMode>
);