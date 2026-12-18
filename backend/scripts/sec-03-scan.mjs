import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const version = '8.30.1';
const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' };
const portable = join(env.LOCALAPPDATA || '', 'Programs', 'Gitleaks', version, 'gitleaks.exe');
const binary = env.GITLEAKS_BIN || (process.platform === 'win32' && env.LOCALAPPDATA &&
    existsSync(portable) ? portable : 'gitleaks');

// Gebruik de ingebouwde regels, onafhankelijk van de lokale configuratie van de ontwikkelaar.
delete env.GITLEAKS_CONFIG;
env.GITLEAKS_CONFIG_TOML = '[extend]\nuseDefault = true';

function run(command, args, allowed = [0], input) {
    const result = spawnSync(command, args, {
        env, input, windowsHide: true, timeout: 120000, maxBuffer: 64 * 1024 * 1024,
    });
    if (result.error || result.signal || !allowed.includes(result.status)) {
        throw new Error('Uitvoering mislukt');
    }
    return result;
}

function git(...args) {
    return run('git', args).stdout.toString('utf8');
}

function checkVersion() {
    if (run(binary, ['version']).stdout.toString().trim() !== version) throw new Error();
}

function install() {
    checkVersion();
    if (run('git', ['config', '--get', 'core.hooksPath'], [0, 1]).status === 0) {
        console.error('SEC-03 | core.hooksPath is ingesteld. Controleer de bestaande hooks handmatig.');
        return 1;
    }
    const folder = git('rev-parse', '--git-path', 'hooks').trim();
    const hook = join(folder, 'pre-commit');
    const node = process.execPath.replaceAll('\\', '/').replaceAll("'", "'\\''");
    const content = "#!/bin/sh\n# StudyMemora SEC-03\nexec '" + node + "' backend/scripts/sec-03-scan.mjs staged\n";
    if (existsSync(hook)) {
        if (readFileSync(hook, 'utf8') === content) {
            console.log('SEC-03 | Lokale pre-commit-hook is al aanwezig.');
            return 0;
        }
        console.error('SEC-03 | Bestaande pre-commit-hook behouden. Integreer de controle handmatig.');
        return 1;
    }
    mkdirSync(folder, { recursive: true });
    writeFileSync(hook, content, { flag: 'wx', mode: 0o755 });
    console.log('SEC-03 | Lokale pre-commit-hook geïnstalleerd.');
    return 0;
}

// Lees de nieuwe blob-ID's uit de index of uit elke commit in het opgegeven bereik.
// Behandel hernoemingen als toevoegingen, ook als de bestandsinhoud gelijk blijft.
function changedFiles(range) {
    const flags = ['--raw', '-z', '--no-abbrev', '--no-renames', '--diff-filter=AMT', '--no-ext-diff'];
    const output = range
        ? git('log', '--format=', ...flags, ...range, '--')
        : git('diff', '--cached', ...flags, '--');
    const entries = output.split('\0');
    const files = [];
    for (let i = 0; i < entries.length - 1; i += 2) {
        const match = /^:\d+ (\d+) [a-f0-9]+ ([a-f0-9]+) [AMT]$/.exec(entries[i]);
        if (!match || !entries[i + 1]) throw new Error();
        files.push({ mode: match[1], id: match[2], path: entries[i + 1] });
    }
    return files;
}

