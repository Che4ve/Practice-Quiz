# Realtime Quiz MVP

MVP web application for live interactive quizzes.

## Stack

- Monorepo: pnpm workspaces.
- Frontend: React, TypeScript, Vite, React Router, Zustand, TanStack Query, Tailwind, shadcn-style components, Socket.IO client.
- Backend: Node, TypeScript, Fastify, Socket.IO, Prisma, PostgreSQL.
- Shared contracts: `packages/shared`.
- Quality: Biome and Vitest.

## Domain defaults

- Question duration defaults to 20 seconds.
- Scoring: an incorrect answer is `0`; a correct answer is
  `500 + floor(500 * remainingMs / durationMs)`, capped at `1000`.
- Room codes are 6 uppercase alphanumeric characters.
- Only the first answer for an active question is scored.
- Server timestamps and deadlines are authoritative.
- Players are anonymous; `playerId` is stored in browser `localStorage`.

## Local commands

```bash
pnpm install
pnpm biome check .
pnpm vitest run
pnpm build
```

## Docker

```bash
docker compose up --build
```

The application is served from `http://localhost:3000`; PostgreSQL runs inside the compose network and Prisma migrations are applied on container start.
