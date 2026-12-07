import React from 'react';
import { Platform, StatusBar } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GlobalProvider } from './src/context/GlobalContext';
import { colors } from './src/theme';
import AppNavigator from './src/navigation/AppNavigator';
import { AppAlertProvider } from './src/components/AppAlert';

const App: React.FC = () => {

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppAlertProvider>
        <SafeAreaProvider>
          <GlobalProvider>
            <StatusBar hidden={Platform.isTV} barStyle="light-content" backgroundColor={colors.background} />
            <AppNavigator />
          </GlobalProvider>
        </SafeAreaProvider>
      </AppAlertProvider>
    </GestureHandlerRootView>
  );
};

export default App;
