import {
  Contract,
  FsNode,
  GameState,
  HostNode,
  MailMessage,
  StoreItem,
  TerminalEntry,
} from './types';

function file(
  name: string,
  content: string,
  minAccess: 'guest' | 'user' | 'root' = 'user',
  extra?: Partial<FsNode>
): FsNode {
  return {
    type: 'file',
    name,
    minAccess,
    content,
    size: content.length * 2 + 64,
    ...extra,
  };
}

function dir(
  name: string,
  children: FsNode[],
  minAccess: 'guest' | 'user' | 'root' = 'guest'
): FsNode {
  const map: Record<string, FsNode> = {};
  for (const child of children) {
    map[child.name] = child;
  }
  return {
    type: 'dir',
    name,
    minAccess,
    children: map,
  };
}

export const LOCAL_IP = '10.42.0.1';

export function createInitialHosts(): Record<string, HostNode> {
  const localHost: HostNode = {
    ip: LOCAL_IP,
    hostname: 'sletar-ws',
    org: 'Частный узел Слетар',
    domain: 'local.grey',
    tier: 0,
    description: 'Рабочая станция Слетар. Зашифрованный VPN-шлюз и локальное хранилище трофеев.',
    isLocal: true,
    mapX: 150,
    mapY: 280,
    links: ['192.168.10.24', '172.16.44.10'],
    initiallyDiscovered: true,
    traceRatePerSec: 0,
    firewall: 'Локальный фильтр (входящие закрыты)',
    ports: [
      {
        port: 22,
        protocol: 'tcp',
        service: 'openssh',
        version: '9.4p1',
        banner: 'OpenSSH_9.4 GreyOS Hardened',
      },
    ],
    accounts: [
      {
        username: 'sletar',
        password: '',
        passwordHash: 'sha256:local-key',
        access: 'root',
        hashTier: 99,
      },
    ],
    fs: dir('/', [
      dir('home', [
        dir('sletar', [
          file(
            'README.txt',
            [
              'Рабочая станция Слетар — Grey OS',
              '================================',
              'Тебя вышвырнули из аналитического отдела корпорации Аквилия,',
              'подвесив на тебя чужой инцидент утечки данных.',
              'Единственный способ вернуть имя — добраться до архива akvilia-core.gov',
              'и вытащить оригинал досье (dossier_sletar.pdf).',
              '',
              'Базовый цикл взлома:',
              '  1. nmap <ip>            — разведка открытых портов и служб',
              '  2. scan <ip>            — поиск уязвимостей (CVE)',
              '  3. exploit <ip> <port>  — запуск эксплойта для получения доступа',
              '  4. decipher <hash>      — расшифровка хешей паролей',
              '  5. ssh <user>@<ip>      — вход в целевую систему',
              '  6. scp <file>           — скачивание файла в /home/sletar/loot',
              '  7. rmlog                — зачистка следов в /var/log',
              '  8. exit                 — возврат на локальную станцию',
              '',
              'Начни с чтения писем (окно «Почта») и цели 192.168.10.24.',
            ].join('\n'),
            'user'
          ),
          file(
            'targets.txt',
            [
              'Известные шлюзы:',
              '  192.168.10.24  — СеверЛогистик (почтовый узел, слабая защита)',
              '  172.16.44.10   — КорсаБанк (шлюз аудита, активен IDS)',
            ].join('\n'),
            'user'
          ),
          dir('tools', [
            file('nmap', 'Бинарный сканер портов и баннеров служб.', 'user', { size: 42180 }),
            file('scan', 'Анализатор CVE-уязвимостей удалённых сервисов.', 'user', { size: 58300 }),
            file('exploit', 'Модуль удалённой эксплуатации (уровень 0).', 'user', { size: 94210 }),
            file('decipher', 'Словарный взломщик хешей паролей.', 'user', { size: 71040 }),
            file('rmlog', 'Утилита затирки журналов аутентификации.', 'user', { size: 19400 }),
          ]),
          dir('loot', [], 'user'),
        ]),
      ]),
      dir('etc', [
        file('hostname', 'sletar-ws', 'guest'),
        file('resolv.conf', 'nameserver 10.42.0.254\ndomain local.grey', 'guest'),
      ]),
      dir('var', [
        dir('log', [
          file('session.log', 'boot: grey-os kernel initialized\nvpn: tunnel ready\n', 'user', {
            isLog: true,
          }),
        ]),
      ]),
    ]),
    logsDirty: false,
    logsWiped: true,
    discovered: true,
    scanned: true,
    vulnScanned: true,
    compromised: true,
    accessObtained: 'root',
  };

  const severHost: HostNode = {
    ip: '192.168.10.24',
    hostname: 'sever-mail.internal',
    org: 'СеверЛогистик',
    domain: 'severlog.ru',
    tier: 1,
    description: 'Устаревший почтовый и файловый шлюз транспортной компании СеверЛогистик.',
    mapX: 390,
    mapY: 165,
    links: [LOCAL_IP, '10.90.8.15'],
    initiallyDiscovered: true,
    traceRatePerSec: 0,
    firewall: 'Минимальный (IDS отключён)',
    ports: [
      {
        port: 21,
        protocol: 'tcp',
        service: 'vsftpd',
        version: '2.3.4',
        banner: '220 vsFTPd 2.3.4 ready',
        vuln: {
          id: 'vuln-vsftpd-234',
          cve: 'CVE-2011-2523',
          title: 'Бэкдор в vsFTPd 2.3.4',
          requiredExploitLevel: 0,
          rewardType: 'creds',
          rewardUser: 'operator',
          rewardPassword: 'nord48',
          rewardAccess: 'user',
          rewardMessage:
            'Утечка конфигурации FTP! Найдена учётная запись operator : nord48 (уровень user).',
        },
      },
      {
        port: 22,
        protocol: 'tcp',
        service: 'openssh',
        version: '7.4p1',
        banner: 'SSH-2.0-OpenSSH_7.4',
      },
      {
        port: 80,
        protocol: 'tcp',
        service: 'http-admin',
        version: '1.4.2',
        banner: 'SeverAdmin Portal 1.4.2',
        vuln: {
          id: 'vuln-sever-http',
          cve: 'CVE-2020-8816',
          title: 'Чтение произвольных файлов в панели SeverAdmin',
          requiredExploitLevel: 0,
          rewardType: 'file_leak',
          hashToCrack: 'md5:b49f2a',
          rewardMessage:
            'Дамп /etc/shadow содержит хеш admin: md5:b49f2a. Используй decipher md5:b49f2a или войди как operator.',
        },
      },
    ],
    accounts: [
      {
        username: 'operator',
        password: 'nord48',
        passwordHash: 'md5:8a11c3',
        access: 'user',
        hashTier: 0,
      },
      {
        username: 'admin',
        password: 'sever_root99',
        passwordHash: 'md5:b49f2a',
        access: 'root',
        hashTier: 0,
      },
    ],
    fs: dir('/', [
      dir('home', [
        dir('operator', [
          file(
            'shift_memo.txt',
            [
              'Памятка дежурного оператора СеверЛогистик:',
              'Финансовая ведомость payroll_q4.csv лежит в /srv/reports.',
              'Внутренний узел партнёров МедикаБио: 10.90.8.15.',
              'Админу: смени наконец пароль на порту 21, ревизия в пятницу!',
            ].join('\n'),
            'user'
          ),
        ]),
      ]),
      dir('srv', [
        dir('reports', [
          file(
            'payroll_q4.csv',
            [
              'department,contractor,amount_rub,note',
              'logistics,ИП Воронов,1420000,перевозка груза 04-А',
              'security,Аквилия Консалтинг,4900000,аудит инцидента «Слетар»',
              'warehouse,СеверТех,860000,обслуживание сканеров',
            ].join('\n'),
            'user',
            { lootId: 'payroll_q4.csv', size: 12480 }
          ),
          file(
            'medika_link.txt',
            'Партнёрский шлюз МедикаБио доступен по IP: 10.90.8.15\nКонтакт: k.orlova@medikabio.net',
            'user'
          ),
        ]),
      ]),
      dir('etc', [
        file('passwd', 'root:x:0:0::/root:/bin/sh\noperator:x:1001:1001::/home/operator:/bin/sh\nadmin:x:1002:1002::/root:/bin/sh', 'user'),
        file('shadow', 'operator:md5:8a11c3\nadmin:md5:b49f2a', 'user'),
      ]),
      dir('var', [
        dir('log', [
          file(
            'auth.log',
            'Dec 28 08:11:02 sever-mail sshd: accepted connection from 192.168.10.2\nDec 28 08:14:19 sever-mail vsftpd: probe detected from external vpn\n',
            'user',
            { isLog: true }
          ),
        ]),
      ]),
    ]),
    logsDirty: false,
    logsWiped: false,
    discovered: true,
    scanned: false,
    vulnScanned: false,
    compromised: false,
    accessObtained: null,
  };

  const korsaHost: HostNode = {
    ip: '172.16.44.10',
    hostname: 'korsa-vault.corp',
    org: 'КорсаБанк',
    domain: 'korsabank.corp',
    tier: 2,
    description: 'Внутренний шлюз сверки и архивных транзакций регионального КорсаБанка.',
    mapX: 395,
    mapY: 400,
    links: [LOCAL_IP, '10.90.8.15', '203.0.113.77'],
    initiallyDiscovered: true,
    traceRatePerSec: 1.15,
    firewall: 'IDS включён (средняя скорость трассировки)',
    ports: [
      {
        port: 22,
        protocol: 'tcp',
        service: 'openssh',
        version: '7.2p2',
        banner: 'SSH-2.0-OpenSSH_7.2p2 Ubuntu',
        vuln: {
          id: 'vuln-korsa-ssh',
          cve: 'CVE-2016-6210',
          title: 'Тайминг-перечисление пользователей OpenSSH 7.2',
          requiredExploitLevel: 0,
          rewardType: 'file_leak',
          hashToCrack: 'sha1:7e3c91',
          rewardMessage:
            'Перехвачен служебный хеш учётной записи auditor: sha1:7e3c91. Расшифруй через decipher sha1:7e3c91.',
        },
      },
      {
        port: 5432,
        protocol: 'tcp',
        service: 'postgres',
        version: '9.6.5',
        banner: 'PostgreSQL 9.6.5 Auth Gateway',
        vuln: {
          id: 'vuln-korsa-pg',
          cve: 'CVE-2019-9193',
          title: 'Повышение привилегий через COPY FROM PROGRAM',
          requiredExploitLevel: 1,
          rewardType: 'creds',
          rewardUser: 'vaultroot',
          rewardPassword: 'korsa#vault24',
          rewardAccess: 'root',
          rewardMessage:
            'Получен полный доступ к базе КорсаБанка! Учётная запись vaultroot : korsa#vault24 (уровень root).',
        },
      },
    ],
    accounts: [
      {
        username: 'auditor',
        password: 'ledger2026',
        passwordHash: 'sha1:7e3c91',
        access: 'user',
        hashTier: 0,
      },
      {
        username: 'vaultroot',
        password: 'korsa#vault24',
        passwordHash: 'sha256:99df0a',
        access: 'root',
        hashTier: 1,
      },
    ],
    fs: dir('/', [
      dir('home', [
        dir('auditor', [
          file(
            'akvilia_payment.txt',
            [
              'СРОЧНО — Внутренняя проверка №114:',
              'Платёж от 14 ноября ушёл на закрытый контур Аквилия Холдинг.',
              'Адрес ядра корпорации: 203.0.113.77 (akvilia-core.gov).',
              'Без GhostProxy и ExploitKit v2 туда лучше не лезть.',
            ].join('\n'),
            'user'
          ),
        ]),
      ]),
      dir('vault', [
        file(
          'audit_ledger.enc',
          [
            '--- KORSABANK AUDIT LEDGER ---',
            'TX-88219: Аквилия -> СеверЛогистик | 4,900,000 RUB | подпись: К. Громов',
            'TX-88240: Аквилия -> МедикаБио      | 18,400,000 RUB | проект: «Чистый Срез»',
            'TX-88305: Фальсификация логов VPN   | исполнитель: отдел ИБ Аквилия',
          ].join('\n'),
          'user',
          { lootId: 'audit_ledger.enc', size: 84200 }
        ),
        file(
          'root_memo.txt',
          'Резервный ключ шифрования архива передан в МедикаБио (10.90.8.15).',
          'root'
        ),
      ]),
      dir('var', [
        dir('log', [
          file(
            'auth.log',
            'Dec 28 08:40:10 korsa-vault sshd: auditor session initialized\nDec 28 08:42:01 korsa-vault ids: anomaly score raised\n',
            'user',
            { isLog: true }
          ),
        ]),
      ]),
    ]),
    logsDirty: false,
    logsWiped: false,
    discovered: true,
    scanned: false,
    vulnScanned: false,
    compromised: false,
    accessObtained: null,
  };

  const medikaHost: HostNode = {
    ip: '10.90.8.15',
    hostname: 'medika-bio.net',
    org: 'МедикаБио',
    domain: 'medikabio.net',
    tier: 3,
    description: 'Исследовательский узел биотехнологической лаборатории МедикаБио. Защищён активным IDS.',
    mapX: 645,
    mapY: 225,
    links: ['192.168.10.24', '172.16.44.10', '203.0.113.77'],
    initiallyDiscovered: false,
    traceRatePerSec: 2.15,
    firewall: 'Активный IDS (высокая скорость трассировки)',
    ports: [
      {
        port: 80,
        protocol: 'tcp',
        service: 'nginx',
        version: '1.10.3',
        banner: 'nginx/1.10.3 (Medika Research Hub)',
        vuln: {
          id: 'vuln-medika-nginx',
          cve: 'CVE-2017-7529',
          title: 'Целочисленное переполнение фильтра диапазонов Nginx',
          requiredExploitLevel: 1,
          rewardType: 'creds',
          rewardUser: 'labtech',
          rewardPassword: 'helix-741',
          rewardAccess: 'user',
          rewardMessage:
            'Извлечён кэш авторизации! Учётная запись labtech : helix-741 (уровень user).',
        },
      },
      {
        port: 6379,
        protocol: 'tcp',
        service: 'redis',
        version: '4.0.9',
        banner: 'Redis server v=4.0.9 protected-mode=no',
        vuln: {
          id: 'vuln-medika-redis',
          cve: 'CVE-2018-11218',
          title: 'Неавторизованный доступ к памяти Redis 4.0',
          requiredExploitLevel: 1,
          rewardType: 'file_leak',
          hashToCrack: 'sha256:4c8d1f',
          rewardMessage:
            'Найден защищённый хеш администратора лаборатории: sha256:4c8d1f. Нужен CipherBreaker Pro.',
        },
      },
      {
        port: 22,
        protocol: 'tcp',
        service: 'openssh',
        version: '8.1p1',
        banner: 'SSH-2.0-OpenSSH_8.1',
      },
    ],
    accounts: [
      {
        username: 'labtech',
        password: 'helix-741',
        passwordHash: 'sha1:22ab10',
        access: 'user',
        hashTier: 0,
      },
      {
        username: 'director',
        password: 'omega-prism-88',
        passwordHash: 'sha256:4c8d1f',
        access: 'root',
        hashTier: 1,
      },
    ],
    fs: dir('/', [
      dir('data', [
        file(
          'formula_alpha.db',
          [
            'MEDIKA-BIO / ПРОЕКТ «АЛЬФА-9»',
            'Синтез биосенсорного реагента завершён на 94%.',
            'Копия протокола отправлена куратору в Аквилия Холдинг (203.0.113.77).',
            'Подпись утверждения: Громов К.А., директор безопасности.',
          ].join('\n'),
          'user',
          { lootId: 'formula_alpha.db', size: 214500 }
        ),
        file(
          'research_notes.txt',
          [
            'Личная заметка К. Орловой:',
            '«Слетар не крал базу! Аналитик просто нашёл несостыковки',
            'в расходах Аквилия и МедикаБио. Громов закрыл его дело вручную',
            'и спрятал оригинал в /core/dossier_sletar.pdf на 203.0.113.77.»',
          ].join('\n'),
          'user'
        ),
      ]),
      dir('var', [
        dir('log', [
          file(
            'auth.log',
            'Dec 28 08:51:04 medika-bio nginx: range overflow alert\nDec 28 08:51:20 medika-bio ids: active trace armed\n',
            'user',
            { isLog: true }
          ),
        ]),
      ]),
    ]),
    logsDirty: false,
    logsWiped: false,
    discovered: false,
    scanned: false,
    vulnScanned: false,
    compromised: false,
    accessObtained: null,
  };

  const akviliaHost: HostNode = {
    ip: '203.0.113.77',
    hostname: 'akvilia-core.gov',
    org: 'Аквилия Холдинг',
    domain: 'akvilia.internal',
    tier: 4,
    description: 'Центральный архивный мейнфрейм Аквилия Холдинг. Здесь хранится оригинал дела Слетар.',
    mapX: 855,
    mapY: 315,
    links: ['172.16.44.10', '10.90.8.15'],
    initiallyDiscovered: false,
    traceRatePerSec: 3.1,
    firewall: 'Корпоративный IDS третьего контура (критическая скорость трассировки)',
    ports: [
      {
        port: 443,
        protocol: 'tcp',
        service: 'akvilia-tls',
        version: '3.0.1',
        banner: 'Akvilia Core Gateway TLS 1.3',
        vuln: {
          id: 'vuln-akvilia-tls',
          cve: 'CVE-2024-3094',
          title: 'Цепочка обхода аутентификации шлюза Аквилия',
          requiredExploitLevel: 2,
          rewardType: 'creds',
          rewardUser: 'secroot',
          rewardPassword: 'akvilia!zero-day',
          rewardAccess: 'root',
          rewardMessage:
            'Шлюз Аквилия взломан! Получен root-доступ: secroot : akvilia!zero-day.',
        },
      },
      {
        port: 22,
        protocol: 'tcp',
        service: 'openssh',
        version: '8.9p1',
        banner: 'SSH-2.0-OpenSSH_8.9 Akvilia-Core',
      },
    ],
    accounts: [
      {
        username: 'secroot',
        password: 'akvilia!zero-day',
        passwordHash: 'sha256:ff10d8',
        access: 'root',
        hashTier: 1,
      },
    ],
    fs: dir('/', [
      dir('core', [
        file(
          'dossier_sletar.pdf',
          [
            'ОФИЦИАЛЬНОЕ ЗАКЛЮЧЕНИЕ СБ АКВИЛИЯ ХОЛДИНГ (ГРИФ: ЗАКРЫТО)',
            '=========================================================',
            'Фигурант: Слетар (старший инженер-аналитик)',
            'Фактический статус: НЕ ВИНОВЕН.',
            '',
            'Расследование установило, что доступ к серверу payroll_q4.csv',
            'и перевод 18,400,000 RUB в МедикаБио был инициирован К. Громовым.',
            'Ключи VPN Слетар были скопированы для прикрытия операции.',
            '',
            'Копия этого документа готова к публикации в открытую сеть.',
          ].join('\n'),
          'root',
          { lootId: 'dossier_sletar.pdf', size: 196608 }
        ),
      ]),
      dir('var', [
        dir('log', [
          file(
            'auth.log',
            'Dec 28 09:00:00 akvilia-core kernel: perimeter monitoring active\nDec 28 09:01:12 akvilia-core sec-ids: awaiting intrusion signature\n',
            'user',
            { isLog: true }
          ),
        ]),
      ]),
    ]),
    logsDirty: false,
    logsWiped: false,
    discovered: false,
    scanned: false,
    vulnScanned: false,
    compromised: false,
    accessObtained: null,
  };

  return {
    [localHost.ip]: localHost,
    [severHost.ip]: severHost,
    [korsaHost.ip]: korsaHost,
    [medikaHost.ip]: medikaHost,
    [akviliaHost.ip]: akviliaHost,
  };
}

