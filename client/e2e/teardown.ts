import { execFileSync } from "node:child_process";
import { E2E_EMAIL_PREFIX } from "./constants";

export default function teardown(): void {
  execFileSync("npx", ["tsx", "--env-file=.env.local", "src/scripts/deleteUsers.ts", E2E_EMAIL_PREFIX], { cwd: "../server", stdio: "inherit" });
}
