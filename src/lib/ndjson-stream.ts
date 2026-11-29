export type NdjsonProgressEvent = {
	progress?: number;
	message?: string;
	stageId?: string;
	stageStatus?: string;
};

type NdjsonStreamOptions = {
	onProgress?: (event: NdjsonProgressEvent) => void;
	errorMessage: string;
};

export async function readNdjsonStream<T extends Record<string, unknown> = Record<string, unknown>>(
	response: Response,
	options: NdjsonStreamOptions,
): Promise<T> {
	if (!response.body) throw new Error("Browser tidak mendukung streaming response.");

	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	let lineNumber = 0;
	let result: T | null = null;
	let completed = false;

	const processLine = (rawLine: string) => {
		const line = rawLine.trim();
		if (!line) return;
		lineNumber += 1;

		let data: Record<string, unknown>;
		try {
			data = JSON.parse(line) as Record<string, unknown>;
		} catch {
			throw new Error(`Respons server tidak valid (baris ${lineNumber}).`);
		}

		if (data.event === "error") {
			throw new Error(typeof data.error === "string" && data.error.trim() ? data.error : options.errorMessage);
		}
		if (data.event === "complete") {
			result = data as T;
			completed = true;
			return;
		}
		if (!completed) {
			options.onProgress?.({
				progress: typeof data.progress === "number" ? data.progress : undefined,
				message: typeof data.message === "string" ? data.message : undefined,
				stageId: typeof data.stageId === "string" ? data.stageId : undefined,
				stageStatus: typeof data.stageStatus === "string" ? data.stageStatus : undefined,
			});
		}
	};

	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			buffer += decoder.decode(value, { stream: true });
			const lines = buffer.split("\n");
			buffer = lines.pop() ?? "";
			for (const line of lines) processLine(line);
		}
		buffer += decoder.decode();
		if (buffer.trim()) processLine(buffer);
		if (!result) throw new Error("Proses upload berakhir tanpa konfirmasi keberhasilan.");
		return result;
	} catch (error) {
		try { await reader.cancel(error); } catch { /* Preserve the original error. */ }
		throw error;
	} finally {
		reader.releaseLock();
	}
}

export async function getResponseErrorMessage(response: Response, fallback: string): Promise<string> {
	const raw = (await response.text()).trim();
	if (!raw) return fallback;
	try {
		const payload = JSON.parse(raw) as Record<string, unknown>;
		for (const key of ["error", "message", "detail"]) {
			if (typeof payload[key] === "string" && payload[key].trim()) return payload[key].trim().slice(0, 500);
		}
	} catch { /* Plain-text or HTML response. */ }
	const plainText = raw.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
	return (plainText || fallback).slice(0, 500);
}
