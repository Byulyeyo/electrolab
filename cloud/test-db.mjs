import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
export function localDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(
    readFileSync(
      new URL("../drizzle/0000_inventory.sql", import.meta.url),
      "utf8",
    ),
  );
  return {
    prepare(sql) {
      let params = [];
      const stmt = sqlite.prepare(sql);
      return {
        bind(...args) {
          params = args;
          return this;
        },
        first() {
          return stmt.get(...params);
        },
        all() {
          return { results: stmt.all(...params) };
        },
        run() {
          return stmt.run(...params);
        },
      };
    },
    batch(statements) {
      sqlite.exec("BEGIN");
      try {
        for (const s of statements) s.run();
        sqlite.exec("COMMIT");
      } catch (e) {
        sqlite.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
