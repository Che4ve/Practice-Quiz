import type {
  CreateQuizRequestDto,
  QuizDto,
  QuizOptionInputDto,
  QuizQuestionInputDto,
} from "@quiz/shared";
import { GameStatus } from "@quiz/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FilePlus2, ListPlus, LogOut, Play, Plus, Save, SkipForward, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { createQuiz, isUnauthorizedError, listQuizzes, updateQuiz } from "../../lib/api";
import { socket } from "../../lib/socket";
import { useGameStore } from "../../store/game-store";
import { notifyToast } from "../../store/toast-store";

type EditableOption = QuizOptionInputDto & {
  clientId: string;
};

type EditableQuestion = Omit<QuizQuestionInputDto, "options"> & {
  clientId: string;
  options: EditableOption[];
};

const MAX_OPTIONS_PER_QUESTION = 6;
const MIN_OPTIONS_PER_QUESTION = 2;
const DEFAULT_TITLE = "Friday knowledge check";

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

const toEditableQuestions = (quiz: QuizDto): EditableQuestion[] =>
  quiz.questions.map((question) => ({
    clientId: clientId(),
    durationSeconds: question.durationSeconds,
    options: question.options.map((option) => ({
      clientId: clientId(),
      isCorrect: option.isCorrect,
      text: option.text,
    })),
    text: question.text,
  }));

interface HostDashboardProps {
  token: string;
  onLogout: () => void;
}

