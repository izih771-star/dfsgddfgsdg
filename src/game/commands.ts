import {
  formatBytes,
  getNode,
  hasAccess,
  listDirEntries,
  readFileContent,
  removeFile,
  resolvePath,
  writeFile,
} from './fs';
import {
  activateContract,
  buyStoreItem,
  claimContractReward,
  syncContracts,
} from './progression';
import { DiscoveredCred, GameState, OutputSpan, TerminalEntry } from './types';
import { LOCAL_IP } from './world';

export type SoundEffect =
  | 'key'
  | 'ok'
  | 'error'
  | 'scan'
  | 'exploit'
  | 'loot'
  | 'alert'
  | 'contract';

export interface CommandResult {
  nextState: GameState;
  sound?: SoundEffect;
  openWindow?: 'netmap' | 'mail' | 'files' | 'store' | 'notes';
}

export function formatPrompt(state: GameState): string {
  const host = state.hosts[state.currentHostIp];
  const hostLabel = host?.hostname?.split('.')[0] ?? state.currentHostIp;
  const sigil = state.currentAccess === 'root' ? '#' : '$';
  const cwdShort =
    state.currentHostIp === LOCAL_IP && state.cwd.startsWith('/home/sletar')
      ? state.cwd.replace('/home/sletar', '~')
      : state.cwd;
  return `${state.currentUser}@${hostLabel}:${cwdShort}${sigil}`;
}

function appendEntry(
  state: GameState,
  entry: Omit<TerminalEntry, 'id'>
): GameState {
  const full: TerminalEntry = { ...entry, id: state.nextEntryId };
  const entries = [...state.terminalEntries, full].slice(-180);
  return {
    ...state,
    terminalEntries: entries,
    nextEntryId: state.nextEntryId + 1,
  };
}

function out(state: GameState, spans: OutputSpan[]): GameState {
  return appendEntry(state, { kind: 'output', spans });
}

function outLine(state: GameState, text: string, tone: OutputSpan['tone'] = 'default'): GameState {
  return out(state, [{ text, tone }]);
}

function addCred(state: GameState, cred: DiscoveredCred): GameState {
  const exists = state.discoveredCreds.some(
    (c) =>
      c.hostIp === cred.hostIp &&
      c.username === cred.username &&
      c.password === cred.password
  );
  if (exists) return state;
  return {
    ...state,
    discoveredCreds: [...state.discoveredCreds, cred],
  };
}

function revealNeighbors(state: GameState, hostIp: string): GameState {
  const host = state.hosts[hostIp];
  if (!host) return state;
  let updated = false;
  const nextHosts = { ...state.hosts };
  for (const linkIp of host.links) {
    const neighbor = nextHosts[linkIp];
    if (neighbor && !neighbor.discovered) {
      nextHosts[linkIp] = { ...neighbor, discovered: true };
      updated = true;
    }
  }
  return updated ? { ...state, hosts: nextHosts } : state;
}

function resolveHostByArg(state: GameState, raw: string | undefined) {
  if (!raw) return null;
  if (state.hosts[raw]) return state.hosts[raw];
  const lower = raw.toLowerCase();
  return (
    Object.values(state.hosts).find(
      (h) =>
        h.hostname.toLowerCase() === lower ||
        h.hostname.toLowerCase().startsWith(lower) ||
        h.domain.toLowerCase() === lower
    ) ?? null
  );
}

