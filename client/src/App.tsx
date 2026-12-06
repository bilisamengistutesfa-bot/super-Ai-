import { Loader2, Sparkles } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { ChatWorkspacePage } from './pages/ChatWorkspacePage.tsx';

function AppRouter() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-zinc-950 text-zinc-300">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900">
          <Sparkles className="h-5 w-5 text-indigo-400" />
        </div>
        <div className="flex items-center gap-2 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
          <span>Loading Super AI…</span>
        </div>
      </div>
    );
  }

  return user ? <ChatWorkspacePage /> : <AuthPage />;
}

export function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}

export default App;
