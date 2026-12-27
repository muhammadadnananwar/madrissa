import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackNavigationOptions } from '@react-navigation/native-stack';
import React from 'react';
import { ChangePassword, EditProfile, Profile } from '../screens/account/Profile';
import { Forgot, Login } from '../screens/account/Login';
import { Home } from '../screens/home/Home';
import { Modules } from '../screens/home/Modules';
import { Notifications, useUnread } from '../screens/home/Notifications';
import { useModules, useSession } from '../session/Session';
import { Empty } from '../ui/basics';
import { Boundary } from '../ui/Boundary';
import { Icon } from '../ui/Icon';
import { colors, fonts } from '../ui/theme';
import { ownersOf } from './modules';
import { screens } from './screens';
import type { RootParams, TabParams } from './types';

const Stack = createNativeStackNavigator<RootParams>();
const Tab = createBottomTabNavigator<TabParams>();

const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.brand700,
    background: colors.bg,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
  },
};
const bar = {
  headerStyle: { backgroundColor: colors.brand900 },
  headerTintColor: colors.white,
  headerTitleStyle: { fontFamily: fonts.semibold, fontSize: 17 },
  headerShadowVisible: false,
};
const stackOptions: NativeStackNavigationOptions = {
  ...bar,
  headerBackButtonDisplayMode: 'minimal',
  contentStyle: { backgroundColor: colors.bg },
  statusBarStyle: 'light',
  orientation: 'portrait',
};

/** A module can be switched off while one of its screens is open. The API refuses its data; this says why. */
function ModuleGate({ name, params, children }: { name: string; params: any; children: React.ReactElement }) {
  const { has } = useModules();
  const owners = ownersOf(name, params);
  if (!owners || owners.some(has)) return children;
  return <Empty icon="lock" text="This module is not available in the mobile app. Please use the web portal." />;
}

const gated = ({ children, route }: { children: React.ReactElement; route: { name: string; params?: any } }) => (
  <ModuleGate name={route.name} params={route.params}>
    <Boundary>{children}</Boundary>
  </ModuleGate>
);

const guarded = ({ children }: { children: React.ReactElement }) => <Boundary>{children}</Boundary>;

const tabIcon = (name: string) =>
  function TabIcon({ color, focused }: { color: string; focused: boolean }) {
    return <Icon name={name} color={color} size={23} width={focused ? 2.2 : 1.8} />;
  };

function Tabs() {
  const { has } = useModules();
  const unread = useUnread();
  const Messages = screens.Messages.component;
  return (
    <Tab.Navigator
      screenLayout={guarded}
      screenOptions={{
        ...bar,
        headerTitleAlign: 'left',
        tabBarActiveTintColor: colors.brand700,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarBadgeStyle: {
          backgroundColor: colors.danger,
          color: colors.white,
          fontFamily: fonts.semibold,
          fontSize: 11,
        },
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tab.Screen name="Home" component={Home} options={{ headerShown: false, tabBarIcon: tabIcon('home') }} />
      <Tab.Screen name="Modules" component={Modules} options={{ tabBarIcon: tabIcon('grid') }} />
      {has('messages') ? (
        <Tab.Screen name="Messages" component={Messages} options={{ tabBarIcon: tabIcon('mail') }} />
      ) : null}
      <Tab.Screen
        name="Notifications"
        component={Notifications}
        options={{
          title: 'Notifications',
          tabBarLabel: 'Alerts',
          tabBarIcon: tabIcon('bell'),
          tabBarBadge: unread ? (unread > 99 ? '99+' : unread) : undefined,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={Profile}
        options={{ title: 'My profile', tabBarLabel: 'Profile', tabBarIcon: tabIcon('users') }}
      />
    </Tab.Navigator>
  );
}

export function Root() {
  const { status, user } = useSession();
  if (status === 'loading') return null; // the splash screen is still showing
  const names = Object.keys(screens).filter(n => n !== 'Messages') as (keyof RootParams)[];
  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={stackOptions}>
        {status === 'out' ? (
          <>
            <Stack.Screen name="Login" component={Login} options={{ headerShown: false }} />
            <Stack.Screen name="Forgot" component={Forgot} options={{ title: 'Reset password' }} />
          </>
        ) : user?.must_change_password ? (
          <Stack.Screen name="ChangePassword" component={ChangePassword} options={{ title: 'Choose a new password' }} />
        ) : (
          <Stack.Group screenLayout={gated}>
            <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
            <Stack.Screen name="EditProfile" component={EditProfile} options={{ title: 'My details' }} />
            <Stack.Screen name="ChangePassword" component={ChangePassword} options={{ title: 'Change password' }} />
            {names.map(n => (
              <Stack.Screen
                key={n}
                name={n}
                component={screens[n as string].component}
                options={{ title: screens[n as string].title, ...screens[n as string].options }}
              />
            ))}
          </Stack.Group>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
