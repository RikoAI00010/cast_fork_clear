import { Request, Response } from "express";
import { Logger } from "./logger";

export class StreamBroadcaster {
  private readonly clients = new Set<Response>();

  constructor(private readonly logger: Logger) {}

  addClient(req: Request, res: Response): void {
    res.writeHead(200, {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      Pragma: "no-cache",
      Expires: "0",
      Connection: "keep-alive",
      "Transfer-Encoding": "chunked",
    });

    this.clients.add(res);
    this.logger.listeners(
      `Nowy sluchacz. Aktywni sluchacze: ${this.clients.size}`,
    );

    const cleanup = (): void => {
      if (!this.clients.has(res)) {
        return;
      }
      this.clients.delete(res);
      this.logger.listeners(
        `Sluchacz rozlaczony. Aktywni sluchacze: ${this.clients.size}`,
      );
      if (!res.writableEnded) {
        res.end();
      }
    };

    req.on("close", cleanup);
    req.on("aborted", cleanup);
    res.on("error", cleanup);
  }

  broadcast(chunk: Buffer): void {
    if (this.clients.size === 0) {
      return;
    }

    for (const client of this.clients) {
      if (client.writableEnded || client.destroyed) {
        this.clients.delete(client);
        continue;
      }

      try {
        client.write(chunk);
      } catch {
        this.clients.delete(client);
      }
    }
  }

  closeAllClients(): void {
    for (const client of this.clients) {
      try {
        client.end();
      } catch {}
    }
    this.clients.clear();
  }

  getListenerCount(): number {
    return this.clients.size;
  }
}
