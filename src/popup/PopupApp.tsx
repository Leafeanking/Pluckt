import type React from 'react';

export interface PopupAppProps {
  referenceTodayIso?: string;
}

export const PopupApp: React.FC<PopupAppProps> = () => {
  return <div data-testid="contract-unimplemented">PopupApp</div>;
};

export default PopupApp;
