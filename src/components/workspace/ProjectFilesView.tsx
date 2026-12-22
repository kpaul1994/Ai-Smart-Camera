import { useMemo, useState } from 'react';
import { Copy, Check } from 'lucide-react';

interface ProjectFilesViewProps {
  title: string;
  subtitle: string;
  files: { path: string; content: string }[];
}

export function ProjectFilesView({ title, subtitle, files }: ProjectFilesViewProps) {
  const sorted = useMemo(
    () => [...files].sort((a, b) => a.path.localeCompare(b.path)),
    [files]
  );
  const [selectedPath, setSelectedPath] = useState<string>(sorted[0]?.path ?? '');
  const [copied, setCopied] = useState(false);

  const activeFile = sorted.find((f) => f.path === selectedPath) ?? sorted[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="border-b border-[#22484E] pb-6">
        <h1 className="font-display text-[1.75rem] font-semibold tracking-tight text-white">
          {title}
        </h1>
        <p className="mt-2 max-w-[68ch] text-[0.95rem] leading-relaxed text-[#C7D6D8]">
          {subtitle}
        </p>
      </div>

      {sorted.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-[#142F33] p-8 text-center text-sm text-[#C7D6D8]">
          No project files loaded.
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[290px_minmax(0,1fr)]">
          {/* File list */}
          <nav
            aria-label="Project files"
            className="max-h-[70vh] overflow-y-auto rounded-2xl bg-[#142F33] p-2"
          >
            <ul className="space-y-0.5">
              {sorted.map((file) => {
                const active = file.path === activeFile?.path;
                return (
                  <li key={file.path}>
                    <button
                      type="button"
                      onClick={() => setSelectedPath(file.path)}
                      className={`w-full rounded-lg px-3 py-2 text-left font-mono text-[0.75rem] transition-colors break-all ${
                        active
                          ? 'bg-[#19393E] font-medium text-[#98F0CE]'
                          : 'text-[#C7D6D8] hover:bg-[#0E2427] hover:text-white'
                      }`}
                    >
                      {file.path}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Code / Doc viewer */}
          <div className="min-w-0 overflow-hidden rounded-2xl bg-[#142F33]">
            <div className="flex items-center justify-between gap-4 border-b border-[#22484E] px-5 py-3">
              <span className="truncate font-mono text-[0.8rem] text-white">
                {activeFile?.path}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-[#09191B] px-3 text-[0.78rem] font-medium text-[#C7D6D8] hover:text-white"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#98F0CE]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="max-h-[65vh] overflow-auto bg-[#09191B] p-5 font-mono text-[0.78rem] leading-relaxed text-[#D8E6E8]">
              <code>{activeFile?.content}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
