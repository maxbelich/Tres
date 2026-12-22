import { Durak } from './app/durak/durak';
import { Island } from './app/island/island';
import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { Home } from './app/home';
import { Level } from './app/level/level';

const query = new URLSearchParams(location.search);
const game = query.get('game');
function entry() {
	switch (game) {
		case 'durak':
			return Durak;
		case 'island':
			return Island;
		case 'level10':
			return Level;
		case 'tres':
			return App;
		default:
			return query.has('room') ? App : Home;
	}
}
bootstrapApplication(entry()).catch((error) => console.error(error));