export function createInitialContracts(): Contract[] {
  return [
    {
      id: 'c-sever',
      title: 'Аудит СеверЛогистик',
      client: 'Вера / Инсайдер',
      tier: 1,
      rewardCredits: 650,
      rewardRep: 15,
      brief:
        'Слетар, начни с малого: почтовый шлюз СеверЛогистик (192.168.10.24) хранит старые счета, через которые Аквилия оплачивала прикрытие. Просканируй узел, вытащи payroll_q4.csv и обязательно затри логи.',
      targetIp: '192.168.10.24',
      hintCommand: 'nmap 192.168.10.24',
      status: 'active',
      objectives: [
        {
          id: 'c-sever-scan',
          label: 'Просканировать порты 192.168.10.24 (nmap)',
          type: 'scan',
          targetHostIp: '192.168.10.24',
          completed: false,
        },
        {
          id: 'c-sever-comp',
          label: 'Получить доступ на sever-mail.internal (exploit + ssh)',
          type: 'compromise',
          targetHostIp: '192.168.10.24',
          completed: false,
        },
        {
          id: 'c-sever-loot',
          label: 'Скачать файл payroll_q4.csv (scp)',
          type: 'loot',
          targetHostIp: '192.168.10.24',
          lootId: 'payroll_q4.csv',
          completed: false,
        },
        {
          id: 'c-sever-wipe',
          label: 'Очистить следы в /var/log (rmlog)',
          type: 'wipe_logs',
          targetHostIp: '192.168.10.24',
          completed: false,
        },
      ],
    },
    {
      id: 'c-korsa',
      title: 'Сверка КорсаБанк',
      client: 'Аналитик «Тень»',
      tier: 2,
      rewardCredits: 1100,
      rewardRep: 30,
      brief:
        'В КорсаБанке (172.16.44.10) лежит журнал переводов audit_ledger.enc. Там работает система обнаружения — не задерживайся на сервере дольше необходимого, либо прикупи GhostProxy в Маркете.',
      targetIp: '172.16.44.10',
      hintCommand: 'nmap 172.16.44.10',
      status: 'available',
      objectives: [
        {
          id: 'c-korsa-scan',
          label: 'Просканировать 172.16.44.10 (nmap)',
          type: 'scan',
          targetHostIp: '172.16.44.10',
          completed: false,
        },
        {
          id: 'c-korsa-decipher',
          label: 'Расшифровать хеш sha1:7e3c91 (decipher)',
          type: 'decipher',
          targetHostIp: '172.16.44.10',
          hash: 'sha1:7e3c91',
          completed: false,
        },
        {
          id: 'c-korsa-loot',
          label: 'Скачать audit_ledger.enc (scp)',
          type: 'loot',
          targetHostIp: '172.16.44.10',
          lootId: 'audit_ledger.enc',
          completed: false,
        },
        {
          id: 'c-korsa-wipe',
          label: 'Стереть логи на korsa-vault.corp (rmlog)',
          type: 'wipe_logs',
          targetHostIp: '172.16.44.10',
          completed: false,
        },
      ],
    },
    {
      id: 'c-medika',
      title: 'След в МедикаБио',
      client: 'К. Орлова',
      tier: 3,
      rewardCredits: 1650,
      rewardRep: 45,
      brief:
        'Чтобы взломать сервер МедикаБио (10.90.8.15), понадобится ExploitKit v1 из Маркета. Внутри /data хранится formula_alpha.db — доказательство скрытого контракта с Аквилия.',
      targetIp: '10.90.8.15',
      hintCommand: 'nmap 10.90.8.15',
      status: 'locked',
      unlockAfterContractId: 'c-sever',
      objectives: [
        {
          id: 'c-medika-scan',
          label: 'Просканировать 10.90.8.15 (nmap)',
          type: 'scan',
          targetHostIp: '10.90.8.15',
          completed: false,
        },
        {
          id: 'c-medika-comp',
          label: 'Зайти на medika-bio.net (exploit + ssh)',
          type: 'compromise',
          targetHostIp: '10.90.8.15',
          completed: false,
        },
        {
          id: 'c-medika-loot',
          label: 'Скачать formula_alpha.db (scp)',
          type: 'loot',
          targetHostIp: '10.90.8.15',
          lootId: 'formula_alpha.db',
          completed: false,
        },
        {
          id: 'c-medika-wipe',
          label: 'Очистить журналы (rmlog)',
          type: 'wipe_logs',
          targetHostIp: '10.90.8.15',
          completed: false,
        },
      ],
    },
    {
      id: 'c-akvilia',
      title: 'Финал: Досье Слетар',
      client: 'Личная цель',
      tier: 4,
      rewardCredits: 3500,
      rewardRep: 100,
      brief:
        'Последний рубеж — центральный архив Аквилия Холдинг (203.0.113.77). Потребуется ExploitKit v2 и хорошая маскировка от трассировки. Забери dossier_sletar.pdf и очисти своё имя.',
      targetIp: '203.0.113.77',
      hintCommand: 'nmap 203.0.113.77',
      status: 'locked',
      unlockAfterContractId: 'c-korsa',
      objectives: [
        {
          id: 'c-akv-scan',
          label: 'Просканировать 203.0.113.77 (nmap)',
          type: 'scan',
          targetHostIp: '203.0.113.77',
          completed: false,
        },
        {
          id: 'c-akv-comp',
          label: 'Получить root-доступ на akvilia-core.gov',
          type: 'compromise',
          targetHostIp: '203.0.113.77',
          completed: false,
        },
        {
          id: 'c-akv-loot',
          label: 'Скачать dossier_sletar.pdf (scp)',
          type: 'loot',
          targetHostIp: '203.0.113.77',
          lootId: 'dossier_sletar.pdf',
          completed: false,
        },
      ],
    },
  ];
}

