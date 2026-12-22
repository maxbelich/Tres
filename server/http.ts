import { DurakRooms } from './durak';
import { IslandRooms } from './island';
import { IncomingMessage, Server, ServerResponse, createServer } from 'node:http';
import { HttpError, RoomRegistry } from './rooms';
import { PlayerAction } from '../shared/game/room-types';
import { CardColor } from '../shared/game/cards';

import { LevelRooms } from './level';

interface Endpoint {
	request(body: Record<string, unknown>, token: string): unknown;
}
const MAX_BODY_BYTES = 64 * 1024;

export function createApp(registry: RoomRegistry, allowedOrigins: readonly string[]): Server {
	const islands = new IslandRooms();
	const tables = new Map<string, Endpoint>([
		['/api/level10', new LevelRooms()],
		['/api/island', islands],
		['/api/durak', new DurakRooms()]
	]);
	const origins = new Set(allowedOrigins);

	return createServer((request, response) => {
		handle(registry, tables, origins, request, response).catch((error: unknown) => {
			if (error instanceof HttpError) {
				sendJson(response, error.status, { error: error.message, code: error.code });
				return;
			}
			console.error(error);
			sendJson(response, 500, { error: 'Interner Fehler.', code: 'internal' });
		});
	});
}

async function handle(
	registry: RoomRegistry,
	tables: Map<string, Endpoint>,
	origins: Set<string>,
	request: IncomingMessage,
	response: ServerResponse
): Promise<void> {
	const origin = request.headers.origin;
	if (origin && origins.has(origin)) {
		response.setHeader('Access-Control-Allow-Origin', origin);
		response.setHeader('Vary', 'Origin');
		response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
		response.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Player-Token');
		response.setHeader('Access-Control-Max-Age', '600');
	}

	if (request.method === 'OPTIONS') {
		response.writeHead(204);
		response.end();
		return;
	}

	const url = new URL(request.url ?? '/', 'http://localhost');
	const path = url.pathname;

	if (request.method === 'GET' && path === '/api/health') {
		sendJson(response, 200, { ok: true, games: ['tres', 'level10', 'island', 'durak'] });
		return;
	}

	const rooms = tables.get(path);
	if (request.method === 'POST' && rooms) {
		const token = request.headers['x-player-token'];
		sendJson(
			response,
			200,
			rooms.request(await readJson(request), typeof token === 'string' ? token : '')
		);
		return;
	}

	if (request.method === 'POST' && path === '/api/rooms') {
		const body = await readJson(request);
		const name = requireString(body, 'name');
		const totalPlayers = requireNumber(body, 'totalPlayers');
		const difficulty = requireString(body, 'difficulty') as 'easy' | 'normal' | 'strong';
		const created = registry.createRoom(name, totalPlayers, difficulty);
		const view = registry.view(created.code, created.token);
		sendJson(response, 201, { token: created.token, view });
		return;
	}

	const stateMatch = path.match(/^\/api\/rooms\/([A-Za-z0-9]{5})\/state$/);
	if (request.method === 'GET' && stateMatch) {
		const headerToken = request.headers['x-player-token'];
		const token =
			(typeof headerToken === 'string' ? headerToken : null) ?? url.searchParams.get('token') ?? '';
		const view = registry.view(stateMatch[1].toUpperCase(), token);
		sendJson(response, 200, { view });
		return;
	}

	const actionMatch = path.match(
		/^\/api\/rooms\/([A-Za-z0-9]{5})\/(join|start|rematch|action|leave)$/
	);
	if (request.method === 'POST' && actionMatch) {
		const code = actionMatch[1].toUpperCase();
		const route = actionMatch[2];
		const body = await readJson(request);

		if (route === 'join') {
			const joined = registry.join(code, requireString(body, 'name'));
			const view = registry.view(joined.code, joined.token);
			sendJson(response, 200, { token: joined.token, view });
			return;
		}

		const token = requireString(body, 'token');

		if (route === 'start') {
			const view = registry.start(code, token);
			sendJson(response, 200, { view });
			return;
		}

		if (route === 'rematch') {
			const view = registry.rematch(code, token);
			sendJson(response, 200, { view });
			return;
		}

		if (route === 'leave') {
			registry.leave(code, token);
			sendJson(response, 200, { ok: true });
			return;
		}

		const view = registry.act(code, token, parseAction(body['action']));
		sendJson(response, 200, { view });
		return;
	}

	sendJson(response, 404, { error: 'Nicht gefunden.', code: 'not_found' });
}

