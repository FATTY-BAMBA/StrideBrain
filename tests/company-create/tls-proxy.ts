import { createServer, connect, type Socket } from "node:net";
import { TLSSocket, createSecureContext } from "node:tls";
import { readFileSync } from "node:fs";
/** Disposable test-only TLS terminator forwards the authenticated protocol to the local test DB. */
export async function localTlsDatabase(serverUrl: string, key: string, cert: string) {
  const url = new URL(serverUrl);
  if (!["127.0.0.1", "localhost"].includes(url.hostname)) throw Error("LOCAL_DATABASE_ONLY");
  const sockets = new Set<Socket>();
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on("error", () => {});
    socket.on("close", () => sockets.delete(socket));
    socket.once("data", (buffer) => {
      if (typeof buffer === "string" || buffer.length !== 8 || buffer.readInt32BE(4) !== 80877103) {
        socket.destroy();
        return;
      }
      socket.write("S");
      const secure = new TLSSocket(socket, {
        isServer: true,
        secureContext: createSecureContext({ key: readFileSync(key), cert: readFileSync(cert) }),
      });
      secure.on("error", () => {});
      const upstream = connect(Number(url.port || 5432), url.hostname);
      sockets.add(upstream);
      upstream.on("error", () => secure.destroy());
      upstream.on("close", () => {
        sockets.delete(upstream);
        secure.destroy();
      });
      secure.on("close", () => upstream.destroy());
      secure.pipe(upstream);
      upstream.pipe(secure);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw Error();
  return {
    port: address.port,
    close: async () => {
      for (const s of sockets) s.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
