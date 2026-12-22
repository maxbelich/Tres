import { Component } from '@angular/core';
import { CardComponent } from './card/card';
import { Face } from './level/face';
@Component({
	selector: 'app-root',
	imports: [CardComponent, Face],
	template: ` <main>
		<header><span>✦</span> Max’ Games</header>
		<h1>Was spielen wir?</h1>
		<p>Spiel gegen Bots oder lade Freunde an deinen Tisch ein.</p>
		<section>
			<a href="?game=tres">
				<div aria-hidden="true">
					<app-card [card]="{ type: 'number', color: 'blue', id: 'a', value: 7 }" />
					<app-card [card]="{ type: 'number', color: 'yellow', id: 'b', value: 5 }" />
					<app-card [card]="{ type: 'number', color: 'red', id: 'c', value: 3 }" />
				</div>
				<small>2 – 4 Personen</small>
				<h2>Tres</h2>
				<p>Lege Farbe auf Farbe oder Zahl auf Zahl. Wer wird zuerst alle Karten los?</p>
				<strong>Tres spielen <span>→</span></strong></a
			>
			<a href="?game=level10">
				<div aria-hidden="true">
					<level-face [id]="20" /><level-face [id]="47" /><level-face [id]="35" />
				</div>
				<small>2 – 6 Personen</small>
				<h2>Level 10</h2>
				<p>Sammle Sätze, Folgen und Farben. Meistere als Erstes alle zehn Level.</p>
				<strong>Level 10 spielen <span>→</span></strong></a
			>
			<a href="?game=island">
				<div class="island" aria-hidden="true"><img src="insel.jpg" alt="" /></div>
				<small>2 – 4 Personen</small>
				<h2>Inselrennen</h2>
				<p>Würfle, nutze den Rückenwind und bring deine drei Figuren zum Leuchtturm.</p>
				<strong>Inselrennen spielen <span>→</span></strong>
			</a>
		</section>
	</main>`,
	styleUrl: './home.scss'
})
export class Home {}
