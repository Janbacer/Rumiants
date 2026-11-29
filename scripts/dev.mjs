// Arrenca el servidor (:8787) i la web (:5173) alhora, també a Windows
// (on `a & b` a npm no les executa en paral·lel). Ctrl+C les atura totes dues.
import { spawn } from "node:child_process";

const fills = ["@mangala/server", "@mangala/web"].map((w) =>
  spawn("npm", ["run", "dev", "-w", w], { stdio: "inherit", shell: true }),
);

const atura = () => {
  for (const f of fills) if (!f.killed) f.kill();
  process.exit();
};
process.on("SIGINT", atura);
process.on("SIGTERM", atura);
for (const f of fills) f.on("exit", (codi) => codi && codi !== 0 && atura());
