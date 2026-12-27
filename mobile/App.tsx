import { QueryClientProvider } from '@tanstack/react-query';
import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import BootSplash from 'react-native-bootsplash';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from './src/api/query';
import { Root } from './src/navigation/Root';
import { SessionProvider, useSession } from './src/session/Session';
import { CredentialsHost } from './src/ui/Credentials';
import { ToastHost } from './src/ui/toast';

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <SessionProvider>
          <StatusBar barStyle="light-content" />
          <Root />
          <CredentialsHost />
          <ToastHost />
          <Splash />
        </SessionProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}

/** Keeps the splash screen until it is known who is signed in. */
function Splash() {
  const { status } = useSession();
  useEffect(() => {
    if (status !== 'loading') BootSplash.hide({ fade: true });
  }, [status]);
  return null;
}
