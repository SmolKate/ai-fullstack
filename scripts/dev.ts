#!/usr/bin/env -S deno run -A
// Локальный запуск бота: стек Supabase, ngrok, Edge Functions, вебхук и health-check.
//
//   deno task dev          — поднять всё и остаться в foreground
//   deno task dev:check    — только показать план, ничего не запускать
//
// Команды start/serve/tunnel/webhook/health запускаются через deno task,
// поэтому совпадают с тем, что ты запускаешь вручную.
//
// Скрипт переиспользует уже запущенные Supabase, ngrok и functions serve,
// если они здоровы. Останавливает только то, что запустил сам.

const ROOT = decodeURIComponent(new URL("..", import.meta.url).pathname)
  .replace(/\/+$/, "");
const SUPABASE_DIR = `${ROOT}/supabase`;
const ENV_PATH = `${SUPABASE_DIR}/.env`;
const CONFIG_PATH = `${SUPABASE_DIR}/config.toml`;

const REQUIRED_SERVICES = [
  "db",
  "kong",
  "analytics",
  "vector",
  "pg_meta",
  "studio",
];
const REQUIRED_ENV = [
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_WEBHOOK_SECRET",
  "WEATHER_API_KEY",
];
const NGROK_API = "http://127.0.0.1:4040/api/tunnels";

interface StartedProcess {
  name: string;
  process: Deno.ChildProcess;
  status: Promise<Deno.CommandStatus>;
}

interface Tunnel {
  public_url: string;
  proto: string;
  config?: { addr?: string };
}

interface TunnelResult {
  publicUrl: string;
  process?: Deno.ChildProcess;
  owned: boolean;
}

interface ServeResult {
  process?: Deno.ChildProcess;
  status?: Promise<Deno.CommandStatus>;
  owned: boolean;
  exited: () => boolean;
}

const started: StartedProcess[] = [];
let shuttingDown = false;

function log(message: string): void {
  console.log(`[dev] ${message}`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function run(
  command: string,
  args: string[],
  options: { cwd?: string; inherit?: boolean } = {},
): Promise<string> {
  const output = await new Deno.Command(command, {
    args,
    cwd: options.cwd,
    env: { DO_NOT_TRACK: "1" },
    stdout: options.inherit ? "inherit" : "piped",
    stderr: options.inherit ? "inherit" : "piped",
  }).output();

  if (!output.success) {
    const stderr = options.inherit
      ? ""
      : new TextDecoder().decode(output.stderr).trim();
    throw new Error(
      `${command} ${args.join(" ")} завершился с кодом ${output.code}${
        stderr ? `: ${stderr}` : ""
      }`,
    );
  }

  return options.inherit ? "" : new TextDecoder().decode(output.stdout);
}

const DENO = Deno.execPath();

async function runTask(name: string, inherit = false): Promise<string> {
  const output = await new Deno.Command(DENO, {
    args: ["task", name],
    cwd: ROOT,
    env: { DO_NOT_TRACK: "1" },
    stdout: inherit ? "inherit" : "piped",
    stderr: inherit ? "inherit" : "piped",
  }).output();

  if (!output.success) {
    const stderr = inherit
      ? ""
      : new TextDecoder().decode(output.stderr).trim();
    throw new Error(
      `deno task ${name} завершился с кодом ${output.code}${
        stderr ? `: ${stderr}` : ""
      }`,
    );
  }

  return inherit ? "" : new TextDecoder().decode(output.stdout);
}

function spawnTask(name: string): Deno.ChildProcess {
  return new Deno.Command(DENO, {
    args: ["task", name],
    cwd: ROOT,
    env: { DO_NOT_TRACK: "1" },
    stdout: "inherit",
    stderr: "inherit",
  }).spawn();
}

async function dockerContainerNames(): Promise<string[]> {
  try {
    const output = await run("docker", ["ps", "--format", "{{.Names}}"]);
    return output.split("\n").map((line) => line.trim()).filter(Boolean);
  } catch (error) {
    throw new Error(
      `Docker недоступен. Запусти Docker Desktop. ${
        error instanceof Error ? error.message : error
      }`,
    );
  }
}

async function readProjectConfig(): Promise<
  { projectId: string; apiPort: number }
> {
  let text: string;
  try {
    text = await Deno.readTextFile(CONFIG_PATH);
  } catch {
    throw new Error(`не найден ${CONFIG_PATH}`);
  }

  const projectId = /^project_id\s*=\s*"([^"]+)"/m.exec(text)?.[1] ??
    "supabase";
  const apiBlock = text.match(/^\[api\][^\n]*\n([\s\S]*?)(?=^\[|\z)/m)?.[1] ??
    "";
  const apiPort = Number(/^\s*port\s*=\s*(\d+)/m.exec(apiBlock)?.[1] ?? 54321);
  return { projectId, apiPort };
}

function parseEnv(text: string): Map<string, string> {
  const values = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) continue;
    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values.set(match[1], value);
  }
  return values;
}

