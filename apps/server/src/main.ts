import { buildApp } from "./app";

export const serverBootstrapSmoke = "server-ready";

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "0.0.0.0";

if (process.env.NODE_ENV !== "test") {
  const app = buildApp();
  await app.listen({ host, port });
}