// Controleer ook lage entropie en lege literals die generieke regels kunnen missen.
const fallback = /(?:^|[^\w'"`])process\s*\.\s*env\s*(?:\.\s*|\[\s*['"])(JWT_SECRET|DB_USER|DB_PASS(?:WORD)?|MARIADB_(?:ROOT_)?PASSWORD)\b(?:['"]\s*\])?\s*(?:\|\||\?\?)=?\s*['"`]/m;
const examples = new Set(['backend/.env.example', '.env.mariadb.example']);

function extraChecks(files) {
    const findings = new Set();
    const sources = new Map();
    for (const file of files) {
        const example = examples.has(file.path);
        if (!example && /(?:^|\/)(?:\.env(?:$|\.|rc$)|[^/]+\.env$)/i.test(file.path)) {
            findings.add('gevoelig omgevingsbestand');
        }
        if (example && !file.mode.startsWith('100')) findings.add('ongeldig voorbeeldbestand');
        if (file.mode !== '160000' && (example || /\.[cm]?[jt]sx?$/i.test(file.path))) {
            sources.set(file.id, example || sources.get(file.id) || false);
        }
    }
    if (!sources.size) return findings;
    // Eén Git-proces. De inhoud wordt uitsluitend in het geheugen verwerkt.
    const input = [...sources.keys()].join('\n') + '\n';
    const data = run('git', ['cat-file', '--batch'], [0], input).stdout;
    let offset = 0;
    for (const [id, example] of sources) {
        const end = data.indexOf(10, offset);
        const [oid, type, size] = data.toString('ascii', offset, end).split(' ');
        if (end < 0 || oid !== id || type !== 'blob' || !Number.isSafeInteger(+size)) throw new Error();
        offset = end + 1 + Number(size);
        if (data[offset] !== 10) throw new Error();
        const source = data.toString('utf8', end + 1, offset++);
        if (example && source.split(/\r?\n/).some(line => !/^\s*(?:#.*|[A-Z_][A-Z_0-9]*=)?\s*$/.test(line))) {
            findings.add('niet-leeg voorbeeldbestand');
        }
        const match = fallback.exec(source);
        if (match) findings.add(match[1] === 'JWT_SECRET' ? 'JWT-fallback' : 'databasefallback');
    }
    return findings;
}

function scan(range) {
    checkVersion();
    const findings = extraChecks(changedFiles(range));
    const scope = range ? ['--log-opts=' + range.join(' ')] : ['--pre-commit', '--staged'];
    const scan = run(binary, [
        'git', ...scope, '--redact=100', '--no-banner', '--no-color', '--exit-code=23',
        '--ignore-gitleaks-allow', '--gitleaks-ignore-path', join(tmpdir(), randomUUID()),
        '--report-format=json', '--report-path=-', '.',
    ], [0, 23]);
    // Geen details uit Git, diff, JSON of stderr doorgeven aan de terminal of CI.
    const log = scan.stderr.toString().replace(/WRN\s+leaks found:\s+\d+/ig, '');
    const report = JSON.parse(scan.stdout.toString());
    if (/\b(?:ERR|FTL|WRN)\b/.test(log) || !Array.isArray(report) ||
        (scan.status === 23) !== (report.length > 0)) throw new Error();
    if (report.length) findings.add('Gitleaks (' + report.length + ')');
    if (findings.size) {
        console.error('SEC-03 | GEBLOKKEERD | ' + [...findings].join(', '));
        return 23;
    }
    console.log('SEC-03 | Gitleaks ' + version + ' en aanvullende controles geslaagd.');
    return 0;
}

function main([mode, base, head]) {
    if (git('rev-parse', '--show-prefix').trim()) throw new Error();
    if (mode === 'install') return install();
    if (mode === 'staged') return scan();
    if (mode !== 'range' || ![base, head].every(id => /^[a-f0-9]{40}$/.test(id))) throw new Error();
    if (git('rev-parse', '--is-shallow-repository').trim() !== 'false') throw new Error();
    for (const id of [base, head]) git('cat-file', '-e', id + '^{commit}');
    return scan(['--full-history', '--root', '--diff-merges=first-parent', '--no-renames', base + '..' + head]);
}

try {
    process.exitCode = main(process.argv.slice(2));
} catch {
    console.error('SEC-03 | MISLUKT | Controleer Git, het commitbereik en Gitleaks ' + version + '.');
    process.exitCode = 1;
}
