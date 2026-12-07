import type React from 'react';

export interface SidePanelAppProps {
  referenceTodayIso?: string;
}

export const SidePanelApp: React.FC<SidePanelAppProps> = () => {
  return <div data-testid="contract-unimplemented">SidePanelApp</div>;
};

export default SidePanelApp;
