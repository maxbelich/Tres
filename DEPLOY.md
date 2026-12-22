# Deployment – Max’ Games

Die Startseite liegt unter `/Tres/`. Die Parameter `?game=tres`, `?game=level10`, `?game=island` und `?game=durak` öffnen die Spiele direkt. Alte Links mit `?room=…` öffnen Tres. Der gemeinsame Server bedient `/api/rooms`, `/api/level10`, `/api/island` und `/api/durak`. Unter `/api/health` werden alle vier Spiele aufgeführt. Siehe [Level-10-Plan](specs/level-10-plan.md).

## Veröffentlichung in `maxbelich/Tres`

Im Workshop-Repo liegt das Spiel unter `project-tres/`. Für `maxbelich/Tres` wird genau dieser Ordner
als Repo-Wurzel veröffentlicht. Nur dort greifen `.github/workflows/deploy-pages.yml` und `render.yaml`;
im Workshop-Repo selbst sind sie inaktiv.

```bash
# aus dem Workshop-Repo
git subtree split --prefix=project-tres -b tres-main
git push https://github.com/maxbelich/Tres.git tres-main:main
```

Nach jedem Epic denselben Befehl wiederholen. Der Branch enthält nur das Spiel – keine Workshop-Dateien.

## Server (Render, kostenlos)

1. Konto auf [render.com](https://render.com) anlegen (keine Kreditkarte nötig).
2. **New → Web Service**, das GitHub-Repo `maxbelich/Tres` verbinden.
3. Einstellungen:
   - Name: `tres-server` (bestimmt die URL `https://tres-server.onrender.com`)
   - Runtime: Node
   - Build Command: `npm install && npm run build:server`
   - Start Command: `npm run server`
   - Plan: Free
4. Environment-Variable `CORS_ORIGINS` auf `https://maxbelich.github.io` setzen (bereits in `render.yaml`).
5. Deployen. Der kostenlose Dienst schläft nach 15 Minuten ohne Traffic; der erste Aufruf danach dauert
   etwa eine Minute. Räume liegen nur im Speicher und sind nach einem Neustart weg.

Wenn du einen anderen Dienstnamen wählst, passe die URL in `src/app/multiplayer/api.ts` an.

## Frontend (GitHub Pages)

1. Im Repo unter **Settings → Pages** als Source **GitHub Actions** wählen.
2. Der Workflow `.github/workflows/deploy-pages.yml` baut bei jedem Push auf `main` mit
   `--base-href /Tres/` und veröffentlicht `dist/tres/browser`.
3. Adresse: `https://maxbelich.github.io/Tres/`

## Lokal

```bash
npm install
npm run start:server
npm start
```

Das Frontend nutzt lokal automatisch `http://localhost:3000`; produktiv
`https://tres-server.onrender.com`.

## Grenzen des kostenlosen Aufbaus

- Render schläft nach 15 Minuten ohne Anfrage ein (Kaltstart ca. 1 Minute).
- Räume und Tokens leben nur im Server-Speicher; ein Neustart beendet laufende Partien.
- Kein Konto, kein Chat, keine Zuschauer; Statistik bleibt lokal im Einzelspiel.
