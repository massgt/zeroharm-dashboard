const RETRYABLE_UPLOAD_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

/**
 * Retries only the idempotent PUT of the exact same chunk to the same signed URL.
 * The processing POST is intentionally never retried to avoid duplicate imports.
 */
export async function putChunkWithRetry(
	url: string,
	chunk: Blob,
	contentType: string,
	maxRetries = 2,
): Promise<Response> {
	let lastError: unknown;

	for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
		try {
			const response = await fetch(url, {
				method: "PUT",
				headers: { "Content-Type": contentType },
				body: chunk,
			});

			if (response.ok || !RETRYABLE_UPLOAD_STATUSES.has(response.status) || attempt === maxRetries) {
				return response;
			}

			await response.body?.cancel();
		} catch (error) {
			lastError = error;
			if (!(error instanceof TypeError) || attempt === maxRetries) {
				throw error;
			}
		}

		await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
	}

	throw lastError instanceof Error ? lastError : new Error("Upload chunk gagal setelah beberapa percobaan.");
}
