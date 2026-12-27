/** Choosing files and photos to send, and opening or sharing files. */
import { errorCodes, isErrorWithCode, keepLocalCopy, pick } from '@react-native-documents/picker';
import { Linking, PermissionsAndroid, Platform } from 'react-native';
import { type ImagePickerResponse, launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { API_URL, type Upload } from '../api/client';
import { toast } from '../ui/toast';

const MAX_MB = 25; // the server refuses more than 50 MB; phones on mobile data fail long before that

function check(file: Upload): Upload | null {
  if (file.size && file.size > MAX_MB * 1024 * 1024) {
    toast(`This file is larger than ${MAX_MB} MB. Please choose a smaller one.`, 'error');
    return null;
  }
  return file;
}

const photo = { mediaType: 'photo', maxWidth: 2000, maxHeight: 2000, quality: 0.8 } as const;
function fromImage(r: ImagePickerResponse): Upload | null {
  if (r.didCancel) return null;
  const a = r.assets?.[0];
  if (r.errorCode || !a?.uri) {
    toast(
      r.errorCode === 'permission'
        ? 'Allow the camera in the phone settings to take a photo.'
        : r.errorMessage || 'The photo could not be opened.',
      'error',
    );
    return null;
  }
  const type = a.type || 'image/jpeg';
  return check({
    uri: a.uri,
    name: `photo-${Date.now()}.${type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg'}`,
    type,
    size: a.fileSize,
  });
}
export async function takePhoto() {
  if (Platform.OS === 'android') {
    const ok = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
    if (ok !== PermissionsAndroid.RESULTS.GRANTED) return fromImage({ errorCode: 'permission' });
  }
  return fromImage(await launchCamera({ ...photo, saveToPhotos: false }));
}
export const choosePhoto = async () => fromImage(await launchImageLibrary({ ...photo, selectionLimit: 1 }));

export async function chooseFile(): Promise<Upload | null> {
  try {
    const [f] = await pick({ mode: 'import' });
    const name = f.name || `file-${Date.now()}`;
    // a private copy, so the upload still works when the file's own app closes access to it
    const [copy] = await keepLocalCopy({ files: [{ uri: f.uri, fileName: name }], destination: 'cachesDirectory' });
    const uri = copy.status === 'success' ? copy.localUri : f.uri;
    return check({ uri, name, type: f.type || 'application/octet-stream', size: f.size });
  } catch (e) {
    if (!isErrorWithCode(e) || e.code !== errorCodes.OPERATION_CANCELED)
      toast('The file could not be opened.', 'error');
    return null;
  }
}

/** Open a web address, a file of the portal, a phone number… in the app of the phone that handles it. */
export async function openUrl(url: string) {
  try {
    await Linking.openURL(url.startsWith('/') ? `${API_URL}${url}` : url);
  } catch {
    toast('No app on this phone can open this.', 'error');
  }
}
export const callNumber = (phone: string) => openUrl(`tel:${phone.replace(/[^\d+]/g, '')}`);
export const isImage = (url: any) => /\.(jpe?g|png|webp|gif)(\?|$)/i.test(String(url || ''));
