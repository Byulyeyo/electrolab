import { inventory } from "./api.mjs";
import { localDatabase } from "./test-db.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { seed } from "../src/model.ts";
test("云端登录、并发、分片、跨账号隔离和版本检查", async () => {
  const db = localDatabase();
  const data = seed(false);
  data.user = "测试".repeat(125000);
  function action(version, user = "first") {
    const headers = {
      "Content-Type": "application/json",
      "X-ElectroLab": "1",
      "oai-authenticated-user-id": user,
    };
    if (version != null) headers["If-Match"] = '"' + version + '"';
    return inventory(
      new Request("https://example.test/api/inventory", {
        method: version == null ? "GET" : "PUT",
        headers,
        body: version == null ? undefined : JSON.stringify(data),
      }),
      db,
    );
  }
  assert.equal((await action(null, "")).status, 403);
  assert.equal((await (await action()).json()).revision, 0);
  assert.deepEqual(
    (await Promise.all([action(0), action(0)])).map((r) => r.status).sort(),
    [200, 409],
  );
  assert.equal((await action(1, "second")).status, 403);
  assert.equal((await action(null, "second")).status, 403);
  assert.deepEqual((await (await action()).json()).data, data);
  for (let i = 1; i < 5; i++) assert.equal((await action(i)).status, 200);
  assert.equal((await action(3)).status, 409);
  assert.equal(
    (await db.prepare("SELECT count(*) n FROM inventory_versions").first()).n,
    3,
  );
});
