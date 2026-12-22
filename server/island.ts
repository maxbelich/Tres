import { randomBytes } from 'node:crypto';
import { Action, IslandView, colors, play, start } from '../shared/game/island';
import { HttpError } from './rooms';

type Room = Omit<IslandView, 'me'> & { tokens: string[]; seen: number };
function reject(message: string, status = 400): never {
	throw new HttpError(status, 'island', message);
}

export class IslandRooms {
	private rooms = new Map<string, Room>();
	request(body: Record<string, unknown>, token: string) {
		const now = Date.now();
		for (const [key, r] of this.rooms) if (now - r.seen > 7200000) this.rooms.delete(key);
		const op = body['op'];
		let code = String(body['code'] ?? '').toUpperCase();
		let issued: string | undefined;
		if (op === 'create' || op === 'join') {
			const name = typeof body['name'] === 'string' ? body['name'].trim() : '';
			const color = body['color'];
			if (!name || name.length > 18) reject('Gib einen Namen mit bis zu 18 Zeichen ein.');
			if (typeof color !== 'number' || !Number.isInteger(color) || !colors[color])
				reject('Wähle eine Farbe.');
			if (op === 'create') {
				do {
					code = randomBytes(3).toString('hex').toUpperCase();
				} while (this.rooms.has(code));
				this.rooms.set(code, {
					code,
					players: [],
					tokens: [],
					version: 0,
					match: 0,
					seen: now,
					events: []
				});
			}
			const room = this.rooms.get(code);
			if (!room) reject('Raum nicht gefunden.', 404);
			if (room.race || room.players.length >= 4)
				reject('Der Raum ist voll oder die Partie läuft bereits.');
			if (room.players.some((p) => p.name === name)) reject('Name bereits vergeben.');
			if (room.players.some((p) => p.color === color))
				reject(
					'Diese Farbe ist vergeben. Frei sind ' +
						colors.filter((_, i) => !room.players.some((p) => p.color === i)).join(', ') +
						'.'
				);
			token = issued = randomBytes(24).toString('hex');
			room.tokens.push(token);
			room.players.push({ name, color });
			room.version++;
		}
		const r = this.rooms.get(code);
		if (!r) reject('Raum geschlossen oder abgelaufen.', 404);
		const me = r.tokens.indexOf(token);
		if (me < 0) reject('Kein Zugang.', 403);
		r.seen = now;
		if (op === 'leave') {
			if (r.race || r.players.length === 1) this.rooms.delete(code);
			else {
				r.tokens.splice(me, 1);
				r.players.splice(me, 1);
				r.version++;
			}
			return { left: true };
		}
		if (op === 'start' || op === 'act') {
			if (r.version !== body['version']) reject('Spielstand hat sich geändert.', 409);
			if (op === 'start') {
				if (me !== 0 || r.players.length < 2 || r.race?.winner === null)
					reject('Start nicht möglich.');
				r.race = start(r.players.length);
				r.events = [];
				r.match++;
			} else {
				if (!r.race) reject('Keine Partie.');
				const event = play(r.race, me, body['action'] as Action);
				if (!event) reject('Ungültiger Zug.');
				r.events.push(event);
				if (r.events.length > 16) r.events.shift();
			}
			r.version++;
		} else if (!issued && op !== 'state') reject('Unbekannte Aktion.');
		const { players, version, race, match, events } = r;
		return { token: issued, view: { code, me, players, version, race, match, events } };
	}
}
