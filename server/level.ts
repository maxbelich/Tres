import { randomBytes } from 'node:crypto';
import { deal, Game, Move, move, RoomView, view } from '../shared/game/level';
import { HttpError } from './rooms';

interface Room {
	names: string[];
	tokens: string[];
	game?: Game;
	version: number;
	seen: number;
}

function reject(message: string, status = 400): never {
	throw new HttpError(status, 'level', message);
}

export class LevelRooms {
	private rooms = new Map<string, Room>();
	request(
		body: Record<string, unknown>,
		token: string
	): { view: RoomView; token?: string } | { left: true } {
		const now = Date.now();
		for (const [key, r] of this.rooms) if (now - r.seen > 2 * 3600000) this.rooms.delete(key);
		const op = body['op'];
		let code = String(body['code'] ?? '').toUpperCase();
		let issued: string | undefined;
		if (op === 'create' || op === 'join') {
			const name = typeof body['name'] === 'string' ? body['name'].trim() : '';
			if (!name || name.length > 20) reject('Gib einen Namen mit 1–20 Zeichen ein.');
			if (op === 'create') {
				do {
					code = randomBytes(3).toString('hex').toUpperCase();
				} while (this.rooms.has(code));
				this.rooms.set(code, { names: [], tokens: [], seen: now, version: 0 });
			}
			const room = this.rooms.get(code);
			if (!room) reject('Raum nicht gefunden.', 404);
			if (room.game || room.names.length >= 6) reject('Partie läuft bereits oder Raum ist voll.');
			if (room.names.includes(name)) reject('Name bereits vergeben.');
			token = issued = randomBytes(24).toString('hex');
			room.names.push(name);
			room.tokens.push(token);
			room.version++;
		}
		const r = this.rooms.get(code);
		if (!r) reject('Raum geschlossen oder abgelaufen.', 404);
		const me = r.tokens.indexOf(token);
		if (me < 0) reject('Zugang ungültig.', 403);
		r.seen = now;
		if (op === 'leave') {
			if (r.game || r.names.length === 1) this.rooms.delete(code);
			else {
				r.names.splice(me, 1);
				r.tokens.splice(me, 1);
				r.version++;
			}
			return { left: true };
		}
		if (op === 'start' || op === 'move') {
			if (body['version'] !== r.version)
				reject('Spielstand hat sich geändert. Bitte erneut versuchen.', 409);
			if (op === 'start') {
				if (me !== 0 || r.names.length < 2 || (r.game && r.game.phase !== 'over'))
					reject('Start nicht möglich.');
				r.game = deal(r.names);
			} else {
				const m = body['move'] as Move;
				if (!r.game) reject('Die Partie läuft noch nicht.');
				if (m?.type === 'next' && me === 0 && r.game.phase === 'round')
					r.game = deal(r.names, r.game);
				else if (!move(r.game, me, m)) reject('Dieser Zug ist nicht möglich.');
			}
			r.version++;
		} else if (!issued && op !== 'state') reject('Unbekannte Aktion.');
		return {
			token: issued,
			view: { me, code, names: r.names, version: r.version, board: r.game && view(r.game, me) }
		};
	}
}
