import pino, { type Logger, type LoggerOptions } from "pino";
import { redactSecrets } from "./redaction.js";

export function createLogger(options: LoggerOptions = {}): Logger {
  return pino({
    level: process.env.LOG_LEVEL ?? "info",
    ...options,
    hooks: {
      ...options.hooks,
      logMethod(args, method) {
        const redacted = args.map((argument) => redactSecrets(argument)) as [
          unknown,
          ...unknown[],
        ];
        Reflect.apply(method, this, redacted);
      },
    },
  });
}
