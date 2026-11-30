import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { createWriteStream, closeSync, openSync } from 'node:fs';
import { access, appendFile, chmod, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';

const root = fileURLToPath(new URL('../', import.meta.url));
const local = path.join(root, '.local');
const children = new Set();
const abort = new AbortController();
let stopping = false;

function say(message) { console.log(`[월간샤인] ${message}`); }
async function exists(file) { try { await access(file); return true; } catch { return false; } }

function launch(command, args, { cwd = root, env = process.env, log } = {}) {
  const fd = log ? openSync(log, 'w', 0o600) : undefined;
  let child;
  try {
    child = spawn(command, args, { cwd, env, detached: true, stdio: log ? ['ignore', fd, fd] : 'inherit' });
  } finally { if (fd !== undefined) closeSync(fd); }
  children.add(child);
  child.once('close', () => children.delete(child));
  // Also attach an error handler when a background service is launched.
  child.on('error', () => {});
  return child;
}

function run(command, args, options) {
  return new Promise((resolve, reject) => {
    const child = launch(command, args, options);
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve() : reject(new Error(`${path.basename(command)} 실행에 실패했어요 (종료 코드 ${code}).`)));
  });
}

async function shutdown(code) {
  if (stopping) return;
  stopping = true;
  abort.abort();
  const active = [...children];
  const closed = Promise.all(active.map(child => new Promise(resolve => child.once('close', resolve))));
  for (const child of active) {
    if (child.pid) { try { process.kill(-child.pid, 'SIGTERM'); } catch { /* already stopped */ } }
  }
  let timer;
  await Promise.race([closed, new Promise(resolve => { timer = setTimeout(resolve, 5000); })]);
  clearTimeout(timer);
  for (const child of children) {
    if (child.pid) { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already stopped */ } }
  }
  say('프런트엔드와 백엔드를 종료했어요.');
  process.exit(code);
}

process.on('SIGINT', () => void shutdown(130));
process.on('SIGTERM', () => void shutdown(143));

function java21(home) {
  const binary = home ? path.join(home, 'bin/java') : 'java';
  const check = spawnSync(binary, ['-XshowSettings:properties', '-version'], { encoding: 'utf8' });
  const output = `${check.stdout || ''}\n${check.stderr || ''}`;
  if (check.status !== 0 || !/version "21(?:\.|\")/.test(output)) return undefined;
  return output.match(/java\.home\s*=\s*(.+)/)?.[1].trim();
}

async function findJava(directory, depth = 0) {
  if (await exists(path.join(directory, 'bin/java'))) return java21(directory);
  if (depth >= 4 || !(await exists(directory))) return undefined;
  for (const item of await readdir(directory, { withFileTypes: true })) {
    if (!item.isDirectory()) continue;
    const home = await findJava(path.join(directory, item.name), depth + 1);
    if (home) return home;
  }
}

async function jdk(env) {
  const cached = path.join(local, 'jdk-21');
  const installed = (env.JAVA_HOME && java21(env.JAVA_HOME)) || java21() || await findJava(cached);
  if (installed) return installed;
  if (process.platform === 'darwin') {
    const result = spawnSync('/usr/libexec/java_home', ['-v', '21'], { encoding: 'utf8' });
    if (result.status === 0) { const home = java21(result.stdout.trim()); if (home) return home; }
  }
  const os = { darwin: 'mac', linux: 'linux' }[process.platform];
  const arch = { arm64: 'aarch64', x64: 'x64' }[process.arch];
  if (!os || !arch) throw new Error('이 환경에서는 JDK 21을 직접 설치하고 JAVA_HOME을 지정해 주세요.');
  say('JDK 21이 없어 프로젝트의 .local/에 내려받고 있어요. 최초 실행에만 시간이 걸려요.');
  const response = await fetch(`https://api.adoptium.net/v3/assets/latest/21/hotspot?architecture=${arch}&image_type=jdk&os=${os}&vendor=eclipse`, { signal: AbortSignal.any([abort.signal, AbortSignal.timeout(30000)]) });
  if (!response.ok) throw new Error('JDK 정보를 가져오지 못했어요. 네트워크를 확인해 주세요.');
  const releases = await response.json();
  const archive = releases[0]?.binary?.package;
  if (!archive?.link?.startsWith('https://') || !/^[a-f0-9]{64}$/i.test(archive.checksum || '')) throw new Error('JDK 다운로드 정보를 확인할 수 없어요.');
  const directory = path.join(local, `jdk-download-${randomBytes(6).toString('hex')}`);
  await mkdir(directory, { recursive: true });
  try {
    const download = await fetch(archive.link, { signal: AbortSignal.any([abort.signal, AbortSignal.timeout(600000)]) });
    if (!download.ok || !download.body) throw new Error('JDK 다운로드에 실패했어요.');
    const file = path.join(directory, 'jdk.tar.gz');
    const hash = createHash('sha256');
    const input = Readable.fromWeb(download.body);
    input.on('data', chunk => hash.update(chunk));
    await pipeline(input, createWriteStream(file), { signal: abort.signal });
    if (hash.digest('hex') !== archive.checksum.toLowerCase()) throw new Error('JDK 체크섬이 일치하지 않아요. 다시 실행해 주세요.');
    const extracted = path.join(directory, 'unpacked');
    await mkdir(extracted);
    await run('tar', ['-xzf', file, '-C', extracted]);
    if (!(await findJava(extracted))) throw new Error('내려받은 JDK를 실행할 수 없어요.');
    await rm(cached, { recursive: true, force: true });
    await rename(extracted, cached);
    return await findJava(cached);
  } finally { await rm(directory, { recursive: true, force: true }); }
}

async function checkPort(port) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', () => reject(new Error(`${port} 포트가 사용 중이에요. 기존 서버를 종료하거나 .env.local의 PORT / FRONTEND_PORT를 바꿔 주세요.`)));
    server.listen(port, '127.0.0.1', () => server.close(resolve));
  });
}