export function HostDashboard({ token, onLogout }: HostDashboardProps) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [questions, setQuestions] = useState<EditableQuestion[]>([blankQuestion()]);
  const [selectedQuizId, setSelectedQuizId] = useState("");
  const { bindSocket, clearError, error, question, roomState } = useGameStore();

  useEffect(() => {
    bindSocket();
  }, [bindSocket]);

  useEffect(() => {
    if (error) {
      notifyToast("error", error.message);
      clearError();
    }
  }, [error, clearError]);

  const quizzesQuery = useQuery({
    queryFn: () => listQuizzes(token),
    queryKey: ["quizzes", token],
  });

  const handleMutationError = (mutationError: unknown, fallback: string) => {
    if (isUnauthorizedError(mutationError)) {
      notifyToast("info", "Session expired. Please sign in again.");
      onLogout();
      return;
    }

    notifyToast("error", mutationError instanceof Error ? mutationError.message : fallback);
  };

  const createQuizMutation = useMutation({
    mutationFn: (input: CreateQuizRequestDto) => createQuiz(input, token),
    onError: (mutationError) => handleMutationError(mutationError, "Failed to create quiz"),
    onSuccess: (quiz) => {
      setSelectedQuizId(quiz.id);
      void queryClient.invalidateQueries({ queryKey: ["quizzes"] });
      notifyToast("success", "Quiz created.");
    },
  });

  const updateQuizMutation = useMutation({
    mutationFn: (input: { payload: CreateQuizRequestDto; quizId: string }) =>
      updateQuiz(input.quizId, input.payload, token),
    onError: (mutationError) => handleMutationError(mutationError, "Failed to update quiz"),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["quizzes"] });
      notifyToast("success", "Quiz updated.");
    },
  });

  useEffect(() => {
    if (isUnauthorizedError(quizzesQuery.error)) {
      onLogout();
    }
  }, [quizzesQuery.error, onLogout]);

  const selectedQuiz = quizzesQuery.data?.find((quiz) => quiz.id === selectedQuizId);
  const isEditing = Boolean(selectedQuiz);
  const isSaving = createQuizMutation.isPending || updateQuizMutation.isPending;
  const canControlRoom = Boolean(roomState?.roomCode);
  const gameStatus = roomState?.status;
  const canStartQuiz = canControlRoom && gameStatus === GameStatus.LOBBY;
  const canAdvanceGame =
    canControlRoom &&
    (gameStatus === GameStatus.QUESTION_ACTIVE ||
      gameStatus === GameStatus.QUESTION_REVEAL ||
      gameStatus === GameStatus.LEADERBOARD);
  const advanceButtonLabel = gameStatus === GameStatus.QUESTION_ACTIVE ? "End question" : "Next";

  const currentQuestionLabel = useMemo(() => {
    if (!question) {
      return "No active question";
    }

    return `${question.questionIndex + 1}/${question.totalQuestions}: ${question.question.text}`;
  }, [question]);

  const loadQuizIntoBuilder = (quiz: QuizDto) => {
    setSelectedQuizId(quiz.id);
    setTitle(quiz.title);
    setQuestions(toEditableQuestions(quiz));
  };

  const startNewQuiz = () => {
    setSelectedQuizId("");
    setTitle(DEFAULT_TITLE);
    setQuestions([blankQuestion()]);
  };

  const submitQuiz = (event: FormEvent) => {
    event.preventDefault();
    const payload: CreateQuizRequestDto = {
      questions: questions.map(toQuestionInput),
      title,
    };

    if (selectedQuiz) {
      updateQuizMutation.mutate({ payload, quizId: selectedQuiz.id });
      return;
    }

    createQuizMutation.mutate(payload);
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <header className="border-slate-200 border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="font-semibold text-2xl">Realtime Quiz Host</h1>
            <p className="text-slate-500 text-sm">Room {roomState?.roomCode ?? "not created"}</p>
          </div>
          <nav className="flex items-center gap-2">
            <a className="rounded-md px-3 py-2 text-sm hover:bg-slate-100" href="/player">
              Player view
            </a>
            <Button onClick={onLogout} type="button" variant="secondary">
              <LogOut size={16} />
              Logout
            </Button>
          </nav>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-6 py-6 lg:grid-cols-[380px_1fr]">
        <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-lg">Quizzes</h2>
            <Button onClick={startNewQuiz} type="button" variant="secondary">
              <FilePlus2 size={16} />
              New
            </Button>
          </div>
          <div className="mt-4 space-y-2">
            {(quizzesQuery.data ?? []).map((quiz) => (
              <button
                className={`focus-ring w-full rounded-md border px-3 py-2 text-left text-sm ${
                  selectedQuizId === quiz.id
                    ? "border-blue-500 bg-blue-50"
                    : "border-slate-200 bg-white"
                }`}
                key={quiz.id}
                onClick={() => loadQuizIntoBuilder(quiz)}
                type="button"
              >
                <span className="block font-medium">{quiz.title}</span>
                <span className="text-slate-500">{quiz.questions.length} questions</span>
              </button>
            ))}
            {quizzesQuery.data?.length === 0 ? (
              <p className="text-slate-500 text-sm">No quizzes yet. Create one with the builder.</p>
            ) : null}
          </div>
        </section>

        <section className="space-y-6">
          <form
            className="rounded-md border border-slate-200 bg-white p-4 shadow-sm"
            onSubmit={submitQuiz}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-lg">Quiz Builder</h2>
                <p className="text-slate-500 text-sm">
                  {isEditing ? `Editing "${selectedQuiz?.title}"` : "Creating a new quiz"}
                </p>
              </div>
              <Button disabled={isSaving} type="submit">
                <Save size={16} />
                {isEditing ? "Update" : "Save"}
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
                          name={`correct-${item.clientId}`}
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
                        {item.options.length > MIN_OPTIONS_PER_QUESTION ? (
                          <Button
                            aria-label="Remove option"
                            onClick={() => removeOption(questionIndex, optionIndex)}
                            type="button"
                            variant="secondary"
                          >
                            <Trash2 size={16} />
                          </Button>
                        ) : null}
                      </label>
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {item.options.length < MAX_OPTIONS_PER_QUESTION ? (
                      <Button
                        onClick={() => addOption(questionIndex)}
                        type="button"
                        variant="secondary"
                      >
                        <Plus size={16} />
                        Add option
                      </Button>
                    ) : null}
                    {questions.length > 1 ? (
                      <Button
                        onClick={() => removeQuestion(questionIndex)}
                        type="button"
                        variant="secondary"
                      >
                        <Trash2 size={16} />
                        Remove question
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
              <Button
                onClick={() => setQuestions((current) => [...current, blankQuestion()])}
                type="button"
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
                  disabled={!selectedQuizId}
                  onClick={() =>
                    socket.emit("host:createRoom", { accessToken: token, quizId: selectedQuizId })
                  }
                  variant="secondary"
                >
                  <Plus size={16} />
                  Room
                </Button>
                <Button
                  disabled={!canStartQuiz}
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
                  disabled={!canAdvanceGame}
                  onClick={() =>
                    socket.emit("host:nextQuestion", {
                      accessToken: token,
                      roomCode: roomState?.roomCode ?? "",
                    })
                  }
                  variant="warning"
                >
                  <SkipForward size={16} />
                  {advanceButtonLabel}
                </Button>
              </div>
            </div>

            {roomState?.roomCode ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-blue-200 bg-blue-50 px-4 py-3">
                <div>
                  <span className="block text-blue-700 text-xs uppercase">Room code</span>
                  <strong className="font-mono text-3xl text-blue-900 tracking-[0.3em]">
                    {roomState.roomCode}
                  </strong>
                </div>
                <Button
                  onClick={() => {
                    void navigator.clipboard?.writeText(roomState.roomCode);
                    notifyToast("info", "Room code copied.");
                  }}
                  variant="secondary"
                >
                  Copy
                </Button>
              </div>
            ) : null}

            {roomState ? (
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <Metric label="Status" value={roomState.status} />
                <Metric label="Players" value={String(roomState.players.length)} />
                <Metric label="Questions" value={String(roomState.totalQuestions)} />
              </div>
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

  function addOption(questionIndex: number) {
    setQuestions((current) =>
      current.map((question, currentQuestionIndex) =>
        currentQuestionIndex === questionIndex && question.options.length < MAX_OPTIONS_PER_QUESTION
          ? {
              ...question,
              options: [...question.options, { clientId: clientId(), isCorrect: false, text: "" }],
            }
          : question,
      ),
    );
  }

  function removeOption(questionIndex: number, optionIndex: number) {
    setQuestions((current) =>
      current.map((question, currentQuestionIndex) => {
        if (currentQuestionIndex !== questionIndex) {
          return question;
        }

        if (question.options.length <= MIN_OPTIONS_PER_QUESTION) {
          return question;
        }

        const options = question.options.filter(
          (_, currentOptionIndex) => currentOptionIndex !== optionIndex,
        );
        if (!options.some((option) => option.isCorrect) && options[0]) {
          options[0] = { ...options[0], isCorrect: true };
        }

        return { ...question, options };
      }),
    );
  }

  function removeQuestion(questionIndex: number) {
    setQuestions((current) =>
      current.length > 1
        ? current.filter((_, currentIndex) => currentIndex !== questionIndex)
        : current,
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