function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
	return new Promise((resolve, reject) => {
		const chunks: Buffer[] = [];
		let size = 0;
		let settled = false;

		const fail = (error: HttpError): void => {
			if (settled) {
				return;
			}
			settled = true;
			reject(error);
			request.resume();
		};

		request.on('data', (chunk: Buffer) => {
			if (settled) {
				return;
			}
			size += chunk.length;
			if (size > MAX_BODY_BYTES) {
				fail(new HttpError(413, 'body_too_large', 'Anfrage zu groß.'));
				return;
			}
			chunks.push(chunk);
		});

		request.on('end', () => {
			if (settled) {
				return;
			}
			settled = true;
			if (chunks.length === 0) {
				resolve({});
				return;
			}
			try {
				const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
				if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
					reject(new HttpError(400, 'invalid_json', 'JSON-Objekt erwartet.'));
					return;
				}
				resolve(parsed as Record<string, unknown>);
			} catch {
				reject(new HttpError(400, 'invalid_json', 'Ungültiges JSON.'));
			}
		});

		request.on('error', (error) => {
			if (!settled) {
				settled = true;
				reject(error);
			}
		});
	});
}

function requireString(body: Record<string, unknown>, key: string): string {
	const value = body[key];
	if (typeof value !== 'string' || value.length === 0) {
		throw new HttpError(400, 'missing_field', `Feld "${key}" fehlt.`);
	}
	return value;
}

function requireNumber(body: Record<string, unknown>, key: string): number {
	const value = body[key];
	if (typeof value !== 'number' || !Number.isFinite(value)) {
		throw new HttpError(400, 'missing_field', `Feld "${key}" fehlt.`);
	}
	return value;
}

function sendJson(response: ServerResponse, status: number, payload: unknown): void {
	if (response.writableEnded) {
		return;
	}
	const body = JSON.stringify(payload);
	response.writeHead(status, {
		'Content-Type': 'application/json; charset=utf-8',
		'Content-Length': Buffer.byteLength(body),
		'Cache-Control': 'no-store'
	});
	response.end(body);
}

const VALID_COLORS: readonly CardColor[] = ['red', 'yellow', 'green', 'blue'];

function isColor(value: unknown): value is CardColor {
	return typeof value === 'string' && (VALID_COLORS as readonly string[]).includes(value);
}

function parseAction(value: unknown): PlayerAction {
	if (typeof value !== 'object' || value === null) {
		throw new HttpError(400, 'invalid_action', 'Ungültige Aktion.');
	}
	const action = value as Record<string, unknown>;

	switch (action['type']) {
		case 'play': {
			const cardId = action['cardId'];
			if (typeof cardId !== 'string' || cardId.length === 0) {
				throw new HttpError(400, 'invalid_action', 'cardId fehlt.');
			}
			const color = action['color'];
			if (color !== undefined && !isColor(color)) {
				throw new HttpError(400, 'invalid_action', 'Ungültige Farbe.');
			}
			return color === undefined ? { type: 'play', cardId } : { type: 'play', cardId, color };
		}
		case 'play-pair': {
			const cardIds = action['cardIds'];
			if (
				!Array.isArray(cardIds) ||
				cardIds.length !== 2 ||
				typeof cardIds[0] !== 'string' ||
				typeof cardIds[1] !== 'string' ||
				cardIds[0].length === 0 ||
				cardIds[1].length === 0
			) {
				throw new HttpError(400, 'invalid_action', 'Zwei gültige cardIds erwartet.');
			}
			return { type: 'play-pair', cardIds: [cardIds[0], cardIds[1]] };
		}
		case 'color': {
			const color = action['color'];
			if (!isColor(color)) {
				throw new HttpError(400, 'invalid_action', 'Ungültige Farbe.');
			}
			return { type: 'color', color };
		}
		case 'cancel-wild':
			return { type: 'cancel-wild' };
		case 'draw':
			return { type: 'draw' };
		case 'end-turn':
			return { type: 'end-turn' };
		case 'take-penalty':
			return { type: 'take-penalty' };
		case 'call-tres':
			return { type: 'call-tres' };
		default:
			throw new HttpError(400, 'invalid_action', 'Unbekannte Aktion.');
	}
}