export function createInitialMail(): MailMessage[] {
  return [
    {
      id: 'm-welcome',
      from: 'vera@relay.grey',
      subject: 'Слетар, тебя подставили. Вот точка входа.',
      timestamp: '08:12',
      read: false,
      linkedContractId: 'c-sever',
      body: [
        'Привет, Слетар.',
        '',
        'Ты вовремя сбежал с корпоративного VPN. В архиве Аквилия твой профиль уже пометили как источник утечки, но я нашла цепочку платежей через их подрядчика — СеверЛогистик (192.168.10.24).',
        '',
        'Начни с простого:',
        '1) Запусти nmap 192.168.10.24 и scan 192.168.10.24',
        '2) Пробей уязвимый порт через exploit 192.168.10.24 21',
        '3) Зайди по ssh и вытащи файл /srv/reports/payroll_q4.csv',
        '4) Обязательно выполни rmlog перед выходом.',
        '',
        'После первых денег зайди в «Маркет» — для банковского и главного серверов понадобятся свежие эксплойты и прокси-цепочка.',
        '',
        '— Вера',
      ].join('\n'),
    },
    {
      id: 'm-korsa',
      from: 'shadow@deadrop.net',
      subject: 'Шлюз КорсаБанк — будь осторожен с IDS',
      timestamp: '08:30',
      read: true,
      linkedContractId: 'c-korsa',
      body: [
        'У тебя на карте уже открыт второй узел: КорсаБанк (172.16.44.10).',
        '',
        'Как только зайдёшь туда по ssh, включится обратный отсчёт трассировки. Если счётчик дойдёт до 100%, соединение отследят. Работай быстро или отключайся командой exit, чтобы сбросить тревогу.',
        '',
        'Удачи, Слетар.',
      ].join('\n'),
    },
  ];
}

