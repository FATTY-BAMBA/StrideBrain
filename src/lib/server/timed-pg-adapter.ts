import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { databaseConnection } from "../env/database-tls";
import { currentRequestTiming } from "./request-timing";
import { requestTimingEnabled, timingScope } from "./request-timing-collector";

/** Observe the existing driver commands, including setup and transaction boundaries.
 * No SQL or parameters leave this function, and no extra command is sent. */
export function postgresAdapter(connectionString: string) {
  if (!requestTimingEnabled()) return new PrismaPg(databaseConnection(connectionString));
  const pool = new pg.Pool(databaseConnection(connectionString));
  const connect = pool.connect.bind(pool);
  pool.connect = new Proxy(connect, {
    apply(target, receiver, args: unknown[]) {
      const collector = timingScope.getStore();
      if (!collector) {
        const found = currentRequestTiming().then((current) =>
          current
            ? timingScope.run(current, () => Reflect.apply(pool.connect, pool, args))
            : Reflect.apply(target, receiver, args),
        );
        const callback = args[0];
        if (typeof callback === "function") {
          void found.catch((error: unknown) => Reflect.apply(callback, undefined, [error]));
          return;
        }
        return found;
      }
      const connection = collector.start("connection");
      const attach = (client: pg.PoolClient) => {
        const query = client.query;
        const release = client.release;
        let unit: ReturnType<typeof collector.start> | undefined;
        client.query = new Proxy(query, {
          apply(method, queryReceiver, queryArgs: unknown[]) {
            const first = queryArgs[0];
            const sql =
              typeof first === "string"
                ? first
                : first && typeof first === "object" && "text" in first
                  ? first.text
                  : undefined;
            const command =
              typeof sql === "string"
                ? /^\s*(BEGIN|COMMIT|ROLLBACK)\b/i.exec(sql)?.[1]?.toUpperCase()
                : undefined;
            if (command === "BEGIN") unit = collector.start("unit", true);
            const current = unit ?? collector.start("unit", false);
            current.statement();
            const end = () => {
              if (!unit || command === "COMMIT" || command === "ROLLBACK") current.end();
              if (command === "COMMIT" || command === "ROLLBACK") unit = undefined;
            };
            const last = queryArgs.at(-1);
            if (typeof last === "function") {
              queryArgs[queryArgs.length - 1] = (...values: unknown[]) => {
                end();
                return Reflect.apply(last, undefined, values);
              };
              try {
                return Reflect.apply(method, queryReceiver, queryArgs);
              } catch (error) {
                end();
                throw error;
              }
            }
            try {
              const result = Reflect.apply(method, queryReceiver, queryArgs);
              if (result && typeof result.finally === "function") return result.finally(end);
              end();
              return result;
            } catch (error) {
              end();
              throw error;
            }
          },
        });
        client.release = (error?: Error | boolean) => {
          unit?.end();
          unit = undefined;
          client.query = query;
          client.release = release;
          return release.call(client, error);
        };
        return client;
      };
      const callback = args[0];
      if (typeof callback === "function") {
        return Reflect.apply(target, receiver, [
          (error: Error | undefined, client: pg.PoolClient, release: unknown) => {
            connection.end();
            if (error) return Reflect.apply(callback, undefined, [error, client, release]);
            attach(client);
            return Reflect.apply(callback, undefined, [error, client, client.release]);
          },
        ]);
      }
      return (Reflect.apply(target, receiver, []) as Promise<pg.PoolClient>).then(
        (client) => {
          connection.end();
          return attach(client);
        },
        (error: unknown) => {
          connection.end();
          throw error;
        },
      );
    },
  });
  return new PrismaPg(pool, { disposeExternalPool: true });
}
