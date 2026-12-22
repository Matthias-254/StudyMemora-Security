import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { probe } from './sec-02-probe.js';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const script = 'backend/scripts/sec-03-scan.mjs';
const baseline = 'd89be38a08dd59f92d04849157f3d7413e171089';
const sec02 = 'f4e14ff5884356418050763a68b133b2a3a21217';

// Elke proef krijgt een eigen index, hooks en Git-configuratie, zonder verwijzing naar de echte index.
function isolated(check) {
    const parent = realpathSync(tmpdir());
    const dir = mkdtempSync(join(parent, 'StudyMemora SEC03-'));
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
    env.GIT_CONFIG_NOSYSTEM = '1';
    env.GIT_CONFIG_GLOBAL = join(dir, 'empty.gitconfig');
    const secret = randomBytes(32).toString('hex');
    const fake = 'const api_key = "' + secret + '";\n';
    const safe = 'const port = process.env.DB_PORT || 3306;\n';
    function run(command, args) {
        const r = spawnSync(command, args, { cwd: dir, env, encoding: 'utf8', timeout: 30000, windowsHide: true });
        if (r.error || r.signal || (r.stdout + r.stderr).includes(secret)) throw new Error('Onveilige testuitvoer');
        return { status: r.status, text: r.stdout + r.stderr };
    }
    function git(...args) {
        const result = run('git', args);
        if (result.status !== 0) throw new Error('Git-testopstelling mislukt');
        return result.text.trim();
    }
    function write(file, text) {
        mkdirSync(dirname(join(dir, file)), { recursive: true });
        writeFileSync(join(dir, file), text);
    }
    function stage(file, content) {
        write(file, content);
        git('add', '--force', '--', file);
    }
    const install = () => run(process.execPath, [script, 'install']);
    const hook = () => run('git', ['hook', 'run', 'pre-commit']);
    try {
        git('init', '-q');
        mkdirSync(join(dir, 'backend/scripts'), { recursive: true });
        copyFileSync(join(root, script), join(dir, script));
        if (install().status !== 0) throw new Error('Testhook niet geïnstalleerd');
        return check({ dir, env, run, git, install, hook, stage, write, fake, safe });
    } finally {
        const target = realpathSync(dir);
        if (dirname(target) !== parent || !basename(target).startsWith('StudyMemora SEC03-')) {
            throw new Error('Onverwacht tijdelijk pad');
        }
        rmSync(target, { recursive: true, force: true, maxRetries: 3 });
    }
}

function range(base, head) {
    const result = spawnSync(process.execPath, [script, 'range', base, head], {
        cwd: root, encoding: 'utf8', timeout: 30000,
        env: { ...process.env, GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'safe.directory',
            GIT_CONFIG_VALUE_0: resolve(root).replaceAll('\\', '/') },
    });
    return { status: result.status, text: result.stderr || '' };
}

const blocked = (r, reason) => r.status === 23 && r.text.includes(reason);
const allowed = r => r.status === 0 && r.text.includes('geslaagd');

