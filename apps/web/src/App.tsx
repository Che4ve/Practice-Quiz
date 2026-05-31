import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Navigate, Route, BrowserRouter as Router, Routes } from "react-router-dom";
import { Toaster } from "./components/ui/toaster";
import { HostPage } from "./pages/HostPage";
import { PlayerPage } from "./pages/PlayerPage";

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <Routes>
          <Route element={<HostPage />} path="/host" />
          <Route element={<PlayerPage />} path="/player" />
          <Route element={<Navigate replace to="/host" />} path="*" />
        </Routes>
      </Router>
      <Toaster />
    </QueryClientProvider>
  );
}