export function createInitialStore(): StoreItem[] {
  return [
    {
      id: 'exploit-v1',
      name: 'ExploitKit v1',
      category: 'exploit',
      level: 1,
      cost: 450,
      summary: 'Добавляет модули под Nginx 1.10, Redis 4.0 и PostgreSQL 9.6.',
      effectLabel: 'Открывает взлом Tier 2–3',
      purchased: false,
    },
    {
      id: 'exploit-v2',
      name: 'ExploitKit v2 (Zero-Day)',
      category: 'exploit',
      level: 2,
      cost: 1200,
      summary: 'Приватная цепочка эксплойтов для шлюза Akvilia Core TLS.',
      effectLabel: 'Открывает взлом Tier 4',
      purchased: false,
      requiresItemId: 'exploit-v1',
    },
    {
      id: 'stealth-v1',
      name: 'GhostProxy',
      category: 'stealth',
      level: 1,
      cost: 400,
      summary: 'Трёхступенчатая маршрутизация трафика через нейтральные узлы.',
      effectLabel: 'Трассировка -45%',
      purchased: false,
    },
    {
      id: 'stealth-v2',
      name: 'GhostProxy Pro',
      category: 'stealth',
      level: 2,
      cost: 950,
      summary: 'Авторотация IP-адресов и подмена сигнатур TLS-рукопожатий.',
      effectLabel: 'Трассировка -65%',
      purchased: false,
      requiresItemId: 'stealth-v1',
    },
    {
      id: 'cipher-v1',
      name: 'CipherBreaker Pro',
      category: 'cipher',
      level: 1,
      cost: 500,
      summary: 'GPU-ускоренные таблицы для расшифровки сложных SHA-256 хешей.',
      effectLabel: 'Взлом SHA-256',
      purchased: false,
    },
    {
      id: 'wiper-v1',
      name: 'AutoWiper Script',
      category: 'wiper',
      level: 1,
      cost: 350,
      summary: 'Мгновенная очистка логов при выходе с удалённого сервера (exit).',
      effectLabel: 'Автоочистка при exit',
      purchased: false,
    },
  ];
}

