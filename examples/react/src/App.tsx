import { UiProvider } from '@najimu/ui/react';

import Plan from './Plan';

export default function App() {
  return (
    <UiProvider theme="system">
      <Plan />
    </UiProvider>
  );
}
