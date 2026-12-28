export type AppMode = 'title' | 'playing' | 'paused' | 'gameover';

export type EndReason = 'victory' | 'traced' | null;

export type AccessLevel = 'guest' | 'user' | 'root';

export type SpanTone =
  | 'default'
  | 'muted'
  | 'amber'
  | 'sage'
  | 'crimson'
  | 'bright'
  | 'prompt';

export interface OutputSpan {
  text: string;
  tone?: SpanTone;
}

export interface TerminalEntry {
  id: number;
  kind: 'command' | 'output' | 'divider';
  prompt?: string;
  text?: string;
  spans?: OutputSpan[];
}

export interface FsNode {
  type: 'dir' | 'file';
  name: string;
  /** Minimum access required to read or list this node */
  minAccess: AccessLevel;
  /** Whether file is protected system log that can be wiped by rmlog */
  isLog?: boolean;
  /** Optional loot identifier tied to contracts */
  lootId?: string;
  /** Human-readable content for files */
  content?: string;
  /** Directory children keyed by entry name */
  children?: Record<string, FsNode>;
  /** Simulated file size in bytes */
  size?: number;
}

export interface ServicePort {
  port: number;
  protocol: 'tcp';
  service: string;
  version: string;
  banner: string;
  vuln?: Vulnerability;
}

export interface Vulnerability {
  id: string;
  cve: string;
  title: string;
  /** Minimum exploit kit level required (0 = basic included) */
  requiredExploitLevel: number;
  /** What exploiting this vulnerability yields */
  rewardType: 'creds' | 'shell' | 'file_leak' | 'root_escalation';
  rewardUser?: string;
  rewardPassword?: string;
  rewardAccess?: AccessLevel;
  rewardMessage: string;
  /** Extra hash/file hint if any */
  hashToCrack?: string;
}

export interface HostAccount {
  username: string;
  password: string;
  passwordHash: string;
  access: AccessLevel;
  /** Whether cracking this hash requires CipherBreaker Pro */
  hashTier: number;
}

export interface HostNode {
  ip: string;
  hostname: string;
  org: string;
  domain: string;
  tier: number;
  description: string;
  isLocal?: boolean;
  /** Position on SVG topology map (0..1000 x 0..560) */
  mapX: number;
  mapY: number;
  /** Neighbor host IPs shown as network links */
  links: string[];
  /** Whether host is visible on the network map from start */
  initiallyDiscovered: boolean;
  /** IDS trace rate per second when connected (0 = unmonitored) */
  traceRatePerSec: number;
  /** Firewall note shown in nmap/scan */
  firewall: string;
  ports: ServicePort[];
  accounts: HostAccount[];
  fs: FsNode;
  /** Tracks whether logs have been wiped after intrusion */
  logsDirty: boolean;
  logsWiped: boolean;
  /** Discovery flags */
  discovered: boolean;
  scanned: boolean;
  vulnScanned: boolean;
  compromised: boolean;
  accessObtained: AccessLevel | null;
}

export interface ContractObjective {
  id: string;
  label: string;
  type: 'scan' | 'compromise' | 'loot' | 'wipe_logs' | 'decipher';
  targetHostIp: string;
  lootId?: string;
  hash?: string;
  completed: boolean;
}

export interface Contract {
  id: string;
  title: string;
  client: string;
  tier: number;
  rewardCredits: number;
  rewardRep: number;
  brief: string;
  targetIp: string;
  hintCommand: string;
  status: 'locked' | 'available' | 'active' | 'completed' | 'claimed';
  unlockAfterContractId?: string;
  objectives: ContractObjective[];
}

export interface MailMessage {
  id: string;
  from: string;
  subject: string;
  timestamp: string;
  body: string;
  read: boolean;
  linkedContractId?: string;
}

export interface StoreItem {
  id: string;
  name: string;
  category: 'exploit' | 'cipher' | 'stealth' | 'wiper';
  level: number;
  cost: number;
  summary: string;
  effectLabel: string;
  purchased: boolean;
  requiresItemId?: string;
}

export interface DiscoveredCred {
  hostIp: string;
  hostname: string;
  username: string;
  password: string;
  access: AccessLevel;
  source: string;
}

export interface GameState {
  mode: AppMode;
  endReason: EndReason;
  credits: number;
  reputation: number;
  elapsedSec: number;
  /** Active shell host IP */
  currentHostIp: string;
  /** Logged-in username on current host */
  currentUser: string;
  /** Current access level on current host */
  currentAccess: AccessLevel;
  /** Current working directory on current host */
  cwd: string;
  /** Active trace progress (0..100) while on a monitored remote host */
  tracePercent: number;
  traceActive: boolean;
  /** Upgrade levels driven by store purchases */
  exploitLevel: number;
  cipherLevel: number;
  stealthFactor: number; // multiplier on traceRate (1.0 = normal, 0.55 = GhostProxy, 0.35 = GhostProxy Pro)
  autoWiperUnlocked: boolean;
  /** World entities */
  hosts: Record<string, HostNode>;
  contracts: Contract[];
  mail: MailMessage[];
  store: StoreItem[];
  discoveredCreds: DiscoveredCred[];
  lootCollected: string[];
  crackedHashes: string[];
  /** Command history & terminal output buffer */
  terminalEntries: TerminalEntry[];
  commandHistory: string[];
  nextEntryId: number;
  /** Persistent scratchpad */
  notes: string;
  /** Counters for summary modals */
  commandsRun: number;
  timesCaught: number;
  bestTimeSec: number | null;
  muted: boolean;
}

export type WindowId =
  | 'terminal'
  | 'netmap'
  | 'mail'
  | 'files'
  | 'store'
  | 'notes';

export interface WindowState {
  id: WindowId;
  title: string;
  open: boolean;
  maximized: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}
