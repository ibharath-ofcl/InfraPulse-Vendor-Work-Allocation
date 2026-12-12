import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppRoutes } from './routes';
import { AuthProvider } from './auth/AuthProvider';
import { ThemeProvider, useTheme } from './context/ThemeContext';

const MotionConfiguredApp: React.FC = () => {
  const { siteSettings } = useTheme();
  return (
    <MotionConfig reducedMotion={siteSettings.reduceMotion ? 'always' : 'user'}>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <MotionConfiguredApp />
    </ThemeProvider>
  );
};

export default App;