export function createWelcomeEntries(): TerminalEntry[] {
  return [
    {
      id: 1,
      kind: 'output',
      spans: [
        { text: 'Grey OS · Терминал Слетар (sletar-ws · 10.42.0.1)', tone: 'amber' },
      ],
    },
    {
      id: 2,
      kind: 'output',
      spans: [
        {
          text: 'Сеанс защищён локальным туннелем. Введи ',
          tone: 'muted',
        },
        { text: 'help', tone: 'bright' },
        { text: ' для списка команд или ', tone: 'muted' },
        { text: 'missions', tone: 'bright' },
        { text: ' для текущих контрактов.', tone: 'muted' },
      ],
    },
    {
      id: 3,
      kind: 'output',
      spans: [
        { text: 'Активный контракт: ', tone: 'muted' },
        { text: 'СеверЛогистик (192.168.10.24)', tone: 'amber' },
        { text: ' — начни с ', tone: 'muted' },
        { text: 'nmap 192.168.10.24', tone: 'sage' },
      ],
    },
    { id: 4, kind: 'divider' },
  ];
}

export function createInitialGameState(startMode: GameState['mode'] = 'title'): GameState {
  return {
    mode: startMode,
    endReason: null,
    credits: 250,
    reputation: 0,
    elapsedSec: 0,
    currentHostIp: LOCAL_IP,
    currentUser: 'sletar',
    currentAccess: 'root',
    cwd: '/home/sletar',
    tracePercent: 0,
    traceActive: false,
    exploitLevel: 0,
    cipherLevel: 0,
    stealthFactor: 1.0,
    autoWiperUnlocked: false,
    hosts: createInitialHosts(),
    contracts: createInitialContracts(),
    mail: createInitialMail(),
    store: createInitialStore(),
    discoveredCreds: [],
    lootCollected: [],
    crackedHashes: [],
    terminalEntries: createWelcomeEntries(),
    commandHistory: [],
    nextEntryId: 5,
    notes:
      'Заметки Слетар:\n- СеверЛогистик: 192.168.10.24 (старый vsFTPd на порту 21)\n- КорсаБанк: 172.16.44.10 (активен IDS)\n',
    commandsRun: 0,
    timesCaught: 0,
    bestTimeSec: null,
    muted: false,
  };
}
