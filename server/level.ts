import { deal, Game, Move, move, RoomView, view } from '../shared/game/level';

import { CardRooms } from './card-rooms';

export class LevelRooms extends CardRooms<Game, NonNullable<RoomView['board']>> {
	constructor() {
		super(
			'level',
			(names) => deal(names),
			(game, me, action) => {
				const m = action as Move;
				if (m?.type === 'next' && me === 0 && game.phase === 'round')
					return deal(
						game.players.map((p) => p.name),
						game
					);
				return move(game, me, m) ? game : null;
			},
			view
		);
	}
}