export function executeCommand(state: GameState, rawInput: string): CommandResult {
  const trimmed = rawInput.trim();
  const prompt = formatPrompt(state);

  if (!trimmed) {
    return {
      nextState: appendEntry(state, { kind: 'command', prompt, text: '' }),
    };
  }

  let next = appendEntry(state, { kind: 'command', prompt, text: trimmed });
  next = {
    ...next,
    commandsRun: next.commandsRun + 1,
    commandHistory:
      next.commandHistory[next.commandHistory.length - 1] === trimmed
        ? next.commandHistory
        : [...next.commandHistory.slice(-49), trimmed],
  };

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);
  const currentHost = next.hosts[next.currentHostIp];
  const homeDir = next.currentHostIp === LOCAL_IP ? '/home/sletar' : `/home/${next.currentUser}`;

  switch (cmd) {
    case 'clear':
      return {
        nextState: { ...next, terminalEntries: [] },
        sound: 'key',
      };

    case 'help':
    case '?': {
      const lines: OutputSpan[][] = [
        [{ text: 'Доступные команды терминала Grey OS:', tone: 'amber' }],
        [
          { text: '  nmap <ip>         ', tone: 'bright' },
          { text: 'Сканирование открытых портов и служб цели', tone: 'muted' },
        ],
        [
          { text: '  scan <ip>         ', tone: 'bright' },
          { text: 'Поиск уязвимостей (CVE) на обнаруженных портах', tone: 'muted' },
        ],
        [
          { text: '  exploit <ip> <p>  ', tone: 'bright' },
          { text: 'Атаковать указанный порт (например: exploit 192.168.10.24 21)', tone: 'muted' },
        ],
        [
          { text: '  decipher <hash>   ', tone: 'bright' },
          { text: 'Подобрать пароль по хешу из утечки или /etc/shadow', tone: 'muted' },
        ],
        [
          { text: '  ssh <user>@<ip>   ', tone: 'bright' },
          { text: 'Подключиться к удалённому серверу по SSH', tone: 'muted' },
        ],
        [
          { text: '  ls / cd / pwd     ', tone: 'bright' },
          { text: 'Навигация по файловой системе текущего узла', tone: 'muted' },
        ],
        [
          { text: '  cat <файл>        ', tone: 'bright' },
          { text: 'Прочитать содержимое файла или отчёта', tone: 'muted' },
        ],
        [
          { text: '  scp <файл>        ', tone: 'bright' },
          { text: 'Скачать файл в локальную папку /home/sletar/loot', tone: 'muted' },
        ],
        [
          { text: '  rm <файл>         ', tone: 'bright' },
          { text: 'Удалить файл (для логов лучше использовать rmlog)', tone: 'muted' },
        ],
        [
          { text: '  rmlog             ', tone: 'bright' },
          { text: 'Очистить журналы входа (/var/log) на текущем узле', tone: 'muted' },
        ],
        [
          { text: '  missions / creds  ', tone: 'bright' },
          { text: 'Список контрактов / найденные пароли и учётки', tone: 'muted' },
        ],
        [
          { text: '  claim <id>        ', tone: 'bright' },
          { text: 'Забрать награду за выполненный контракт', tone: 'muted' },
        ],
        [
          { text: '  store / buy <id>  ', tone: 'bright' },
          { text: 'Показать или купить инструменты для взлома', tone: 'muted' },
        ],
        [
          { text: '  whois <ip> / ping ', tone: 'bright' },
          { text: 'Справка об организации / проверка отклика узла', tone: 'muted' },
        ],
        [
          { text: '  exit / disconnect ', tone: 'bright' },
          { text: 'Отключиться от удалённого сервера (сбрасывает трассировку)', tone: 'muted' },
        ],
      ];
      for (const line of lines) next = out(next, line);
      return { nextState: next, sound: 'ok' };
    }

    case 'whoami':
      next = out(next, [
        { text: next.currentUser, tone: next.currentAccess === 'root' ? 'sage' : 'bright' },
        { text: ` (уровень: ${next.currentAccess}, узел: ${currentHost.hostname})`, tone: 'muted' },
      ]);
      return { nextState: next };

    case 'pwd':
      return { nextState: outLine(next, next.cwd, 'bright') };

    case 'ifconfig':
      next = outLine(next, `eth0: ${LOCAL_IP}/24  hostname: sletar-ws`, 'bright');
      next = outLine(
        next,
        `active-shell: ${currentHost.ip} (${currentHost.hostname}) · stealth: x${next.stealthFactor.toFixed(2)}`,
        'muted'
      );
      return { nextState: next };

    case 'status':
      next = out(next, [
        { text: `Баланс: ${next.credits} ₵`, tone: 'amber' },
        { text: ` · Репутация: ${next.reputation}`, tone: 'muted' },
        { text: ` · ExploitKit v${next.exploitLevel}`, tone: 'bright' },
        { text: ` · CipherBreaker v${next.cipherLevel}`, tone: 'bright' },
        {
          text: ` · GhostProxy ${next.stealthFactor < 1 ? 'вкл' : 'выкл'}`,
          tone: next.stealthFactor < 1 ? 'sage' : 'muted',
        },
      ]);
      return { nextState: next };

    case 'history':
      if (next.commandHistory.length === 0) {
        return { nextState: outLine(next, 'История команд пуста.', 'muted') };
      }
      next.commandHistory.slice(-15).forEach((entry, idx) => {
        next = outLine(next, `  ${idx + 1}  ${entry}`, 'muted');
      });
      return { nextState: next };

    case 'ls': {
      const targetPath = args[0] ? resolvePath(next.cwd, args[0], homeDir) : next.cwd;
      const res = listDirEntries(currentHost.fs, targetPath, next.currentAccess);
      if (!res.ok) {
        return { nextState: outLine(next, res.error, 'crimson'), sound: 'error' };
      }
      if (res.entries.length === 0) {
        return { nextState: outLine(next, '(пусто)', 'muted') };
      }
      for (const entry of res.entries) {
        const accessible = hasAccess(next.currentAccess, entry.minAccess);
        const tag = entry.type === 'dir' ? 'dir ' : formatBytes(entry.size).padEnd(8);
        const suffix = entry.type === 'dir' ? '/' : '';
        next = out(next, [
          { text: `${tag}  `, tone: 'muted' },
          {
            text: `${entry.name}${suffix}`,
            tone: !accessible
              ? 'crimson'
              : entry.type === 'dir'
                ? 'amber'
                : entry.lootId
                  ? 'sage'
                  : 'bright',
          },
          {
            text: entry.lootId
              ? '  [целевой файл]'
              : entry.isLog
                ? '  [журнал]'
                : !accessible
                  ? `  [нужен ${entry.minAccess}]`
                  : '',
            tone: !accessible ? 'crimson' : 'muted',
          },
        ]);
      }
      return { nextState: next };
    }

    case 'cd': {
      const targetPath = resolvePath(next.cwd, args[0] ?? '~', homeDir);
      const node = getNode(currentHost.fs, targetPath);
      if (!node) {
        return { nextState: outLine(next, `cd: директория не найдена: ${args[0]}`, 'crimson'), sound: 'error' };
      }
      if (node.type !== 'dir') {
        return { nextState: outLine(next, `cd: ${node.name}: не директория`, 'crimson'), sound: 'error' };
      }
      if (!hasAccess(next.currentAccess, node.minAccess)) {
        return {
          nextState: outLine(next, `cd: отказано в доступе (нужен уровень ${node.minAccess})`, 'crimson'),
          sound: 'error',
        };
      }
      return { nextState: { ...next, cwd: targetPath } };
    }

    case 'cat': {
      if (!args[0]) {
        return { nextState: outLine(next, 'Использование: cat <путь к файлу>', 'amber'), sound: 'error' };
      }
      const targetPath = resolvePath(next.cwd, args[0], homeDir);
      const res = readFileContent(currentHost.fs, targetPath, next.currentAccess);
      if (!res.ok) {
        return { nextState: outLine(next, res.error, 'crimson'), sound: 'error' };
      }
      next = outLine(next, `── ${res.node.name} ──`, 'amber');
      for (const line of res.content.split('\n')) {
        next = outLine(next, line, 'default');
      }
      // Automatically reveal any IP mentioned inside intel files
      for (const h of Object.values(next.hosts)) {
        if (!h.discovered && res.content.includes(h.ip)) {
          next = {
            ...next,
            hosts: {
              ...next.hosts,
              [h.ip]: { ...h, discovered: true },
            },
          };
          next = outLine(next, `На карте сети обнаружен новый узел: ${h.hostname} (${h.ip})`, 'sage');
        }
      }
      return { nextState: next, sound: 'ok' };
    }

    case 'rm': {
      if (!args[0]) {
        return { nextState: outLine(next, 'Использование: rm <файл>', 'amber'), sound: 'error' };
      }
      const targetPath = resolvePath(next.cwd, args[0], homeDir);
      const res = removeFile(currentHost.fs, targetPath, next.currentAccess);
      if (!res.ok) {
        return { nextState: outLine(next, res.error, 'crimson'), sound: 'error' };
      }
      const isLog = Boolean(res.removed.isLog);
      next = {
        ...next,
        hosts: {
          ...next.hosts,
          [currentHost.ip]: {
            ...currentHost,
            fs: res.nextRoot,
            logsWiped: isLog ? true : currentHost.logsWiped,
            logsDirty: isLog ? false : currentHost.logsDirty,
          },
        },
      };
      next = outLine(
        next,
        isLog
          ? `Журнал ${res.removed.name} уничтожен. Следы входа зачищены.`
          : `Файл ${res.removed.name} удалён.`,
        'sage'
      );
      return { nextState: syncContracts(next), sound: 'ok' };
    }

    case 'rmlog': {
      if (currentHost.isLocal) {
        return { nextState: outLine(next, 'Локальные журналы чисты.', 'muted') };
      }
      next = {
        ...next,
        hosts: {
          ...next.hosts,
          [currentHost.ip]: {
            ...currentHost,
            logsWiped: true,
            logsDirty: false,
          },
        },
      };
      next = out(next, [
        { text: 'rmlog: ', tone: 'amber' },
        { text: `записи о подключении в /var/log/auth.log на ${currentHost.hostname} зачищены.`, tone: 'sage' },
      ]);
      return { nextState: syncContracts(next), sound: 'ok' };
    }

    case 'ping': {
      const host = resolveHostByArg(next, args[0]);
      if (!host) {
        return { nextState: outLine(next, 'ping: узел не найден. Укажи IP (например: ping 192.168.10.24).', 'crimson'), sound: 'error' };
      }
      next = outLine(next, `PING ${host.hostname} (${host.ip}): 64 bytes icmp_seq=1 ttl=56 time=24ms`, 'sage');
      next = outLine(next, `Узел отвечает. IDS: ${host.firewall}`, 'muted');
      return { nextState: next, sound: 'scan' };
    }

    case 'whois': {
      const host = resolveHostByArg(next, args[0]);
      if (!host) {
        return { nextState: outLine(next, 'Использование: whois <ip>', 'amber'), sound: 'error' };
      }
      next = outLine(next, `Организация: ${host.org} (${host.domain})`, 'amber');
      next = outLine(next, `Хост: ${host.hostname} · IP: ${host.ip} · Уровень: Tier ${host.tier}`, 'bright');
      next = outLine(next, host.description, 'muted');
      next = outLine(next, `Защита: ${host.firewall}`, 'muted');
      return { nextState: next, sound: 'ok' };
    }

    case 'nmap': {
      const host = resolveHostByArg(next, args[0]);
      if (!host) {
        return {
          nextState: outLine(next, 'Использование: nmap <ip> (например: nmap 192.168.10.24)', 'amber'),
          sound: 'error',
        };
      }
      next = {
        ...next,
        hosts: {
          ...next.hosts,
          [host.ip]: {
            ...host,
            discovered: true,
            scanned: true,
          },
        },
      };
      next = revealNeighbors(next, host.ip);
      next = out(next, [
        { text: `Отчёт nmap для ${host.hostname} (${host.ip})`, tone: 'amber' },
        { text: ` · ${host.org}`, tone: 'muted' },
      ]);
      next = outLine(next, 'ПОРТ      ПРОТОКОЛ  СЛУЖБА       ВЕРСИЯ', 'muted');
      for (const p of host.ports) {
        next = out(next, [
          { text: `${String(p.port).padEnd(10)}`, tone: 'sage' },
          { text: `${p.protocol.padEnd(10)}`, tone: 'muted' },
          { text: `${p.service.padEnd(13)}`, tone: 'bright' },
          { text: p.version, tone: 'default' },
        ]);
      }
      next = outLine(next, `Следующий шаг: scan ${host.ip}`, 'muted');
      return { nextState: syncContracts(next), sound: 'scan' };
    }

    case 'scan': {
      const host = resolveHostByArg(next, args[0]);
      if (!host) {
        return { nextState: outLine(next, 'Использование: scan <ip>', 'amber'), sound: 'error' };
      }
      if (!host.scanned) {
        next = {
          ...next,
          hosts: {
            ...next.hosts,
            [host.ip]: { ...host, discovered: true, scanned: true, vulnScanned: true },
          },
        };
      } else {
        next = {
          ...next,
          hosts: {
            ...next.hosts,
            [host.ip]: { ...host, vulnScanned: true },
          },
        };
      }
      next = outLine(next, `Анализ уязвимостей на ${host.hostname} (${host.ip}):`, 'amber');
      let foundAny = false;
      for (const p of host.ports) {
        if (!p.vuln) continue;
        foundAny = true;
        const canRun = next.exploitLevel >= p.vuln.requiredExploitLevel;
        next = out(next, [
          { text: `  порт ${p.port} · ${p.vuln.cve} `, tone: canRun ? 'sage' : 'amber' },
          { text: `— ${p.vuln.title}`, tone: 'bright' },
        ]);
        next = outLine(
          next,
          canRun
            ? `    Готов к атаке: exploit ${host.ip} ${p.port}`
            : `    Требуется ExploitKit v${p.vuln.requiredExploitLevel} (открой Маркет)`,
          canRun ? 'muted' : 'crimson'
        );
      }
      if (!foundAny) {
        next = outLine(next, '  Известных уязвимостей не обнаружено.', 'muted');
      }
      return { nextState: syncContracts(next), sound: 'scan' };
    }

    case 'exploit': {
      const host = resolveHostByArg(next, args[0]);
      const portNum = Number(args[1]);
      if (!host || !portNum) {
        return {
          nextState: outLine(next, 'Использование: exploit <ip> <порт> (например: exploit 192.168.10.24 21)', 'amber'),
          sound: 'error',
        };
      }
      const svc = host.ports.find((p) => p.port === portNum);
      if (!svc) {
        return {
          nextState: outLine(next, `Порт ${portNum} закрыт или отсутствует на ${host.ip}.`, 'crimson'),
          sound: 'error',
        };
      }
      if (!svc.vuln) {
        return {
          nextState: outLine(next, `Для ${svc.service} ${svc.version} (порт ${portNum}) нет активного эксплойта.`, 'muted'),
          sound: 'error',
        };
      }
      if (next.exploitLevel < svc.vuln.requiredExploitLevel) {
        return {
          nextState: outLine(
            next,
            `Недостаточный уровень инструментов: нужен ExploitKit v${svc.vuln.requiredExploitLevel}. Купи его в Маркете (store).`,
            'crimson'
          ),
          sound: 'error',
        };
      }

      next = outLine(next, `Запуск ${svc.vuln.cve} против ${host.ip}:${portNum}...`, 'amber');
      next = outLine(next, svc.vuln.rewardMessage, 'sage');

      if (svc.vuln.rewardType === 'creds' && svc.vuln.rewardUser && svc.vuln.rewardPassword) {
        next = addCred(next, {
          hostIp: host.ip,
          hostname: host.hostname,
          username: svc.vuln.rewardUser,
          password: svc.vuln.rewardPassword,
          access: svc.vuln.rewardAccess ?? 'user',
          source: svc.vuln.cve,
        });
        next = outLine(
          next,
          `Теперь войди командой: ssh ${svc.vuln.rewardUser}@${host.ip}`,
          'bright'
        );
      }

      return { nextState: syncContracts(next), sound: 'exploit' };
    }

    case 'decipher': {
      const targetHash = args[0];
      if (!targetHash) {
        return {
          nextState: outLine(next, 'Использование: decipher <хеш> (например: decipher md5:b49f2a)', 'amber'),
          sound: 'error',
        };
      }
      for (const host of Object.values(next.hosts)) {
        const account = host.accounts.find((a) => a.passwordHash === targetHash);
        if (account) {
          if (next.cipherLevel < account.hashTier) {
            return {
              nextState: outLine(
                next,
                `Слишком сложный хеш (${targetHash}). Купи CipherBreaker Pro в Маркете.`,
                'crimson'
              ),
              sound: 'error',
            };
          }
          next = addCred(next, {
            hostIp: host.ip,
            hostname: host.hostname,
            username: account.username,
            password: account.password,
            access: account.access,
            source: `decipher ${targetHash}`,
          });
          if (!next.crackedHashes.includes(targetHash)) {
            next = {
              ...next,
              crackedHashes: [...next.crackedHashes, targetHash],
            };
          }
          next = out(next, [
            { text: 'Расшифровано! ', tone: 'sage' },
            { text: `${account.username} : ${account.password}`, tone: 'bright' },
            { text: ` (хост ${host.hostname}, уровень ${account.access})`, tone: 'muted' },
          ]);
          next = outLine(next, `Вход: ssh ${account.username}@${host.ip}`, 'muted');
          return { nextState: syncContracts(next), sound: 'exploit' };
        }
      }
      return {
        nextState: outLine(next, `Хеш ${targetHash} не найден в словарях.`, 'crimson'),
        sound: 'error',
      };
    }

    case 'ssh': {
      const target = args[0];
      if (!target || !target.includes('@')) {
        return {
          nextState: outLine(next, 'Использование: ssh <user>@<ip> [пароль]', 'amber'),
          sound: 'error',
        };
      }
      const [user, ipRaw] = target.split('@');
      const host = resolveHostByArg(next, ipRaw);
      if (!host) {
        return { nextState: outLine(next, `ssh: узел ${ipRaw} недоступен.`, 'crimson'), sound: 'error' };
      }
      if (host.isLocal) {
        return { nextState: outLine(next, 'Ты уже находишься на локальной станции.', 'muted') };
      }
      const account = host.accounts.find((a) => a.username === user);
      if (!account) {
        return { nextState: outLine(next, `ssh: пользователь ${user} не найден на ${host.hostname}.`, 'crimson'), sound: 'error' };
      }
      const explicitPass = args[1];
      const knownCred = next.discoveredCreds.find(
        (c) => c.hostIp === host.ip && c.username === user && c.password === account.password
      );
      if (explicitPass !== account.password && !knownCred) {
        return {
          nextState: outLine(
            next,
            `Доступ закрыт: пароль для ${user}@${host.ip} неизвестен. Сначала взломай порт (scan + exploit) или расшифруй хеш.`,
            'crimson'
          ),
          sound: 'error',
        };
      }

      const prevAccess = host.accessObtained;
      const upgraded =
        !prevAccess ||
        (prevAccess === 'guest' && account.access !== 'guest') ||
        (prevAccess === 'user' && account.access === 'root');

      const startDir = account.access === 'root' ? '/' : `/home/${user}`;
      const validDir = getNode(host.fs, startDir) ? startDir : '/';

      next = {
        ...next,
        currentHostIp: host.ip,
        currentUser: user,
        currentAccess: account.access,
        cwd: validDir,
        traceActive: host.traceRatePerSec > 0,
        hosts: {
          ...next.hosts,
          [host.ip]: {
            ...host,
            discovered: true,
            compromised: true,
            accessObtained: upgraded ? account.access : prevAccess,
            logsDirty: true,
            logsWiped: false,
          },
        },
      };
      next = revealNeighbors(next, host.ip);
      next = out(next, [
        { text: `Подключено к ${host.hostname} (${host.ip})`, tone: 'sage' },
        { text: ` как ${user} [${account.access}]`, tone: 'bright' },
      ]);
      if (host.traceRatePerSec > 0) {
        next = outLine(
          next,
          `ВНИМАНИЕ: обнаружен активный IDS. Не задерживайся дольше лимита трассировки — скачай нужное, выполни rmlog и exit!`,
          'amber'
        );
      }
      return { nextState: syncContracts(next), sound: host.traceRatePerSec > 0 ? 'alert' : 'ok' };
    }

    case 'scp': {
      if (currentHost.isLocal) {
        return { nextState: outLine(next, 'Ты уже на локальной станции — scp нужен на удалённом сервере.', 'muted') };
      }
      if (!args[0]) {
        return { nextState: outLine(next, 'Использование: scp <путь к файлу>', 'amber'), sound: 'error' };
      }
      const targetPath = resolvePath(next.cwd, args[0], homeDir);
      const res = readFileContent(currentHost.fs, targetPath, next.currentAccess);
      if (!res.ok) {
        return { nextState: outLine(next, res.error, 'crimson'), sound: 'error' };
      }
      const localHost = next.hosts[LOCAL_IP];
      const saved = writeFile(
        localHost.fs,
        `/home/sletar/loot/${res.node.name}`,
        res.content,
        'user',
        { size: res.node.size, lootId: res.node.lootId }
      );
      if (!saved.ok) {
        return { nextState: outLine(next, saved.error, 'crimson'), sound: 'error' };
      }
      const lootId = res.node.lootId ?? res.node.name;
      const nextLoot = next.lootCollected.includes(lootId)
        ? next.lootCollected
        : [...next.lootCollected, lootId];

      next = {
        ...next,
        lootCollected: nextLoot,
        hosts: {
          ...next.hosts,
          [LOCAL_IP]: { ...localHost, fs: saved.nextRoot },
        },
      };
      next = out(next, [
        { text: `scp: ${res.node.name} `, tone: 'sage' },
        { text: `(${formatBytes(res.node.size)}) -> /home/sletar/loot/${res.node.name}`, tone: 'bright' },
      ]);
      // Reveal IPs inside downloaded files too
      for (const h of Object.values(next.hosts)) {
        if (!h.discovered && res.content.includes(h.ip)) {
          next = {
            ...next,
            hosts: {
              ...next.hosts,
              [h.ip]: { ...h, discovered: true },
            },
          };
          next = outLine(next, `На карте сети открылся новый узел: ${h.hostname} (${h.ip})`, 'sage');
        }
      }
      return { nextState: syncContracts(next), sound: 'loot' };
    }

    case 'exit':
    case 'disconnect': {
      if (currentHost.isLocal) {
        return { nextState: outLine(next, 'Ты уже на локальной рабочей станции sletar-ws.', 'muted') };
      }
      const prevHost = currentHost;
      const autoWiped = next.autoWiperUnlocked && prevHost.logsDirty;
      if (autoWiped) {
        next = {
          ...next,
          hosts: {
            ...next.hosts,
            [prevHost.ip]: { ...prevHost, logsDirty: false, logsWiped: true },
          },
        };
      }
      next = {
        ...next,
        currentHostIp: LOCAL_IP,
        currentUser: 'sletar',
        currentAccess: 'root',
        cwd: '/home/sletar',
        traceActive: false,
      };
      next = outLine(
        next,
        autoWiped
          ? `Отключено от ${prevHost.hostname}. AutoWiper автоматически очистил логи.`
          : `Отключено от ${prevHost.hostname}. Возврат на sletar-ws.`,
        'sage'
      );
      return { nextState: syncContracts(next), sound: 'ok' };
    }

    case 'creds': {
      if (next.discoveredCreds.length === 0) {
        return { nextState: outLine(next, 'Найденных учётных записей пока нет.', 'muted') };
      }
      next = outLine(next, 'Сохранённые учётные данные:', 'amber');
      for (const c of next.discoveredCreds) {
        next = out(next, [
          { text: `  ${c.username}@${c.hostIp}`, tone: 'sage' },
          { text: ` : ${c.password}`, tone: 'bright' },
          { text: ` [${c.access}] · ${c.hostname}`, tone: 'muted' },
        ]);
      }
      return { nextState: next };
    }

    case 'missions': {
      next = outLine(next, 'Текущие контракты:', 'amber');
      for (const c of next.contracts) {
        const stateLabel =
          c.status === 'claimed'
            ? 'получено'
            : c.status === 'completed'
              ? 'готово к выплате'
              : c.status === 'active'
                ? 'в работе'
                : c.status === 'available'
                  ? 'доступен'
                  : 'закрыт';
        next = out(next, [
          { text: `  [${c.id}] `, tone: 'muted' },
          { text: c.title, tone: c.status === 'completed' ? 'sage' : 'bright' },
          { text: ` — ${c.rewardCredits} ₵ · ${stateLabel}`, tone: c.status === 'completed' ? 'sage' : 'muted' },
        ]);
      }
      return { nextState: next, openWindow: undefined };
    }

    case 'claim': {
      const id = args[0];
      if (!id) {
        return { nextState: outLine(next, 'Использование: claim <id контракта>', 'amber'), sound: 'error' };
      }
      const res = claimContractReward(next, id);
      if (!res.ok) {
        return { nextState: outLine(next, res.error, 'crimson'), sound: 'error' };
      }
      next = outLine(
        res.nextState,
        `Награда получена: +${res.credits} ₵ и +${res.rep} репутации!`,
        'sage'
      );
      return { nextState: next, sound: 'contract' };
    }

    case 'accept': {
      const id = args[0];
      if (!id) {
        return { nextState: outLine(next, 'Использование: accept <id контракта>', 'amber'), sound: 'error' };
      }
      next = activateContract(next, id);
      return { nextState: outLine(next, `Контракт ${id} взят в работу.`, 'sage'), sound: 'ok' };
    }

    case 'store': {
      next = outLine(next, `Маркет инструментов (баланс: ${next.credits} ₵):`, 'amber');
      for (const s of next.store) {
        next = out(next, [
          { text: `  [${s.id}] `, tone: 'muted' },
          { text: s.name, tone: s.purchased ? 'sage' : 'bright' },
          {
            text: s.purchased ? ' — куплено' : ` — ${s.cost} ₵ · ${s.effectLabel}`,
            tone: s.purchased ? 'sage' : 'muted',
          },
        ]);
      }
      next = outLine(next, 'Покупка: buy <id> (или через окно «Маркет»).', 'muted');
      return { nextState: next };
    }

    case 'buy': {
      const id = args[0];
      if (!id) {
        return { nextState: outLine(next, 'Использование: buy <id>', 'amber'), sound: 'error' };
      }
      const res = buyStoreItem(next, id);
      if (!res.ok) {
        return { nextState: outLine(next, res.error, 'crimson'), sound: 'error' };
      }
      return {
        nextState: outLine(res.nextState, `Куплено: ${res.itemName}. Инструмент установлен.`, 'sage'),
        sound: 'contract',
      };
    }

    case 'netmap':
      return { nextState: outLine(next, 'Открыта карта сети.', 'muted'), openWindow: 'netmap' };
    case 'mail':
      return { nextState: outLine(next, 'Открыта почта.', 'muted'), openWindow: 'mail' };
    case 'files':
      return { nextState: outLine(next, 'Открыт проводник файлов.', 'muted'), openWindow: 'files' };
    case 'notes':
      return { nextState: outLine(next, 'Открыт блокнот.', 'muted'), openWindow: 'notes' };

    default:
      return {
        nextState: outLine(
          next,
          `Команда «${cmd}» не найдена. Введи help для списка команд.`,
          'crimson'
        ),
        sound: 'error',
      };
  }
}

