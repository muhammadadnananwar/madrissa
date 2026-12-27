import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { confirm } from './Sheet';

/** Ask before leaving a screen that holds changes which were not saved. */
export function useUnsaved(dirty: boolean, question = 'Leave without saving?') {
  const nav = useNavigation();
  usePreventRemove(dirty, async ({ data }) => {
    if (await confirm(question, 'Leave', true)) nav.dispatch(data.action);
  });
}
