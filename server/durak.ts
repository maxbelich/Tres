import { CardRooms } from './card-rooms';
import { Game, Board, Action, deal, move, view } from '../shared/game/durak';

export class DurakRooms extends CardRooms<Game, Board> {
	constructor() {
		super(
			'durak',
			(names, body, previous) =>
				deal(names, previous?.firstLimit ?? (body['limit'] === 6 ? 6 : 5), previous),
			(game, me, m) => (move(game, me, m as Action) ? game : null),
			view
		);
	}
}