const KNOWN_COMMANDS = [
  'help',
  'ls',
  'cd',
  'pwd',
  'cat',
  'rm',
  'rmlog',
  'nmap',
  'scan',
  'exploit',
  'decipher',
  'ssh',
  'scp',
  'exit',
  'disconnect',
  'ping',
  'whois',
  'whoami',
  'ifconfig',
  'status',
  'creds',
  'missions',
  'claim',
  'store',
  'buy',
  'netmap',
  'mail',
  'files',
  'notes',
  'clear',
  'history',
];

export function autocompleteInput(state: GameState, input: string): string {
  const parts = input.split(/\s+/);
  if (parts.length === 1) {
    const prefix = parts[0].toLowerCase();
    const match = KNOWN_COMMANDS.find((c) => c.startsWith(prefix));
    return match ? match + ' ' : input;
  }
  const cmd = parts[0].toLowerCase();
  const last = parts[parts.length - 1];

  if (['nmap', 'scan', 'exploit', 'ping', 'whois'].includes(cmd)) {
    const hostIps = Object.values(state.hosts)
      .filter((h) => h.discovered && !h.isLocal)
      .map((h) => h.ip);
    const hit = hostIps.find((ip) => ip.startsWith(last));
    if (hit) {
      parts[parts.length - 1] = hit;
      return parts.join(' ');
    }
  }

  if (['ls', 'cd', 'cat', 'scp', 'rm'].includes(cmd)) {
    const host = state.hosts[state.currentHostIp];
    const res = listDirEntries(host.fs, state.cwd, state.currentAccess);
    if (res.ok) {
      const hit = res.entries.find((e) => e.name.startsWith(last));
      if (hit) {
        parts[parts.length - 1] = hit.name;
        return parts.join(' ');
      }
    }
  }

  return input;
}
