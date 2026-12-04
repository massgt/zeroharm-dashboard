import assert from "node:assert/strict";
import test from "node:test";
import { getResponseErrorMessage, readNdjsonStream } from "./ndjson-stream.ts";

function streamResponse(chunks: string[]): Response {
	const encoder = new TextEncoder();
	const body = new ReadableStream<Uint8Array>({
		start(controller) {
			for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
			controller.close();
		},
	});
	return new Response(body);
}

test("reads NDJSON when JSON records are split across chunks", async () => {
	const progress: Array<{ progress?: number; message?: string }> = [];
	const result = await readNdjsonStream(streamResponse([
		'{"progress":25,"message":"Memproses',
		' data"}\n{"event":"complete","totalRows":12}',
	]), {
		errorMessage: "Upload gagal",
		onProgress: (event) => progress.push(event),
	});

	assert.equal(progress.length, 1);
	assert.equal(progress[0].progress, 25);
	assert.equal(progress[0].message, "Memproses data");
	assert.equal(result.totalRows, 12);
});

test("processes a final record without a trailing newline", async () => {
	const result = await readNdjsonStream(streamResponse(['{"event":"complete","ok":true}']), {
		errorMessage: "Upload gagal",
	});
	assert.equal(result.ok, true);
});

test("reports malformed JSON with its line number", async () => {
	await assert.rejects(
		readNdjsonStream(streamResponse(['{"progress":10}\nnot-json\n']), {
			errorMessage: "Upload gagal",
		}),
		/Respons server tidak valid \(baris 2\)/,
	);
});

test("surfaces server error events", async () => {
	await assert.rejects(
		readNdjsonStream(streamResponse(['{"event":"error","error":"File tidak sesuai"}\n']), {
			errorMessage: "Upload gagal",
		}),
		/File tidak sesuai/,
	);
});

test("rejects streams that end without a completion event", async () => {
	await assert.rejects(
		readNdjsonStream(streamResponse(['{"progress":90,"message":"Hampir selesai"}\n']), {
			errorMessage: "Upload gagal",
		}),
		/berakhir tanpa konfirmasi keberhasilan/,
	);
});

test("extracts JSON and sanitizes plain-text/HTML HTTP errors", async () => {
	assert.equal(
		await getResponseErrorMessage(new Response(JSON.stringify({ detail: "Token kedaluwarsa" })), "Gagal"),
		"Token kedaluwarsa",
	);
	assert.equal(
		await getResponseErrorMessage(new Response("<html><body>Bad gateway</body></html>"), "Gagal"),
		"Bad gateway",
	);
});
