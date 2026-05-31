import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import {
  clearToken,
  fetchCurrentHost,
  getStoredToken,
  isUnauthorizedError,
  storeToken,
} from "../lib/api";
import { HostAuthScreen } from "./host/HostAuthScreen";
import { HostDashboard } from "./host/HostDashboard";

export function HostPage() {
  const [token, setToken] = useState(getStoredToken);

  const handleAuthenticated = useCallback((next: string) => {
    storeToken(next);
    setToken(next);
  }, []);

  const handleLogout = useCallback(() => {
    clearToken();
    setToken("");
  }, []);

  if (!token) {
    return <HostAuthScreen onAuthenticated={handleAuthenticated} />;
  }

  return <HostSession token={token} onLogout={handleLogout} />;
}

interface HostSessionProps {
  token: string;
  onLogout: () => void;
}

function HostSession({ token, onLogout }: HostSessionProps) {
  const sessionQuery = useQuery({
    queryFn: () => fetchCurrentHost(token),
    queryKey: ["me", token],
    retry: false,
  });

  useEffect(() => {
    if (isUnauthorizedError(sessionQuery.error)) {
      onLogout();
    }
  }, [sessionQuery.error, onLogout]);

  if (sessionQuery.isPending) {
    return <CenteredNotice>Checking session...</CenteredNotice>;
  }

  if (sessionQuery.isError) {
    return (
      <CenteredNotice>Cannot reach the server. Check your connection and try again.</CenteredNotice>
    );
  }

  return <HostDashboard onLogout={onLogout} token={token} />;
}

function CenteredNotice({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 text-slate-600">
      <p className="text-sm">{children}</p>
    </main>
  );
}
