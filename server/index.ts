import { createApp } from './http';
import { RoomRegistry } from './rooms';

const port = Number(process.env['PORT'] ?? 3000);
const allowedOrigins = (
	process.env['CORS_ORIGINS'] ??
	'http://localhost:4200,http://localhost:4201,https://maxbelich.github.io'
)
	.split(',')
	.map((origin) => origin.trim())
	.filter(Boolean);

const registry = new RoomRegistry();
const server = createApp(registry, allowedOrigins);

server.listen(port, () => {
	console.log(`tres server läuft auf Port ${port}`);
});

function shutdown(): void {
	server.close(() => {
		registry.close();
		process.exit(0);
	});
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
