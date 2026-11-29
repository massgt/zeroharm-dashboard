import assert from "node:assert/strict";
import test from "node:test";
import { putChunkWithRetry } from "./upload-chunk.ts";

test("retries a transient HTTP failure and uploads the same chunk to the same URL", async () => {
	const originalFetch = globalThis.fetch;
	const chunk = new Blob(["chunk payload"], { type: "text/plain" });
	const calls: Array<{ url: string; init?: RequestInit }> = [];
	let attempt = 0;

	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		calls.push({ url: String(input), init });
		attempt += 1;
		return attempt === 1 ? new Response("Temporary failure", { status: 503 }) : new Response(null, { status: 200 });
	}) as typeof fetch;

	try {
		const response = await putChunkWithRetry("https://storage.example/signed-url", chunk, "text/plain");
		assert.equal(response.status, 200);
		assert.equal(calls.length, 2);
		assert.ok(calls.every((call) => call.url === "https://storage.example/signed-url"));
		assert.ok(calls.every((call) => call.init?.method === "PUT"));
		assert.ok(calls.every((call) => call.init?.body === chunk));
	} finally {
		globalThis.fetch = originalFetch;
	}
});

test("does not retry non-retryable HTTP failures", async () => {
	const originalFetch = globalThis.fetch;
	let calls = 0;
	globalThis.fetch = (async () => {
		calls += 1;
		return new Response("Forbidden", { status: 403 });
	}) as typeof fetch;

	try {
		const response = await putChunkWithRetry("https://storage.example/signed-url", new Blob(["x"]), "text/plain");
		assert.equal(response.status, 403);
		assert.equal(calls, 1);
	} finally {
		globalThis.fetch = originalFetch;
	}
});

test("stops after the configured retry limit", async () => {
	const originalFetch = globalThis.fetch;
	let calls = 0;
	globalThis.fetch = (async () => {
		calls += 1;
		return new Response("Unavailable", { status: 503 });
	}) as typeof fetch;

	try {
		const response = await putChunkWithRetry("https://storage.example/signed-url", new Blob(["x"]), "text/plain", 0);
		assert.equal(response.status, 503);
		assert.equal(calls, 1);
	} finally {
		globalThis.fetch = originalFetch;
	}
});
