# tres

Digitales Kartenfarben-Duell (Shedding-Spiel) im Browser: solo gegen Bots oder zu zweit bis zu viert
über einen Raumcode. Angular-Frontend, kleiner Node-Server, gemeinsame Spiellogik in TypeScript.

## Lokal starten

```bash
npm install
npm run start:server   # baut und startet den Spielserver auf Port 3000
npm start              # Angular auf http://localhost:4200
```

Einzelspiel funktioniert ohne Server. Mehrspieler braucht den Server.

## Skripte

| Befehl | Zweck |
| --- | --- |
| `npm start` | Angular-Dev-Server |
| `npm run build` | Produktions-Build nach `dist/tres/browser` |
| `npm test` | Angular-/Vitest-Tests für App und gemeinsame Logik |
| `npm run test:server` | Serviertests (Räume, API) |
| `npm run start:server` | Server bauen und starten |
| `npm run build:server` | Server nach `dist-server/` kompilieren |

## Aufbau

- `shared/game/` – reine Spiellogik (Karten, Regeln, Bot-Heuristik, Raum-DTOs), von Client und Server genutzt.
- `server/` – HTTP-API, Räume im Speicher, personalisierte Zustände, Bots, „Tres!“-Fenster.
- `src/app/` – Angular-Oberfläche; Einzelspiel mit lokaler Statistik, Mehrspieler über Polling.

## Deployment

Siehe [`DEPLOY.md`](./DEPLOY.md).