function setEnvValue(
  text: string,
  key: string,
  value: string,
): { text: string; changed: boolean } {
  const pattern = new RegExp(`^\\s*${key}\\s*=.*$`, "m");
  if (pattern.test(text)) {
    const updated = text.replace(pattern, `${key}=${value}`);
    return { text: updated, changed: updated !== text };
  }

  const separator = text.length === 0 || text.endsWith("\n") ? "" : "\n";
  return { text: `${text}${separator}${key}=${value}\n`, changed: true };
}

function isTargetAddress(address: string | undefined, port: number): boolean {
  if (!address) return false;
  const clean = address.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return clean === `localhost:${port}` ||
    clean === `127.0.0.1:${port}` ||
    clean === `[::1]:${port}`;
}

type TunnelState =
  | { kind: "unreachable" }
  | { kind: "error"; status: number }
  | { kind: "ok"; tunnel: Tunnel | null };

async function getTunnelState(port: number): Promise<TunnelState> {
  try {
    const response = await fetch(NGROK_API, {
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return { kind: "error", status: response.status };

    const data = await response.json() as { tunnels?: Tunnel[] };
    const tunnel = data.tunnels?.find((item) =>
      item.proto === "https" && isTargetAddress(item.config?.addr, port)
    ) ?? null;
    return { kind: "ok", tunnel };
  } catch {
    return { kind: "unreachable" };
  }
}

async function ensureTunnel(apiPort: number): Promise<TunnelResult> {
  const state = await getTunnelState(apiPort);

  if (state.kind === "ok" && state.tunnel) {
    log(`туннель уже есть: ${state.tunnel.public_url}`);
    return {
      publicUrl: state.tunnel.public_url.replace(/\/+$/, ""),
      owned: false,
    };
  }

  if (state.kind === "ok" && !state.tunnel) {
    throw new Error(
      `ngrok уже запущен, но туннеля на порт ${apiPort} нет. ` +
        "Останови ngrok и запусти скрипт снова.",
    );
  }

  if (state.kind === "error") {
    throw new Error(`ngrok API ответил HTTP ${state.status}`);
  }

  log(`туннеля нет — запускаю ngrok http ${apiPort}`);
  let process: Deno.ChildProcess;
  try {
    process = spawnTask("tunnel:dev");
  } catch (error) {
    throw new Error(
      `не удалось запустить ngrok: ${
        error instanceof Error ? error.message : error
      }`,
    );
  }

  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const next = await getTunnelState(apiPort);
    if (next.kind === "ok" && next.tunnel) {
      log(`туннель готов: ${next.tunnel.public_url}`);
      return {
        publicUrl: next.tunnel.public_url.replace(/\/+$/, ""),
        process,
        owned: true,
      };
    }
    await sleep(500);
  }

  try {
    process.kill("SIGINT");
  } catch {
    // уже завершился
  }
  await process.status;
  throw new Error("ngrok не поднял туннель за 20 секунд");
}

async function ensureStack(projectId: string): Promise<void> {
  const required = REQUIRED_SERVICES.map((service) =>
    `supabase_${service}_${projectId}`
  );
  let names = await dockerContainerNames();
  let missing = required.filter((name) => !names.includes(name));

  if (missing.length === 0) {
    log("Supabase уже запущен.");
    return;
  }

  log(`не хватает контейнеров (${missing.join(", ")}) — запускаю Supabase...`);
  await runTask("start:dev", true);

  names = await dockerContainerNames();
  missing = required.filter((name) => !names.includes(name));
  if (missing.length > 0) {
    throw new Error(`стек не поднялся: нет ${missing.join(", ")}`);
  }
  log("Supabase запущен.");
}

async function ensureServe(
  edgeName: string,
  expectedEnv: Map<string, string>,
): Promise<ServeResult> {
  const names = await dockerContainerNames();
  const running = names.includes(edgeName);

  const containerEnv = new Map<string, string>();
  if (running) {
    try {
      const envOutput = await run("docker", [
        "inspect",
        edgeName,
        "--format",
        "{{range .Config.Env}}{{println .}}{{end}}",
      ]);
      for (const line of envOutput.split("\n")) {
        const entry = line.trim();
        const separator = entry.indexOf("=");
        if (separator > 0) {
          containerEnv.set(
            entry.slice(0, separator),
            entry.slice(separator + 1),
          );
        }
      }
    } catch {
      // не удалось прочитать env — считаем, что нужен перезапуск
    }
  }

  const mismatched = running
    ? [...expectedEnv]
      .filter(([key, value]) => containerEnv.get(key) !== value)
      .map(([key]) => key)
    : [];

  if (running && mismatched.length === 0) {
    log(
      "functions serve уже запущен с актуальными настройками — переиспользую.",
    );
    return { owned: false, exited: () => false };
  }

  if (running) {
    log(
      `functions serve устарел (изменились: ${
        mismatched.join(", ")
      }) — перезапускаю...`,
    );
    try {
      await run("docker", ["rm", "-f", edgeName]);
    } catch {
      // контейнера уже нет
    }
    await sleep(500);
  } else {
    log("запускаю functions serve...");
  }

  const process = spawnTask("serve:dev");

  let exited = false;
  const status = process.status.then((result) => {
    exited = true;
    return result;
  });

  return { process, status, owned: true, exited: () => exited };
}

async function waitForHealth(
  apiUrl: string,
  serve: ServeResult,
): Promise<void> {
  const deadline = Date.now() + 120_000;
  let lastError = "";

  while (Date.now() < deadline) {
    if (serve.exited()) {
      throw new Error("functions serve завершился до готовности");
    }

    try {
      const response = await fetch(`${apiUrl}/functions/v1/telegram-bot`, {
        signal: AbortSignal.timeout(5000),
      });
      const text = await response.text();
      let body: { ok?: boolean } | null = null;
      try {
        body = JSON.parse(text) as { ok?: boolean };
      } catch {
        // не JSON — сохраним текст ошибки
      }
      if (response.ok && body?.ok) return;
      lastError = `HTTP ${response.status}: ${text.slice(0, 300)}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }

    await sleep(500);
  }

  throw new Error(
    `health-check не прошёл за 120 секунд. Последний ответ: ${lastError}`,
  );
}

async function registerWebhook(): Promise<string> {
  log(
    "внимание: у Telegram один вебхук на токен — локальный URL заменит текущий.",
  );
  log("регистрирую вебхук в Telegram...");
  const text = (await runTask("webhook:dev")).trim();
  let body: { ok?: boolean; webhook?: string } | null = null;
  try {
    body = JSON.parse(text) as { ok?: boolean; webhook?: string };
  } catch {
    // оставим текст в ошибке
  }

  if (!body?.ok) {
    throw new Error(`не удалось зарегистрировать вебхук: ${text}`);
  }

  return body.webhook ?? "ok";
}

async function checkHealth(): Promise<void> {
  const text = (await runTask("health:dev")).trim();
  let body: { ok?: boolean } | null = null;
  try {
    body = JSON.parse(text) as { ok?: boolean };
  } catch {
    // проверим ниже
  }
  if (!body?.ok) {
    throw new Error(`health-check вернул неожиданный ответ: ${text}`);
  }

  log(`health-check: ${text}`);
}

async function stopStarted(): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;

  if (started.length === 0) return;

  log("останавливаю запущенные процессы...");
  for (const item of started) {
    try {
      item.process.kill("SIGINT");
    } catch {
      // уже завершился
    }
  }
  await Promise.allSettled(started.map((item) => item.status));
  started.length = 0;
}

async function shutdown(code: number): Promise<void> {
  await stopStarted();
  log("стек Supabase оставлен запущенным; остановить: deno task stop:dev");
  Deno.exit(code);
}

async function dryRun(): Promise<void> {
  const { projectId, apiPort } = await readProjectConfig();
  const required = REQUIRED_SERVICES.map((service) =>
    `supabase_${service}_${projectId}`
  );
  const names = await dockerContainerNames();
  const missing = required.filter((name) => !names.includes(name));

  log(
    `[dry-run] стек: ${
      missing.length > 0
        ? `запустил бы deno task start:dev (нет ${missing.join(", ")})`
        : "уже запущен"
    }`,
  );

  const tunnelState = await getTunnelState(apiPort);
  const tunnel = tunnelState.kind === "ok" ? tunnelState.tunnel : null;
  if (tunnelState.kind === "unreachable") {
    log(`[dry-run] туннель: запустил бы deno task tunnel:dev`);
  } else if (!tunnel) {
    log("[dry-run] туннель: ngrok запущен, но не на нужный порт");
  } else {
    log(`[dry-run] туннель: уже есть ${tunnel.public_url}`);
  }

  let envText = "";
  try {
    envText = await Deno.readTextFile(ENV_PATH);
  } catch {
    log("[dry-run] .env не найден");
  }

  if (envText && tunnel) {
    const expected = `${
      tunnel.public_url.replace(/\/+$/, "")
    }/functions/v1/telegram-bot`;
    const updated = setEnvValue(envText, "TELEGRAM_WEBHOOK_URL", expected);
    log(
      `[dry-run] .env: ${
        updated.changed
          ? `обновил бы TELEGRAM_WEBHOOK_URL на ${expected}`
          : "TELEGRAM_WEBHOOK_URL уже актуален"
      }`,
    );
  }

  const edgeName = `supabase_edge_runtime_${projectId}`;
  log(
    `[dry-run] serve: ${
      names.includes(edgeName)
        ? "edge runtime уже запущен; проверил бы env"
        : "запустил бы deno task serve:dev"
    }`,
  );
  log("[dry-run] затем: deno task webhook:dev и deno task health:dev");
}

async function main(): Promise<void> {
  if (Deno.args.includes("--dry-run")) {
    await dryRun();
    return;
  }

  const { projectId, apiPort } = await readProjectConfig();
  const apiUrl = `http://127.0.0.1:${apiPort}`;

  await ensureStack(projectId);

  let envText: string;
  try {
    envText = await Deno.readTextFile(ENV_PATH);
  } catch {
    throw new Error(`нет ${ENV_PATH}. Создай его из supabase/.env.example.`);
  }

  const env = parseEnv(envText);
  const missingEnv = REQUIRED_ENV.filter((key) => !env.get(key));
  if (missingEnv.length > 0) {
    throw new Error(`в supabase/.env не заданы: ${missingEnv.join(", ")}`);
  }

  const placeholders = REQUIRED_ENV.filter((key) => {
    const value = env.get(key) ?? "";
    return value.includes("<") || value.includes("your-") ||
      value.includes("...");
  });
  if (placeholders.length > 0) {
    throw new Error(
      `в supabase/.env остались заглушки: ${placeholders.join(", ")}`,
    );
  }

  const tunnel = await ensureTunnel(apiPort);
  if (tunnel.process) {
    started.push({
      name: "ngrok",
      process: tunnel.process,
      status: tunnel.process.status,
    });
  }

  const webhookUrl = `${tunnel.publicUrl}/functions/v1/telegram-bot`;

  const updated = setEnvValue(envText, "TELEGRAM_WEBHOOK_URL", webhookUrl);
  if (updated.changed) {
    await Deno.writeTextFile(ENV_PATH, updated.text);
    log("обновил TELEGRAM_WEBHOOK_URL в supabase/.env.");
  } else {
    log("TELEGRAM_WEBHOOK_URL уже актуален.");
  }

  const expectedEnv = new Map<string, string>();
  for (const key of REQUIRED_ENV) {
    expectedEnv.set(key, env.get(key) ?? "");
  }
  expectedEnv.set("TELEGRAM_WEBHOOK_URL", webhookUrl);

  const edgeName = `supabase_edge_runtime_${projectId}`;
  const serve = await ensureServe(edgeName, expectedEnv);
  if (serve.owned && serve.process && serve.status) {
    started.push({
      name: "functions serve",
      process: serve.process,
      status: serve.status,
    });
  }

  await waitForHealth(apiUrl, serve);
  const registered = await registerWebhook();
  log(`вебхук: ${registered}`);
  await checkHealth();

  if (started.length === 0) {
    log("всё уже было запущено; вебхук и health-check обновлены.");
    return;
  }

  log(
    `бот работает. Ctrl+C — остановить: ${
      started.map((item) => item.name).join(", ")
    }.`,
  );

  Deno.addSignalListener("SIGINT", () => void shutdown(0));
  Deno.addSignalListener("SIGTERM", () => void shutdown(0));

  const finished = await Promise.race(
    started.map(async (item) => ({ item, status: await item.status })),
  );
  console.error(
    `[dev] ${finished.item.name} завершился с кодом ${finished.status.code}.`,
  );
  await shutdown(finished.status.code ?? 1);
}

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    console.error(`[dev] ✖ ${error instanceof Error ? error.message : error}`);
    await stopStarted();
    Deno.exit(1);
  }
}
