import { useCallback } from 'react';
import * as haptics from '@/lib/haptics';

export function useHaptics() {
  const light = useCallback(() => {
    haptics.tap();
  }, []);

  const medium = useCallback(() => {
    haptics.tap();
  }, []);

  const heavy = useCallback(() => {
    haptics.tap();
  }, []);

  const success = useCallback(() => {
    haptics.success();
  }, []);

  const warning = useCallback(() => {
    haptics.warning();
  }, []);

  const error = useCallback(() => {
    haptics.error();
  }, []);

  return { light, medium, heavy, success, warning, error };
}
