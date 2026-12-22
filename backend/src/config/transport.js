import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';
import { isAbsolute, relative, sep } from 'node:path';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readPort } from './env.js';

const root = realpathSync(fileURLToPath(new URL('../../../', import.meta.url)));

function externalFile(value) {
    if (!value || !isAbsolute(value)) throw new Error('Gebruik een absoluut TLS-pad.');
    const file = realpathSync(value);
    const local = relative(root, file);
    if (!isAbsolute(local) && !local.startsWith('..' + sep)) {
        throw new Error('Bewaar TLS-bestanden buiten het project.');
    }
    return readFileSync(file);
}

export function productionOrigin(value, port) {
    let url;
    try {
        url = new URL(value);
    } catch {
        throw new Error('Ongeldige PUBLIC_ORIGIN.');
    }
    if (url.protocol !== 'https:' || value !== url.origin || Number(url.port || 443) !== port) {
        throw new Error('PUBLIC_ORIGIN vereist een HTTPS-origin met de juiste poort.');
    }
    return url.origin;
}

// Deze listener kent geen Express-routes en verwerkt geen logins of sessies.
export function redirectOnly(origin) {
    return http.createServer((req, res) => {
        const path = req.url.split('?')[0];
        if (!['GET', 'HEAD'].includes(req.method) || req.headers.authorization || req.headers.cookie ||
            !path.startsWith('/') || path.startsWith('//') || path.includes('\\') || /^\/api(?:\/|$)/i.test(path)) {
            res.writeHead(403, { Connection: 'close' }).end();
            return;
        }
        res.writeHead(308, { Location: origin + path }).end();
    });
}

export function startProduction(app, port) {
    const origin = productionOrigin(process.env.PUBLIC_ORIGIN, port);
    const address = process.env.TLS_BIND_ADDRESS ?? '127.0.0.1';
    const httpPort = readPort('HTTP_PORT', 80);
    if (!isIP(address) || httpPort === port) throw new Error('Ongeldig luisteradres of poortconflict.');
    let server;
    try {
        server = https.createServer({
            minVersion: 'TLSv1.2',
            cert: externalFile(process.env.TLS_CERT_FILE),
            key: externalFile(process.env.TLS_KEY_FILE),
        }, app);
    } catch {
        throw new Error('TLS-configuratie ontbreekt of is ongeldig. Controleer certificaat en sleutel buiten het project.');
    }
    const redirect = redirectOnly(origin);
    server.listen(port, address);
    redirect.listen(httpPort, address);
    return { server, redirect };
}
