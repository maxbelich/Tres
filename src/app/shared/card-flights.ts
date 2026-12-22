import { afterEveryRender, ElementRef, inject } from '@angular/core';

function spot(node: HTMLElement) {
	return { node, rect: node.getBoundingClientRect() };
}
type Spot = ReturnType<typeof spot>;
function snapshot(root: HTMLElement, round: HTMLElement) {
	const cards = (key: string) =>
		new Map(
			Array.from(
				root.querySelectorAll<HTMLElement>('[data-' + key + ']'),
				(el) => [el.dataset[key]!, spot(el)] as const
			)
		);
	const seats = new Map(
		Array.from(
			root.querySelectorAll<HTMLElement>('[data-seat]'),
			(el) => [el.dataset['seat']!, { ...spot(el), count: Number(el.dataset['count']) }] as const
		)
	);
	const pile = root.querySelector<HTMLElement>('[data-pile]')!;
	return {
		bout: round.dataset['durak'],
		taker: round.dataset['taker'],
		round: round.dataset['round'],
		turn: round.dataset['turn']!,
		self: round.dataset['self'],
		draw: round.dataset['draw'],
		drawn: round.dataset['drawn'] === 'true',
		source: round.dataset['source'],
		seats,
		hand: cards('hand'),
		groups: cards('group'),
		deck: spot(root.querySelector<HTMLElement>('[data-deck]')!),
		pile: { ...spot(pile), id: pile.dataset['pile']! }
	};
}
type Table = ReturnType<typeof snapshot>;

// Animate a presentation-only copy outside clipping and scrolling containers.
// The real card stays in the layout and remains keyboard accessible.
function fly(from: Spot, to: Spot, face: Spot, delay = 0, hideTarget = false) {
	const a = from.rect,
		b = to.rect;
	if (!a.width || !b.width) return;
	const ghost = face.node.cloneNode(true) as HTMLElement;
	ghost.setAttribute('aria-hidden', 'true');
	ghost.classList.add('card-flight');
	if (face.node.tagName === 'B') {
		Object.assign(ghost.style, {
			background: '#203659',
			border: '4px double var(--gold)',
			borderRadius: '.5rem',
			color: 'var(--gold)',
			font: '24px Georgia',
			textAlign: 'center',
			lineHeight: '64px'
		});
	}
	const width = to.node.hasAttribute('data-seat') ? 48 : b.width;
	const height = width * 1.5;
	const dx = a.left + a.width / 2 - b.left - b.width / 2;
	const dy = a.top + a.height / 2 - b.top - b.height / 2;
	const scale = from.node.hasAttribute('data-seat') ? 0.65 : a.width / width;
	Object.assign(ghost.style, {
		position: 'fixed',
		pointerEvents: 'none',
		zIndex: '160',
		margin: '0',
		left: b.left + (b.width - width) / 2 + 'px',
		top: b.top + (b.height - height) / 2 + 'px',
		width: width + 'px',
		height: height + 'px',
		display: 'block'
	});
	document.body.append(ghost);
	const duration = 380;
	const flight = ghost.animate(
		[
			{
				opacity: delay ? 0 : 1,
				transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(-8deg) scale(' + scale + ')'
			},
			{
				transform:
					'translate(' +
					dx * 0.45 +
					'px,' +
					(dy * 0.45 - 26) +
					'px) rotate(5deg) scale(' +
					Math.max(1, scale * 0.85) +
					')',
				opacity: 1,
				offset: 0.48
			},
			{
				transform: 'none',
				opacity: to.node.hasAttribute('data-seat') || !to.node.isConnected ? 0 : 1
			}
		],
		{ duration, delay, easing: 'cubic-bezier(.25,.55,.3,1)', fill: 'both' }
	);
	if (hideTarget) to.node.animate([{ opacity: 0 }, { opacity: 0 }], { duration: duration + delay });
	flight.onfinish = flight.oncancel = () => ghost.remove();
}

