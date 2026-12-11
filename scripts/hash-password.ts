import "dotenv/config";
import argon2 from "argon2";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const rl = createInterface({ input: stdin, output: stdout });
try {
  const password = await rl.question("Admin password (input will be visible): ");
  if (password.length < 14) {
    throw new Error("Use a password with at least 14 characters.");
  }
  const hash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1
  });
  stdout.write(`\nADMIN_PASSWORD_HASH=${hash}\n`);
} finally {
  rl.close();
}