import { useState } from 'react';
import { runAllEngineTests, TestCaseResult } from '../../tests/engineTests';

export function EngineLabView() {
  const [results, setResults] = useState<TestCaseResult[]>(() => runAllEngineTests());

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;

  const suites = [
    'DecisionEngineTest',
    'PromptPolicyTest',
    'CaptureRecoveryTest',
    'ExportRetryTest',
  ] as const;

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#22484E] pb-6">
        <div>
          <h1 className="font-display text-[1.75rem] font-semibold tracking-tight text-white">
            Decision Engine & Policy Lab
          </h1>
          <p className="mt-2 max-w-[60ch] text-[0.95rem] leading-relaxed text-[#C7D6D8]">
            Executable browser port of the pure-Kotlin rules engine, fake-clock prompt policy state machine, and export retry invariants.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right tabular-nums">
            <p className="font-display text-[1.125rem] font-semibold text-[#98F0CE]">
              {passedCount} / {results.length} passed
            </p>
            <p className="text-[0.8rem] text-[#8FA8AC]">
              {failedCount === 0 ? 'All local assertions green' : `${failedCount} failed`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setResults(runAllEngineTests())}
            className="min-h-[44px] rounded-full bg-[#98F0CE] px-5 text-[0.875rem] font-semibold text-[#0A221D] transition-transform active:scale-[0.98]"
          >
            Run suite
          </button>
        </div>
      </div>

      {/* Policy Constants Summary */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Sample rate', value: '5 Hz (200 ms)' },
          { label: 'Show delay', value: '800 ms' },
          { label: 'Clear delay', value: '500 ms' },
          { label: 'Cooldown', value: '4,000 ms' },
        ].map((item) => (
          <div key={item.label} className="rounded-xl bg-[#142F33] px-4 py-3.5">
            <p className="text-[0.78rem] text-[#8FA8AC]">{item.label}</p>
            <p className="mt-1 font-mono tabular-nums text-[1rem] font-medium text-white">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Suites */}
      <div className="mt-8 space-y-6">
        {suites.map((suite) => {
          const items = results.filter((r) => r.suite === suite);
          return (
            <section key={suite} className="rounded-2xl bg-[#142F33] overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#22484E] px-5 py-3.5">
                <h2 className="font-mono text-[0.9rem] font-semibold text-white">
                  {suite}
                </h2>
                <span className="tabular-nums text-[0.8rem] text-[#7EE3BE]">
                  {items.filter((i) => i.passed).length} of {items.length} passed
                </span>
              </div>
              <ul className="divide-y divide-[#1D4046]">
                {items.map((item) => (
                  <li
                    key={item.name}
                    className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-[0.9rem] font-medium text-white">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-[0.8rem] text-[#C7D6D8]">
                        {item.detail}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-[0.78rem] font-semibold ${
                        item.passed ? 'text-[#98F0CE]' : 'text-[#F5A3AE]'
                      }`}
                    >
                      {item.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