function portNumber(value, name) {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`${name}는 1~65535 사이의 포트 번호여야 해요.`);
  return port;
}

async function ready(url, service, child, log, timeout) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline && !stopping) {
    if (child.exitCode !== null || child.signalCode !== null) break;
    try {
      const result = await fetch(url, { signal: AbortSignal.any([abort.signal, AbortSignal.timeout(1500)]) });
      if (result.ok) return;
    } catch { /* the server is starting */ }
    await delay(300, undefined, { signal: abort.signal });
  }
  throw new Error(`${service}가 준비되지 않았어요. 로그를 확인해 주세요: ${log}`);
}

function watch(child, name, log) {
  child.once('error', error => { if (!stopping) { console.error(`${name}: ${error.message}`); void shutdown(1); } });
  child.once('exit', code => { if (!stopping) { console.error(`${name}가 종료되었어요. 로그: ${log}`); void shutdown(code || 1); } });
}

async function main() {
  if (process.argv.length > 2) throw new Error('프로젝트 루트에서 ./dev.sh로 실행해 주세요. 설정은 .env.local에서 변경할 수 있어요.');
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 12)) throw new Error('Node.js 22.12 이상이 필요해요.');
  if (!['darwin', 'linux'].includes(process.platform)) throw new Error('macOS 또는 Linux에서 ./dev.sh를 실행해 주세요.');
  const settings = path.join(root, '.env.local');
  const saved = await exists(settings) ? parseEnv(await readFile(settings, 'utf8')) : {};
  const env = { SEED_SAMPLE: 'true', VITE_DEMO_MODE: 'false', ...saved, ...process.env };
  if (!env.ADMIN_PASSWORD && !env.ADMIN_PASSWORD_HASH) {
    env.ADMIN_PASSWORD = randomBytes(24).toString('base64url');
    await appendFile(settings, `\n# ./dev.sh가 생성한 로컬 관리자 비밀번호\nADMIN_PASSWORD=${env.ADMIN_PASSWORD}\n`, { mode: 0o600 });
    await chmod(settings, 0o600);
    say('관리자 비밀번호를 생성해 .env.local에 저장했어요.');
  }
  if (!env.ADMIN_PASSWORD_HASH && (Buffer.byteLength(env.ADMIN_PASSWORD) < 12 || Buffer.byteLength(env.ADMIN_PASSWORD) > 72)) throw new Error('ADMIN_PASSWORD는 UTF-8 기준 12~72바이트여야 해요. .env.local을 확인해 주세요.');
  const backendPort = portNumber(env.PORT || 8080, 'PORT');
  const frontendPort = portNumber(env.FRONTEND_PORT || 5173, 'FRONTEND_PORT');
  if (backendPort === frontendPort) throw new Error('백엔드와 프런트엔드 포트는 서로 달라야 해요.');
  await Promise.all([checkPort(backendPort), checkPort(frontendPort)]);
  await mkdir(path.join(local, 'logs'), { recursive: true });
  const javaHome = await jdk(env);
  const runtime = { ...env, JAVA_HOME: javaHome, PATH: `${path.join(javaHome, 'bin')}${path.delimiter}${env.PATH || ''}`, PORT: String(backendPort) };
  const frontend = path.join(root, 'frontend');
  const fingerprint = createHash('sha256').update(await readFile(path.join(frontend, 'package.json'))).update(await readFile(path.join(frontend, 'package-lock.json'))).digest('hex');
  const marker = path.join(local, 'npm-fingerprint');
  if (!(await exists(path.join(frontend, 'node_modules/.package-lock.json'))) || !(await exists(marker)) || (await readFile(marker, 'utf8')) !== fingerprint) {
    say('프런트엔드 패키지를 설치하고 있어요.');
    await run('npm', ['ci'], { cwd: frontend, env: runtime });
    await writeFile(marker, fingerprint);
  }
  say('백엔드를 빌드하고 있어요.');
  const backend = path.join(root, 'backend');
  await run('bash', ['./gradlew', '--no-daemon', 'bootJar'], { cwd: backend, env: runtime });
  const jars = (await readdir(path.join(backend, 'build/libs'))).filter(name => name.endsWith('.jar') && !name.endsWith('-plain.jar'));
  if (jars.length !== 1) throw new Error('실행 JAR을 선택할 수 없어요. backend/build/libs를 정리하고 다시 실행해 주세요.');
  const backendLog = path.join(local, 'logs/backend.log');
  const frontendLog = path.join(local, 'logs/frontend.log');
  say('백엔드를 시작하고 있어요.');
  const api = launch(path.join(javaHome, 'bin/java'), ['-Djava.awt.headless=true', '-jar', path.join(backend, 'build/libs', jars[0])], { cwd: backend, env: runtime, log: backendLog });
  watch(api, '백엔드', backendLog);
  await ready(`http://127.0.0.1:${backendPort}/actuator/health`, '백엔드', api, backendLog, 120000);
  const web = launch('npm', ['run', 'dev', '--', '--port', String(frontendPort), '--strictPort'], { cwd: frontend, env: { ...runtime, SHINE_API_TARGET: `http://127.0.0.1:${backendPort}` }, log: frontendLog });
  watch(web, '프런트엔드', frontendLog);
  await ready(`http://127.0.0.1:${frontendPort}`, '프런트엔드', web, frontendLog, 30000);
  say(`실행 완료: http://127.0.0.1:${frontendPort}`);
  say(`관리자: http://127.0.0.1:${frontendPort}/admin`);
  say(env.ADMIN_PASSWORD_HASH ? '관리자 인증: 설정한 ADMIN_PASSWORD_HASH 사용' : process.env.ADMIN_PASSWORD ? '관리자 비밀번호: 셸 환경변수 ADMIN_PASSWORD에 지정한 값' : '관리자 비밀번호: .env.local의 ADMIN_PASSWORD 값');
  say('로그: .local/logs/ · 종료: Ctrl+C');
}

main().catch(async error => {
  if (stopping) return;
  console.error(`[월간샤인] ${error.message}`);
  await shutdown(1);
});