export const cases = [
    ['Veilige broncode en niet-geheime defaults', () => isolated(({ stage, hook, safe }) => {
        stage('src/config.js', safe + 'const host = process.env.DB_HOST ?? "localhost";');
        return allowed(hook());
    })],
    ['Lege voorbeelden en genegeerde lokale secrets', () => isolated(({ git, stage, write, fake, hook }) => {
        for (const file of ['.gitignore', 'backend/.env.example', '.env.mariadb.example']) {
            stage(file, readFileSync(join(root, file)));
        }
        write('backend/.env', fake);
        write('.env.mariadb', fake);
        return !git('status', '--porcelain', '--untracked-files=all', '--', 'backend/.env', '.env.mariadb') &&
            allowed(hook());
    })],
    ['Alleen ongestagede secret blijft buiten de scan', () => isolated(({ stage, write, hook, safe, fake }) => {
        stage('partial.js', safe);
        write('partial.js', fake);
        return allowed(hook());
    })],
    ['Gestagede secret blokkeert commit zonder uitlek', () => isolated(({ dir, stage, write, run, git, fake, safe }) => {
        stage('partial.js', fake);
        write('partial.js', safe);
        // Extra stop na pre-commit, zodat ook bij een regressie geen commit ontstaat.
        write('.git/hooks/commit-msg', '#!/bin/sh\necho TweedeStop >&2\nexit 1\n');
        chmodSync(join(dir, '.git/hooks/commit-msg'), 0o755);
        const result = run('git', ['-c', 'user.name=SEC03', '-c', 'user.email=sec03@example.test',
            'commit', '-m', 'SEC-03 tijdelijke weigeringsproef']);
        return result.status !== 0 && result.text.includes('GEBLOKKEERD | Gitleaks') &&
            !result.text.includes('TweedeStop') && git('rev-list', '--all', '--count') === '0';
    })],
    ['Alternatieve Git-index wordt gerespecteerd', () => isolated(({ stage, write, hook, fake, safe, env, dir }) => {
        stage('src.js', safe);
        env.GIT_INDEX_FILE = join(dir, '.git', 'test-index');
        stage('src.js', fake);
        write('src.js', safe);
        return blocked(hook(), 'Gitleaks');
    })],
    ['Lokale configuratie verbergt geen melding', () => isolated(({ stage, write, hook, fake }) => {
        write('.gitleaks.toml', 'ongeldige lokale configuratie');
        stage('config.js', fake.trim() + ' // gitleaks:allow\n');
        return blocked(hook(), 'Gitleaks');
    })],
    ['Historische JWT-fallback gedetecteerd', () => blocked(range(
        'd39f0151e46d388815a623f5a8053b28e0944274', '139e5d71cc7d2e6222d5c3a243e5c5bb7c06c461'
    ), 'JWT-fallback')],
    ['Oude geschiedenis vóór de basis telt niet mee', () => range(baseline, sec02).status === 0],
    ['Later verwijderde JWT-fallback binnen bereik', () => blocked(range(
        'd39f0151e46d388815a623f5a8053b28e0944274', sec02
    ), 'JWT-fallback')],
    ['Nieuwe JWT-fallback met lage entropie', () => isolated(({ stage, hook }) => {
        stage('jwt.js', 'const key = process.env.JWT_SECRET' + ' ?? "voorbeeld";');
        return blocked(hook(), 'JWT-fallback');
    })],
    ['Lege databasefallback geweigerd', () => isolated(({ stage, hook }) => {
        stage('database.js', "const value = process.env.DB_PASS" + " || '';");
        return blocked(hook(), 'databasefallback');
    })],
    ['Geforceerde .env geweigerd, ook zonder inhoud', () => isolated(({ stage, hook }) => {
        stage('backend/.env', '');
        stage('.env.mariadb', 'DB_PORT=3306');
        return blocked(hook(), 'gevoelig omgevingsbestand');
    })],
    ['Ingevuld voorbeeldbestand geweigerd', () => isolated(({ stage, hook }) => {
        stage('backend/.env.example', 'DB_PASS=demo');
        return blocked(hook(), 'niet-leeg voorbeeldbestand');
    })],
    ['Ontbrekende scanner blokkeert de commit', () => isolated(({ env, dir, stage, hook, safe }) => {
        stage('src.js', safe);
        env.GITLEAKS_BIN = join(dir, 'ontbreekt');
        const result = hook();
        return result.status === 1 && result.text.includes('MISLUKT');
    })],
    ['Ongeldig commitbereik geeft een fout', () => range('0'.repeat(40), sec02).status === 1],
    ['Bestaande hook en hooksPath blijven behouden', () => isolated(({ dir, install, git, write }) => {
        const file = '.git/hooks/pre-commit';
        const original = '#!/bin/sh\nexit 1\n';
        write(file, original);
        const existing = install();
        git('config', '--local', 'core.hooksPath', 'eigen-hooks');
        const custom = install();
        return existing.status === 1 && custom.status === 1 && readFileSync(join(dir, file), 'utf8') === original &&
            git('config', '--get', 'core.hooksPath') === 'eigen-hooks';
    })],
    ['SEC-02 weigert een ontbrekende DB_PASS', () => probe({ DB_PASS: undefined }).rejected('DB_PASS')],
];
