#!/usr/bin/env node
// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.
/**
 * Executa um comando com `.grok/app-env.json` mesclado no ambiente dele.
 *
 * `dev`, `build` e `preview` passam por este invólucro, então o servidor de
 * desenvolvimento, o bundle compilado e o servidor de preview nunca discordam sobre
 * `VITE_AUTH_ENABLED` — uma divergência que só aparece como divergência da
 * saída do build muito depois. Qualquer coisa que inicie o Vite direto o contorna.
 *
 * Só chaves com prefixo `VITE_` são honradas: o arquivo carrega flags de build, não
 * um cofre de segredos, e só variáveis `VITE_` chegam ao navegador mesmo. Uma entrada
 * real de `process.env` sempre vence, então uma sobrescrita explícita ainda funciona.
 *
 * Essa precedência também significa que o arquivo governa só esta área de trabalho. Um build
 * publicado roda com o env de projeto do provedor, onde quem publica define
 * `VITE_AUTH_ENABLED` por conta própria (hoje, incondicionalmente `"true"`), então a flag
 * publicada é da plataforma, não deste arquivo.
 *
 * O Vite pega os valores porque `loadEnv` casa por prefixo entradas que já estão em
 * `process.env`, e por isso a mesclagem tem de acontecer antes de o Vite iniciar.
 */
import { spawn } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { constants as osConstants } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const APP_ENV_REL_PATH = ".grok/app-env.json";

const VITE_PREFIX = "VITE_";

/**
 * Interpreta um documento de app-env, mantendo só entradas string com prefixo `VITE_`.
 * Qualquer coisa ilegível é um ambiente vazio — uma área de trabalho sem o arquivo
 * deve se comportar exatamente como hoje (autenticação ligada, sem sobrescritas).
 */
export function parseAppEnv(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return {};
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const env = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (!key.startsWith(VITE_PREFIX)) continue;
    if (typeof value !== "string") continue;
    env[key] = value;
  }
  return env;
}

/** O env do app registrado em `root`, ou `{}` quando o arquivo está ausente. */
export function readAppEnv(root) {
  try {
    return parseAppEnv(readFileSync(join(root, APP_ENV_REL_PATH), "utf8"));
  } catch {
    return {};
  }
}

/** Valores do arquivo sob o ambiente do processo: uma sobrescrita explícita vence. */
export function mergeAppEnv(appEnv, processEnv) {
  return { ...appEnv, ...processEnv };
}

/**
 * Traduz o `exit` `(code, signal)` de um filho no status de saída deste processo.
 *
 * Não releve o sinal com `process.kill(process.pid, signal)`: sob
 * qemu-user (builds de imagem amd64 num host arm) um sinal dirigido a si mesmo é
 * entregue com frequência como SIGSEGV ao processo errado, o que derruba o
 * worker de teste e falha o build da imagem. `128 + signo` é o que um shell reporta
 * para um comando morto por sinal, então um `vite build` cancelado continua sendo falha.
 */
export function exitStatusFromChild(code, signal) {
  if (signal) {
    const signo = osConstants.signals[signal];
    return 128 + (typeof signo === "number" ? signo : 1);
  }
  return code ?? 1;
}

/** A raiz da área de trabalho (este arquivo vive em `<root>/scripts/`). */
export function projectRoot() {
  return dirname(dirname(fileURLToPath(import.meta.url)));
}

/**
 * Se `moduleUrl` é o script que o node foi pedido para executar.
 *
 * Os dois lados são resolvidos através de symlinks: o node faz realpath de `import.meta.url`
 * mas deixa `process.argv[1]` como foi digitado, então compará-los crus torna uma CLI
 * lançada por um caminho com symlink (`/tmp` no macOS) uma operação nula silenciosa.
 */
export function isMainModule(moduleUrl) {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(entry) === fileURLToPath(moduleUrl);
  } catch {
    return false;
  }
}

function main(argv) {
  const [command, ...args] = argv;
  if (!command) {
    console.error("usage: node scripts/with-app-env.mjs <command> [args…]");
    process.exit(2);
  }
  const env = mergeAppEnv(readAppEnv(projectRoot()), process.env);
  // No Windows o executável do Vite é vite.cmd, que o spawn só encontra passando pelo shell.
  const child = spawn(command, args, { stdio: "inherit", env, shell: process.platform === "win32" });
  // O servidor de desenvolvimento é de longa duração e é parado sinalizando este invólucro.
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.on(signal, () => child.kill(signal));
  }
  child.on("error", (err) => {
    console.error(`[with-app-env] failed to run ${command}:`, err?.message || err);
    process.exit(127);
  });
  child.on("exit", (code, signal) => {
    process.exit(exitStatusFromChild(code, signal));
  });
}

if (isMainModule(import.meta.url)) {
  main(process.argv.slice(2));
}
