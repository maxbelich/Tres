import { Island } from './app/island/island';
import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { Home } from './app/home';
import { Level } from './app/level/level';

const query = new URLSearchParams(location.search);
const game = query.get('game');
const root =
	game === 'island'
		? Island
		: game === 'level10'
			? Level
			: game === 'tres' || query.has('room')
				? App
				: Home;
bootstrapApplication(root).catch((error) => console.error(error));
