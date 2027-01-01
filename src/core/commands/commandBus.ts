import type { CommandId } from "./types";

export type CommandHandler = (payload?: unknown) => void | Promise<void>;

class CommandBus {
  private readonly handlers = new Map<CommandId, CommandHandler>();

  register(id: CommandId, handler: CommandHandler): () => void {
    this.handlers.set(id, handler);
    return () => {
      if (this.handlers.get(id) === handler) {
        this.handlers.delete(id);
      }
    };
  }

  registerMany(
    handlers: Partial<Record<CommandId, CommandHandler>>,
  ): () => void {
    const cleanups: Array<() => void> = [];
    for (const [id, handler] of Object.entries(handlers) as Array<
      [CommandId, CommandHandler | undefined]
    >) {
      if (handler) {
        cleanups.push(this.register(id, handler));
      }
    }
    return () => {
      for (const cleanup of cleanups) {
        cleanup();
      }
    };
  }

  execute(id: CommandId, payload?: unknown): void | Promise<void> {
    const handler = this.handlers.get(id);
    if (!handler) {
      return;
    }
    return handler(payload);
  }

  has(id: CommandId): boolean {
    return this.handlers.has(id);
  }

  getRegisteredIds(): CommandId[] {
    return Array.from(this.handlers.keys());
  }

  clear(): void {
    this.handlers.clear();
  }
}

export const commandBus = new CommandBus();
