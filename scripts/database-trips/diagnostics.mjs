import assert from "node:assert/strict";

/** Compare real HTTP responses, including two distinct missing paths and every
 * method Next route handlers support. No normalization of bodies or headers. */
export async function verifyDiagnosticResponses(request, snapshot, tokens, enabled) {
  const missingPaths = ["/api/diagnostics/does-not-exist", "/api/diagnostics/another/missing"];
  const read = async (path, options) => {
    const response = await request(path, options);
    return {
      status: response.status,
      contentType: response.headers.get("content-type"),
      serverTiming: response.headers.get("server-timing"),
      cacheControl: response.headers.get("cache-control"),
      body: await response.text(),
    };
  };
  const empty = {
    status: 404,
    contentType: null,
    serverTiming: null,
    cacheControl: null,
    body: "",
  };
  for (const person of [null, "owner", "manager", "finance", "viewer"]) {
    const headers = person ? { cookie: `__Host-stridebrain_demo_session=${tokens[person]}` } : {};
    const before = await snapshot();
    const missing = [];
    for (const path of missingPaths) {
      for (const method of ["GET", "HEAD", "OPTIONS", "POST", "PUT", "PATCH", "DELETE"]) {
        const result = await read(path, { method, headers });
        assert.deepEqual(result, empty, `${enabled ? "on" : "off"}/${person}/${method}/${path}`);
        if (method === "GET") missing.push(result);
      }
    }
    const after = await snapshot();
    assert.equal(after.queries, before.queries, "missing diagnostics must not touch the database");
    assert.equal(
      after.requestTimings?.length,
      before.requestTimings?.length,
      "missing diagnostics must not create timing records",
    );
    for (const path of ["/api/diagnostics/ping", "/api/diagnostics/request"]) {
      const beforeProbe = await snapshot();
      const result = await read(path, { headers });
      if (!enabled || (path.endsWith("/request") && person !== "owner")) {
        for (const reference of missing)
          assert.deepEqual(
            result,
            reference,
            `probe denial must match a missing path: ${enabled}/${person}/${path}`,
          );
      } else if (path.endsWith("/ping")) {
        assert.equal(result.status, 204);
        assert.match(result.serverTiming, /^total;dur=/);
        assert.equal(result.body, "");
      } else {
        assert.equal(result.status, 200);
        assert.equal(result.cacheControl, "no-store");
        assert.ok(result.serverTiming);
        const record = JSON.parse(result.body);
        assert.equal(record.phases.filter((phase) => phase.name === "unit-empty").length, 1);
        assert.equal(record.phases.filter((phase) => phase.name === "unit-second").length, 1);
      }
      if (!enabled || path.endsWith("/ping")) {
        const afterProbe = await snapshot();
        assert.equal(
          afterProbe.queries,
          beforeProbe.queries,
          "off probes and ping must not touch the database",
        );
        if (!enabled)
          assert.equal(afterProbe.requestTimings?.length, beforeProbe.requestTimings?.length);
      }
    }
  }
  console.log(
    `Diagnostics HTTP parity (${enabled ? "on" : "off"}): five identities, two missing paths, seven methods passed.`,
  );
}
