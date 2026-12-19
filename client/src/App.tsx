import { Loader2 } from 'lucide-react';
import { BrandLogo } from './components/BrandLogo.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { ChatWorkspacePage } from './pages/ChatWorkspacePage.tsx';

function AppRouter() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#212121] text-neutral-300">
        <BrandLogo size="lg" className="mb-4" />
        <div className="flex items-center gap-2 text-sm text-neutral-400">
          <Loader2 className="h-4 w-4 animate-spin text-white/80" />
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
