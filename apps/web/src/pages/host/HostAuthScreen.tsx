import type { AuthResponseDto } from "@quiz/shared";
import { useMutation } from "@tanstack/react-query";
import { LogIn, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { loginHost, registerHost } from "../../lib/api";
import { notifyToast } from "../../store/toast-store";

interface HostAuthScreenProps {
  onAuthenticated: (token: string) => void;
}

export function HostAuthScreen({ onAuthenticated }: HostAuthScreenProps) {
  const [email, setEmail] = useState("host@example.com");
  const [password, setPassword] = useState("correct-password");

  const authMutation = useMutation({
    mutationFn: (mode: "login" | "register") =>
      mode === "login" ? loginHost({ email, password }) : registerHost({ email, password }),
    onSuccess: (result: AuthResponseDto, mode) => {
      notifyToast("success", mode === "login" ? "Signed in." : "Account created.");
      onAuthenticated(result.accessToken);
    },
  });

  const errorMessage = authMutation.error instanceof Error ? authMutation.error.message : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 text-slate-950">
      <form
        className="w-full max-w-md rounded-md border border-slate-200 bg-white p-6 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault();
          authMutation.mutate("login");
        }}
      >
        <h1 className="font-semibold text-2xl">Realtime Quiz Host</h1>
        <p className="mt-1 text-slate-500 text-sm">
          Sign in or create an account to build and run quizzes.
        </p>

        <div className="mt-6 space-y-3">
          <Input
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Email"
            type="email"
            value={email}
          />
          <Input
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password (min 8 characters)"
            type="password"
            value={password}
          />
          <div className="grid grid-cols-2 gap-2">
            <Button disabled={authMutation.isPending} type="submit">
              <LogIn size={16} />
              Login
            </Button>
            <Button
              disabled={authMutation.isPending}
              onClick={() => authMutation.mutate("register")}
              type="button"
              variant="secondary"
            >
              <Plus size={16} />
              Register
            </Button>
          </div>
        </div>

        {errorMessage ? (
          <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-red-700 text-sm">{errorMessage}</p>
        ) : null}
      </form>
    </main>
  );
}
