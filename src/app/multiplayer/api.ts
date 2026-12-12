export class ApiError extends Error {
	constructor(
		message: string,
		readonly code: string,
		readonly status: number
	) {
		super(message);
	}
}

/** Basis-URL des Spielservers. Lokal der Dev-Server, sonst der Render-Dienst. */
export function apiBaseUrl(): string {
	const override = (globalThis as { __TRES_API__?: string }).__TRES_API__;
	if (override) {
		return override.replace(/\/$/, '');
	}
	const host = globalThis.location?.hostname ?? '';
	if (host === 'localhost' || host === '127.0.0.1') {
		return 'http://localhost:3000';
	}
	return 'https://tres-server.onrender.com';
}

export async function apiRequest<T>(
	path: string,
	init: { method?: string; body?: unknown; token?: string } = {}
): Promise<T> {
	const headers: Record<string, string> = {};
	if (init.body !== undefined) {
		headers['Content-Type'] = 'application/json';
	}
	if (init.token) {
		headers['X-Player-Token'] = init.token;
	}
	const response = await fetch(`${apiBaseUrl()}${path}`, {
		method: init.method ?? 'GET',
		headers,
		body: init.body === undefined ? undefined : JSON.stringify(init.body)
	});

	const payload: unknown = await response.json().catch(() => ({}));
	if (!response.ok) {
		const error = payload as { error?: unknown; code?: unknown };
		throw new ApiError(
			typeof error.error === 'string' ? error.error : 'Der Server hat die Anfrage abgelehnt.',
			typeof error.code === 'string' ? error.code : 'unknown',
			response.status
		);
	}
	return payload as T;
}
