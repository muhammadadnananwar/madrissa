/** Position for the staff check-in: "lat,lng", or "" when it is not allowed or takes too long. */
import Geolocation from '@react-native-community/geolocation';
import { PermissionsAndroid, Platform } from 'react-native';

Geolocation.setRNConfiguration({
  skipPermissionRequests: false,
  authorizationLevel: 'whenInUse',
  locationProvider: 'auto',
});

export async function position(): Promise<string> {
  if (Platform.OS === 'android') {
    const { ACCESS_FINE_LOCATION: fine, ACCESS_COARSE_LOCATION: coarse } = PermissionsAndroid.PERMISSIONS;
    const answer = await PermissionsAndroid.requestMultiple([fine, coarse]);
    if (answer[fine] !== 'granted' && answer[coarse] !== 'granted') return '';
  }
  return new Promise(resolve => {
    const limit = setTimeout(() => resolve(''), 8000); // checking in must not wait for the GPS
    const done = (text: string) => {
      clearTimeout(limit);
      resolve(text);
    };
    Geolocation.getCurrentPosition(
      p => done(`${p.coords.latitude.toFixed(5)},${p.coords.longitude.toFixed(5)}`),
      () => done(''),
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 60000 },
    );
  });
}
