import AppHeader from './components/AppHeader';
import AppWorkspace from './components/AppWorkspace';
import LogDrawer from './components/LogDrawer';
import { useAppState } from './hooks/useAppState';
import { buildWorkspaceProps } from './utils/workspaceProps';

export default function App() {
  const appState = useAppState();
  const workspaceProps = buildWorkspaceProps(appState);
  return (
    <div className="min-h-screen bg-slate-950 px-4 pb-44 pt-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <AppHeader
          rateLimit={appState.rateLimit}
          status={appState.status}
          onOpenSettings={() => appState.setUiField('modalOpen', true)}
        />
        <AppWorkspace {...workspaceProps} />
      </div>
      <LogDrawer
        logs={appState.logs}
        onClear={appState.clearAllLogs}
        onRefresh={appState.syncLogs}
      />
    </div>
  );
}
