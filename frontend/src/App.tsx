import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppRoutes } from './routes';
import { AuthProvider } from './auth/AuthProvider';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { I18nProvider } from './i18n/DomTranslationObserver';
import { AuthTransitionOverlay } from './components/auth/AuthTransitionOverlay';
import { useLiquidGlassSpotlight } from './components/common/MotionPrimitives';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { FeedbackProvider } from './context/FeedbackContext';

const MotionConfiguredApp: React.FC = () => {
  const { siteSettings } = useTheme();
  useLiquidGlassSpotlight(siteSettings.reduceMotion);

  return (
    <MotionConfig reducedMotion={siteSettings.reduceMotion ? 'always' : 'user'}>
      <FeedbackProvider>
        <ErrorBoundary variant="app">
          <I18nProvider>
            <BrowserRouter>
              <AuthProvider>
                <AppRoutes />
                <AuthTransitionOverlay />
              </AuthProvider>
            </BrowserRouter>
          </I18nProvider>
        </ErrorBoundary>
      </FeedbackProvider>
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
