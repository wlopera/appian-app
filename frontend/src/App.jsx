import AppHeader from './components/AppHeader';
import AppWorkspace from './components/AppWorkspace';
import HistoryModal from './components/HistoryModal';
import LogDrawer from './components/LogDrawer';
import { useAppState } from './hooks/useAppState';
import { useTheme } from './hooks/useTheme';
import { buildWorkspaceProps } from './utils/workspaceProps';

export default function App() {
  const appState = useAppState();
  const { isDark, toggleTheme } = useTheme();
  const workspaceProps = buildWorkspaceProps(appState);

  return (
    <div className="theme-transition min-h-screen bg-[var(--bg-app)] px-4 pb-28 pt-6 text-[var(--text-primary)]">
      <div className="mx-auto max-w-6xl space-y-5">
        <AppHeader
          rateLimit={appState.rateLimit} status={appState.status} isDark={isDark}
          historyCount={appState.storyTurns.length} onToggleTheme={toggleTheme}
          onOpenHistory={() => appState.setUiField('historyOpen', true)}
          onOpenSettings={() => appState.setUiField('modalOpen', true)}
        />
        <AppWorkspace {...workspaceProps} />
      </div>
      <HistoryModal
        open={appState.ui.historyOpen} turns={appState.storyTurns}
        onClose={() => appState.setUiField('historyOpen', false)}
        onClearHistory={appState.clearStoryHistory}
      />
      <LogDrawer logs={appState.logs} onClear={appState.clearAllLogs} onRefresh={appState.syncLogs} />
    </div>
  );
}
