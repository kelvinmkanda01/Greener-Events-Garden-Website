import "dotenv/config";
import argon2 from "argon2";
import { stdin, stdout } from "node:process";
import { emitKeypressEvents } from "node:readline";

function readHiddenPassword(): Promise<string> {
  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    throw new Error("Run this command in an interactive terminal so the password can be hidden.");
  }

  return new Promise((resolve, reject) => {
    let password = "";
    emitKeypressEvents(stdin);
    stdin.setRawMode(true);
    stdin.resume();
    stdout.write("Admin password (hidden): ");

    const finish = (error?: Error) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("keypress", onKeypress);
      stdout.write("\n");
      if (error) reject(error);
      else resolve(password);
    };

    const onKeypress = (character: string, key: { name?: string; ctrl?: boolean }) => {
      if (key.ctrl && key.name === "c") {
        finish(new Error("Password generation cancelled."));
        return;
      }
      if (key.name === "return" || key.name === "enter") {
        finish();
        return;
      }
      if (key.name === "backspace") {
        password = password.slice(0, -1);
        return;
      }
      if (character && !key.ctrl) password += character;
    };

    stdin.on("keypress", onKeypress);
  });
}

const password = await readHiddenPassword();
if (password.length < 14) {
  throw new Error("Use a password with at least 14 characters.");
}

const passwordHash = await argon2.hash(password, {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1
});
stdout.write(`ADMIN_PASSWORD_HASH=${passwordHash}\n`);