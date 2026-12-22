const androidModules = import.meta.glob<string>(
  '../../android/**/*.{kt,kts,toml,xml}',
  { query: '?raw', import: 'default', eager: true }
);

const docModules = import.meta.glob<string>(
  ['../../docs/*.md', '../../STATUS.md'],
  { query: '?raw', import: 'default', eager: true }
);

function cleanPath(rawPath: string): string {
  return rawPath.replace(/^\.\.\/\.\.\//, '');
}

export const ANDROID_PROJECT_FILES: { path: string; content: string }[] = Object.entries(
  androidModules
).map(([path, content]) => ({
  path: cleanPath(path),
  content,
}));

export const DOCUMENTATION_FILES: { path: string; content: string }[] = Object.entries(
  docModules
).map(([path, content]) => ({
  path: cleanPath(path),
  content,
}));
