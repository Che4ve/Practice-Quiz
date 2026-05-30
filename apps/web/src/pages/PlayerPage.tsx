import { GameStatus } from "@quiz/shared";
import { Trophy } from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { getPlayerId } from "../lib/player-id";
import { socket } from "../lib/socket";
import { useGameStore } from "../store/game-store";

export function PlayerPage() {
  const [roomCode, setRoomCode] = useState("");
  const [nickname, setNickname] = useState("Ada");
  const [answeredQuestionId, setAnsweredQuestionId] = useState("");
  const playerId = useMemo(getPlayerId, []);
  const { bindSocket, error, finished, leaderboard, question, reveal, roomState } = useGameStore();

  useEffect(() => {
    bindSocket();
  }, [bindSocket]);

  useEffect(() => {
    if (question?.question.id) {
      setAnsweredQuestionId("");
    }
  }, [question?.question.id]);

  const activeRoomCode = roomState?.roomCode ?? roomCode.trim().toUpperCase();
  const isQuestionActive = roomState?.status === GameStatus.QUESTION_ACTIVE && question;
  const correctOptionIds = new Set(reveal?.correctOptionIds ?? []);

  const joinRoom = (event: FormEvent) => {
    event.preventDefault();
    socket.emit("player:joinRoom", {
      nickname,
      playerId,
      roomCode: roomCode.trim().toUpperCase(),
    });
  };

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-950">
      <header className="border-zinc-200 border-b bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="font-semibold text-2xl">Realtime Quiz Player</h1>
            <p className="text-sm text-zinc-500">Room {roomState?.roomCode ?? "not joined"}</p>
          </div>
          <nav className="flex gap-2">
            <a className="rounded-md px-3 py-2 text-sm hover:bg-zinc-100" href="/host">
              Host
            </a>
            <a className="rounded-md px-3 py-2 text-sm hover:bg-zinc-100" href="/player">
              Player
            </a>
          </nav>
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl gap-6 px-6 py-6 lg:grid-cols-[340px_1fr]">
        <form
          className="rounded-md border border-zinc-200 bg-white p-4 shadow-sm"
          onSubmit={joinRoom}
        >
          <h2 className="font-semibold text-lg">Join Room</h2>
          <div className="mt-4 space-y-3">
            <Input
              maxLength={6}
              onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
              placeholder="Room code"
              value={roomCode}
            />
            <Input
              onChange={(event) => setNickname(event.target.value)}
              placeholder="Nickname"
              value={nickname}
            />
            <Button className="w-full" type="submit">
              Join
            </Button>
          </div>
          {error ? (
            <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-red-700 text-sm">
              {error.message}
            </p>
          ) : null}
        </form>

        <section className="space-y-6">
          <div className="rounded-md border border-zinc-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold text-lg">
                {question ? question.question.text : "Waiting"}
              </h2>
              <span className="rounded-md bg-emerald-50 px-2 py-1 text-emerald-700 text-sm">
                {roomState?.status ?? GameStatus.LOBBY}
              </span>
            </div>

            {isQuestionActive ? (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {question.question.options.map((option) => (
                  <Button
                    className="h-auto min-h-14 justify-start whitespace-normal px-4 py-3 text-left"
                    disabled={answeredQuestionId === question.question.id}
                    key={option.id}
                    onClick={() => {
                      socket.emit("player:submitAnswer", {
                        optionId: option.id,
                        playerId,
                        questionId: question.question.id,
                        roomCode: activeRoomCode,
                      });
                      setAnsweredQuestionId(question.question.id);
                    }}
                    variant="secondary"
                  >
                    {option.text}
                  </Button>
                ))}
              </div>
            ) : null}

            {reveal ? (
              <div className="mt-4 grid gap-2 md:grid-cols-2">
                {question?.question.options.map((option) => (
                  <div
                    className={`rounded-md border px-3 py-2 text-sm ${
                      correctOptionIds.has(option.id)
                        ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                        : "border-zinc-200 bg-zinc-50"
                    }`}
                    key={option.id}
                  >
                    {option.text}
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="rounded-md border border-zinc-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <Trophy size={18} />
              <h2 className="font-semibold text-lg">
                {finished ? "Final Results" : "Leaderboard"}
              </h2>
            </div>
            <div className="mt-4 divide-y divide-zinc-100">
              {(leaderboard?.entries ?? []).map((entry) => (
                <div
                  className="grid grid-cols-[48px_1fr_80px] items-center py-2 text-sm"
                  key={entry.playerId}
                >
                  <span className="font-semibold">#{entry.rank}</span>
                  <span>{entry.nickname}</span>
                  <span className="text-right font-semibold">{entry.score}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