function transition(old: Table, now: Table) {
	if (now.bout !== undefined) {
		const cleared = old.bout !== now.bout || (old.groups.size > 0 && !now.groups.size);
		const taker = now.taker ? now.seats.get(now.taker) : undefined;
		let delay = 0;
		for (const [id, card] of now.hand) {
			if (!old.hand.has(id)) {
				const source = old.groups.get(id) ?? old.deck;
				fly(source, card, card, Math.min(delay++ * 48, 300), true);
			}
		}
		for (const [id, card] of now.groups) {
			if (old.groups.has(id)) continue;
			const source = old.hand.get(id) ?? old.seats.get(old.turn);
			if (source) fly(source, card, card, 0, true);
		}
		if (cleared) {
			for (const [id, card] of old.groups) {
				if (!now.hand.has(id)) fly(card, taker ?? now.pile, card, 60);
			}
			for (const [id, card] of old.hand) {
				if (!now.hand.has(id)) fly(card, taker ?? now.pile, card);
			}
			for (const [id, seat] of now.seats) {
				if (id === now.self || id === now.taker) continue;
				const gain = seat.count - (old.seats.get(id)?.count ?? seat.count);
				for (let i = 0; i < gain; i++) fly(old.deck, seat, old.deck, 100 + i * 45);
			}
		}
		return;
	}
	const took = now.draw !== old.draw && now.source === 'take';
	const actor = old.seats.get(old.turn);
	const opponent = old.turn !== old.self;
	let delay = 0;
	for (const [id, card] of now.hand) {
		if (!old.hand.has(id))
			fly(id === old.pile.id ? old.pile : old.deck, card, card, Math.min(delay++ * 48, 240), true);
	}
	// Level bots can draw, meld and discard in one render. Only show public information.
	const bundled = opponent && now.draw !== old.draw;
	for (const [id, seat] of now.seats) {
		if (id === now.self) continue;
		const gain = seat.count - (old.seats.get(id)?.count ?? seat.count);
		const draws = bundled && id === old.turn ? 1 : gain;
		for (let i = 0; i < Math.min(draws, 5); i++) {
			const source = took && id === old.turn ? old.pile : old.deck;
			fly(source, seat, source, i * 48);
		}
	}
	let pause = bundled ? 280 : 0;
	for (const [id, card] of now.groups) {
		if (old.groups.has(id)) continue;
		const source = old.hand.get(id) ?? actor;
		if (source) fly(source, card, card, pause, true);
		pause += 44;
	}
	if (old.pile.id === now.pile.id) return;
	// Taking the top card exposes the next card without playing it.
	if (took && now.drawn) return;
	const played = old.hand.get(now.pile.id);
	if (played) {
		for (const [id, other] of old.hand) {
			if (id !== now.pile.id && !now.hand.has(id) && !now.groups.has(id)) {
				fly(other, now.pile, other, pause);
				pause += 65;
			}
		}
		fly(played, now.pile, now.pile, pause, true);
	} else if (actor && opponent) {
		fly(actor, now.pile, now.pile, pause, true);
	}
}

export function cardFlights() {
	const root = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
	let previous: Table | undefined;
	afterEveryRender(() => {
		if (
			!HTMLElement.prototype.animate ||
			window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
		) {
			previous = undefined;
			return;
		}
		const round = root.querySelector<HTMLElement>('[data-round]');
		if (!round) {
			// Tres replaces the whole board with the score screen on the winning move.
			const winner = root.querySelector<HTMLElement>('[data-win]')?.dataset['win'];
			if (previous && winner !== undefined) {
				const last = previous;
				if (winner === last.self)
					Array.from(last.hand.values())
						.slice(-2)
						.forEach((card, i) => fly(card, last.pile, card, i * 65));
				else {
					const seat = last.seats.get(winner);
					if (seat) fly(seat, last.pile, last.deck);
				}
			}
			previous = undefined;
			return;
		}
		const now = snapshot(root, round);
		if (previous && previous.round === now.round) transition(previous, now);
		previous = now;
	});
}
