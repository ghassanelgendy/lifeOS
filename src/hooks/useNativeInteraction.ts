import { useCallback } from 'react';
import { triggerHaptics } from '../lib/nativeBridge';

export function useNativeInteraction() {
  const triggerLightTap = useCallback(async () => {
    await triggerHaptics('light');
  }, []);

  const triggerMediumTap = useCallback(async () => {
    await triggerHaptics('medium');
  }, []);

  const triggerHeavyTap = useCallback(async () => {
    await triggerHaptics('heavy');
  }, []);

  const triggerSelectionChange = useCallback(async () => {
    await triggerHaptics('selection');
  }, []);

  const triggerSuccessTap = useCallback(async () => {
    await triggerHaptics('success');
  }, []);

  const triggerErrorTap = useCallback(async () => {
    await triggerHaptics('error');
  }, []);

  const pressProps = useCallback(
    (onClickAction?: (e: React.MouseEvent) => void, mode: 'tap' | 'select' | 'success' = 'tap') => {
      return {
        onTouchStart: () => {
          if (mode === 'tap') void triggerLightTap();
          if (mode === 'select') void triggerSelectionChange();
        },
        onClick: (e: React.MouseEvent) => {
          if (mode === 'success') void triggerSuccessTap();
          if (onClickAction) onClickAction(e);
        },
      };
    },
    [triggerLightTap, triggerSelectionChange, triggerSuccessTap]
  );

  return {
    triggerLightTap,
    triggerMediumTap,
    triggerHeavyTap,
    triggerSelectionChange,
    triggerSuccessTap,
    triggerErrorTap,
    pressProps,
  };
}
