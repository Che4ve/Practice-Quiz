import type { CreateQuizRequestDto, QuizOptionInputDto, QuizQuestionInputDto } from "@quiz/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ListPlus, LogIn, Play, Plus, Save, SkipForward } from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  createQuiz,
  getStoredToken,
  listQuizzes,
  loginHost,
  registerHost,
  storeToken,
} from "../lib/api";
import { socket } from "../lib/socket";
import { useGameStore } from "../store/game-store";

type EditableOption = QuizOptionInputDto & {
  clientId: string;
};

type EditableQuestion = Omit<QuizQuestionInputDto, "options"> & {
  clientId: string;
  options: EditableOption[];
};

const clientId = () => `client-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const blankQuestion = (): EditableQuestion => ({
  clientId: clientId(),
  durationSeconds: 20,
  options: [
    { clientId: clientId(), isCorrect: true, text: "" },
    { clientId: clientId(), isCorrect: false, text: "" },
  ],
  text: "",
});

export function HostPage() {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("host@example.com");
  const [password, setPassword] = useState("correct-password");
  const [token, setToken] = useState(getStoredToken());
  const [title, setTitle] = useState("Friday knowledge check");
  const [questions, setQuestions] = useState<EditableQuestion[]>([blankQuestion()]);
  const [selectedQuizId, setSelectedQuizId] = useState("");
  const { bindSocket, error, question, roomState } = useGameStore();

  useEffect(() => {
    bindSocket();
  }, [bindSocket]);

  const quizzesQuery = useQuery({
    enabled: Boolean(token),
    queryFn: () => listQuizzes(token),
    queryKey: ["quizzes", token],
  });

  const authMutation = useMutation({
    mutationFn: (mode: "login" | "register") =>
      mode === "login" ? loginHost({ email, password }) : registerHost({ email, password }),
    onSuccess: (result) => {
      storeToken(result.accessToken);
      setToken(result.accessToken);
      void queryClient.invalidateQueries({ queryKey: ["quizzes"] });
    },
  });

  const createQuizMutation = useMutation({
    mutationFn: (input: CreateQuizRequestDto) => createQuiz(input, token),
    onSuccess: (quiz) => {
      setSelectedQuizId(quiz.id);
      void queryClient.invalidateQueries({ queryKey: ["quizzes"] });
    },
  });

  const activeQuizId = selectedQuizId || quizzesQuery.data?.[0]?.id || "";
  const canControlRoom = Boolean(token && roomState?.roomCode);

  const currentQuestionLabel = useMemo(() => {
    if (!question) {
      return "No active question";
    }

    return `${question.questionIndex + 1}/${question.totalQuestions}: ${question.question.text}`;
  }, [question]);

  const submitQuiz = (event: FormEvent) => {
    event.preventDefault();
    createQuizMutation.mutate({
      questions: questions.map(toQuestionInput),
      title,
    });
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <header className="border-slate-200 border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="font-semibold text-2xl">Realtime Quiz Host</h1>
            <p className="text-slate-500 text-sm">Room {roomState?.roomCode ?? "not created"}</p>
          </div>
          <nav className="flex gap-2">
            <a className="rounded-md px-3 py-2 text-sm hover:bg-slate-100" href="/host">
              Host
            </a>
            <a className="rounded-md px-3 py-2 text-sm hover:bg-slate-100" href="/player">
              Player
            </a>
          </nav>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-6 py-6 lg:grid-cols-[380px_1fr]">
        <section className="space-y-6">
          <form
            className="rounded-md border border-slate-200 bg-white p-4 shadow-sm"
            onSubmit={(event) => event.preventDefault()}
          >
            <h2 className="font-semibold text-lg">Host Account</h2>
            <div className="mt-4 space-y-3">
              <Input
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Email"
                type="email"
                value={email}
              />
              <Input
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Password"
                type="password"
                value={password}
              />
              <div className="grid grid-cols-2 gap-2">
                <Button onClick={() => authMutation.mutate("login")} type="submit">
                  <LogIn size={16} />
                  Login
                </Button>
                <Button
                  onClick={() => authMutation.mutate("register")}
                  type="submit"
                  variant="secondary"
                >
                  <Plus size={16} />
                  Register
                </Button>
              </div>
            </div>
          </form>

          <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="font-semibold text-lg">Quizzes</h2>
            <div className="mt-4 space-y-2">
              {(quizzesQuery.data ?? []).map((quiz) => (
                <button
                  className={`focus-ring w-full rounded-md border px-3 py-2 text-left text-sm ${
                    activeQuizId === quiz.id
                      ? "border-blue-500 bg-blue-50"
                      : "border-slate-200 bg-white"
                  }`}
                  key={quiz.id}
                  onClick={() => setSelectedQuizId(quiz.id)}
                  type="button"
                >
                  <span className="block font-medium">{quiz.title}</span>
                  <span className="text-slate-500">{quiz.questions.length} questions</span>
                </button>
              ))}
            </div>
          </section>
        </section>

        <section className="space-y-6">
          <form
            className="rounded-md border border-slate-200 bg-white p-4 shadow-sm"
            onSubmit={submitQuiz}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold text-lg">Quiz Builder</h2>
              <Button disabled={!token || createQuizMutation.isPending} type="submit">
                <Save size={16} />
                Save
              </Button>
            </div>
            <div className="mt-4 space-y-4">
              <Input
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Quiz title"
                value={title}
              />
              {questions.map((item, questionIndex) => (
                <div className="rounded-md border border-slate-200 p-3" key={item.clientId}>
                  <div className="grid gap-3 md:grid-cols-[1fr_120px]">
                    <Input
                      onChange={(event) =>
                        updateQuestion(questionIndex, { text: event.target.value })
                      }
                      placeholder="Question"
                      value={item.text}
                    />
                    <Input
                      min={5}
                      onChange={(event) =>
                        updateQuestion(questionIndex, {
                          durationSeconds: Number(event.target.value),
                        })
                      }
                      type="number"
                      value={item.durationSeconds ?? 20}
                    />
                  </div>
                  <div className="mt-3 grid gap-2 md:grid-cols-2">
                    {item.options.map((option, optionIndex) => (
                      <label
                        className="flex items-center gap-2 rounded-md border border-slate-200 p-2"
                        key={option.clientId}
                      >
                        <input
                          checked={option.isCorrect}
                          name={`correct-${questionIndex}`}
                          onChange={() => setCorrectOption(questionIndex, optionIndex)}
                          type="radio"
                        />
                        <Input
                          onChange={(event) =>
                            updateOption(questionIndex, optionIndex, event.target.value)
                          }
                          placeholder={`Option ${optionIndex + 1}`}
                          value={option.text}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <Button
                onClick={() => setQuestions((current) => [...current, blankQuestion()])}
                variant="secondary"
              >
                <ListPlus size={16} />
                Add Question
              </Button>
            </div>
          </form>

          <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-lg">Room Control</h2>
                <p className="text-slate-500 text-sm">{currentQuestionLabel}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={!token || !activeQuizId}
                  onClick={() =>
                    socket.emit("host:createRoom", { accessToken: token, quizId: activeQuizId })
                  }
                  variant="secondary"
                >
                  <Plus size={16} />
                  Room
                </Button>
                <Button
                  disabled={!canControlRoom}
                  onClick={() =>
                    socket.emit("host:startQuiz", {
                      accessToken: token,
                      roomCode: roomState?.roomCode ?? "",
                    })
                  }
                >
                  <Play size={16} />
                  Start
                </Button>
                <Button
                  disabled={!canControlRoom}
                  onClick={() =>
                    socket.emit("host:nextQuestion", {
                      accessToken: token,
                      roomCode: roomState?.roomCode ?? "",
                    })
                  }
                  variant="warning"
                >
                  <SkipForward size={16} />
                  Next
                </Button>
              </div>
            </div>

            {roomState ? (
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <Metric label="Status" value={roomState.status} />
                <Metric label="Players" value={String(roomState.players.length)} />
                <Metric label="Questions" value={String(roomState.totalQuestions)} />
              </div>
            ) : null}

            {error ? (
              <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-red-700 text-sm">
                {error.message}
              </p>
            ) : null}
          </section>
        </section>
      </div>
    </main>
  );

  function updateQuestion(index: number, patch: Partial<QuizQuestionInputDto>) {
    setQuestions((current) =>
      current.map((question, currentIndex) =>
        currentIndex === index ? { ...question, ...patch } : question,
      ),
    );
  }

  function updateOption(questionIndex: number, optionIndex: number, text: string) {
    setQuestions((current) =>
      current.map((question, currentQuestionIndex) =>
        currentQuestionIndex === questionIndex
          ? {
              ...question,
              options: question.options.map((option, currentOptionIndex) =>
                currentOptionIndex === optionIndex ? { ...option, text } : option,
              ),
            }
          : question,
      ),
    );
  }

  function setCorrectOption(questionIndex: number, optionIndex: number) {
    setQuestions((current) =>
      current.map((question, currentQuestionIndex) =>
        currentQuestionIndex === questionIndex
          ? {
              ...question,
              options: question.options.map((option, currentOptionIndex) => ({
                ...option,
                isCorrect: currentOptionIndex === optionIndex,
              })),
            }
          : question,
      ),
    );
  }
}

function toQuestionInput(question: EditableQuestion): QuizQuestionInputDto {
  return {
    durationSeconds: question.durationSeconds,
    options: question.options.map((option) => ({
      isCorrect: option.isCorrect,
      text: option.text,
    })),
    text: question.text,
  };
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
      <span className="block text-slate-500 text-xs uppercase">{label}</span>
      <strong className="text-sm">{value}</strong>
    </div>
  );
}
