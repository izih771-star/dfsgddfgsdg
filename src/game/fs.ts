import { AccessLevel, FsNode } from './types';

const ACCESS_RANK: Record<AccessLevel, number> = {
  guest: 0,
  user: 1,
  root: 2,
};

export function hasAccess(current: AccessLevel, required: AccessLevel): boolean {
  return ACCESS_RANK[current] >= ACCESS_RANK[required];
}

export function normalizePath(path: string): string {
  const isAbs = path.startsWith('/');
  const parts = path.split('/').filter(Boolean);
  const stack: string[] = [];
  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  if (isAbs) {
    return '/' + stack.join('/');
  }
  return stack.join('/');
}

export function resolvePath(cwd: string, target: string, homeDir = '/home/sletar'): string {
  if (!target || target === '~') {
    return homeDir;
  }
  if (target.startsWith('~/')) {
    return normalizePath(`${homeDir}/${target.slice(2)}`);
  }
  if (target.startsWith('/')) {
    return normalizePath(target);
  }
  return normalizePath(`${cwd}/${target}`);
}

export function getNode(root: FsNode, absPath: string): FsNode | null {
  const clean = normalizePath(absPath.startsWith('/') ? absPath : '/' + absPath);
  if (clean === '/') return root;
  const parts = clean.split('/').filter(Boolean);
  let curr: FsNode = root;
  for (const part of parts) {
    if (curr.type !== 'dir' || !curr.children || !curr.children[part]) {
      return null;
    }
    curr = curr.children[part];
  }
  return curr;
}

export function getParentAndName(absPath: string): { parentPath: string; name: string } | null {
  const clean = normalizePath(absPath.startsWith('/') ? absPath : '/' + absPath);
  if (clean === '/') return null;
  const parts = clean.split('/').filter(Boolean);
  const name = parts.pop()!;
  const parentPath = '/' + parts.join('/');
  return { parentPath, name };
}

export function listDirEntries(
  root: FsNode,
  absPath: string,
  access: AccessLevel
): { ok: true; entries: FsNode[] } | { ok: false; error: string } {
  const node = getNode(root, absPath);
  if (!node) {
    return { ok: false, error: `Директория не найдена: ${absPath}` };
  }
  if (node.type !== 'dir') {
    return { ok: true, entries: [node] };
  }
  if (!hasAccess(access, node.minAccess)) {
    return { ok: false, error: `Отказано в доступе: требуется уровень ${node.minAccess}` };
  }
  const entries = Object.values(node.children ?? {}).sort((a, b) => {
    if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return { ok: true, entries };
}

export function readFileContent(
  root: FsNode,
  absPath: string,
  access: AccessLevel
): { ok: true; node: FsNode; content: string } | { ok: false; error: string } {
  const node = getNode(root, absPath);
  if (!node) {
    return { ok: false, error: `Файл не найден: ${absPath}` };
  }
  if (node.type === 'dir') {
    return { ok: false, error: `${node.name}: это директория` };
  }
  if (!hasAccess(access, node.minAccess)) {
    return { ok: false, error: `Отказано в доступе: требуется уровень ${node.minAccess}` };
  }
  return { ok: true, node, content: node.content ?? '' };
}

export function cloneFs(node: FsNode): FsNode {
  if (node.type === 'file') {
    return { ...node };
  }
  const nextChildren: Record<string, FsNode> = {};
  if (node.children) {
    for (const [k, v] of Object.entries(node.children)) {
      nextChildren[k] = cloneFs(v);
    }
  }
  return { ...node, children: nextChildren };
}

export function writeFile(
  root: FsNode,
  absPath: string,
  content: string,
  minAccess: AccessLevel = 'user',
  extra?: Partial<FsNode>
): { ok: true; nextRoot: FsNode } | { ok: false; error: string } {
  const split = getParentAndName(absPath);
  if (!split) return { ok: false, error: 'Некорректный путь' };
  const nextRoot = cloneFs(root);
  const parent = getNode(nextRoot, split.parentPath);
  if (!parent || parent.type !== 'dir') {
    return { ok: false, error: `Родительская папка не найдена: ${split.parentPath}` };
  }
  if (!parent.children) parent.children = {};
  parent.children[split.name] = {
    type: 'file',
    name: split.name,
    minAccess,
    content,
    size: content.length * 2,
    ...extra,
  };
  return { ok: true, nextRoot };
}

export function removeFile(
  root: FsNode,
  absPath: string,
  access: AccessLevel
): { ok: true; nextRoot: FsNode; removed: FsNode } | { ok: false; error: string } {
  const split = getParentAndName(absPath);
  if (!split) return { ok: false, error: 'Нельзя удалить корневую директорию' };
  const nextRoot = cloneFs(root);
  const parent = getNode(nextRoot, split.parentPath);
  if (!parent || parent.type !== 'dir' || !parent.children?.[split.name]) {
    return { ok: false, error: `Файл не найден: ${absPath}` };
  }
  const target = parent.children[split.name];
  if (target.type === 'dir') {
    return { ok: false, error: `${target.name}: это директория (удаление папок отключено)` };
  }
  if (!hasAccess(access, target.minAccess)) {
    return { ok: false, error: `Отказано в доступе: требуется уровень ${target.minAccess}` };
  }
  delete parent.children[split.name];
  return { ok: true, nextRoot, removed: target };
}

export function formatBytes(bytes = 0): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
