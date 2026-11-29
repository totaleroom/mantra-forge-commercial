import { useState, useEffect, useRef } from 'react';
import { C } from '../../data/configConstants';
import { LANDING_DEMO_SCENARIOS as SCENARIOS } from '../../data/landingDemoScenarios';

const TYPE_COLORS = {
  manifest: C.orange,
  product: C.navy,
  schema: C.green,
  scaffold: C.amber,
  ide: C.vPurple,
  ci: C.red,
  handoff: C.orange,
  agent: '#5A48A8',
};

const STEPS = ['directives', 'stack', 'pack'];

export default function LandingHeroDemo() {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [visibleFiles, setVisibleFiles] = useState(0);
  const timerRef = useRef(null);

  const scenario = SCENARIOS[scenarioIdx];
  const step = STEPS[stepIdx];

  useEffect(() => {
    setTyped('');
    setVisibleFiles(0);
    setStepIdx(0);

    let char = 0;
    let holdTimer = null;
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      if (char < scenario.idea.length) {
        char += 1;
        setTyped(scenario.idea.slice(0, char));
      } else {
        clearInterval(timerRef.current);
        holdTimer = setTimeout(() => setStepIdx(1), 600);
      }
    }, 22);

    return () => {
      clearInterval(timerRef.current);
      if (holdTimer) clearTimeout(holdTimer);
    };
  }, [scenarioIdx]);

  useEffect(() => {
    if (step !== 'stack') return undefined;
    const t = setTimeout(() => setStepIdx(2), 2200);
    return () => clearTimeout(t);
  }, [step]);

  useEffect(() => {
    if (step !== 'pack') return undefined;
    setVisibleFiles(0);
    let n = 0;
    let nextTimer = null;
    const iv = setInterval(() => {
      n += 1;
      setVisibleFiles(n);
      if (n >= scenario.files.length) {
        clearInterval(iv);
        nextTimer = setTimeout(() => {
          setScenarioIdx((i) => (i + 1) % SCENARIOS.length);
        }, 2800);
      }
    }, 180);
    return () => {
      clearInterval(iv);
      if (nextTimer) clearTimeout(nextTimer);
    };
  }, [step, scenarioIdx, scenario.files.length]);

  return (
    <div className="relative w-full">
      <div
        className="relative rounded-[24px] border overflow-hidden flex flex-col shadow-sm"
        style={{
          borderColor: `${C.outlineVar}`,
          background: 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(20px)',
          minHeight: 500,
          height: 500,
        }}
      >
        {/* Window chrome — matches workspace panels */}
        <div
          className="flex items-center justify-between px-4 py-3 border-b shrink-0"
          style={{ borderColor: `${C.outlineVar}66`, background: C.surfLow }}
        >
          <div className="flex items-center gap-2">
            {SCENARIOS.map((s, i) => (
              <button
                key={s.tag}
                type="button"
                onClick={() => setScenarioIdx(i)}
                className="w-2.5 h-2.5 rounded-full transition-all"
                style={{
                  background: i === scenarioIdx ? s.color : `${C.outlineVar}`,
                  transform: i === scenarioIdx ? 'scale(1.15)' : 'scale(1)',
                }}
                aria-label={s.tag}
              />
            ))}
            <span
              className="ml-2 font-mono text-[10px] font-bold uppercase tracking-wider"
              style={{ color: C.outline, fontFamily: C.mono }}
            >
              Workspace preview
            </span>
          </div>
          <div className="flex gap-1">
            {STEPS.map((s, i) => (
              <span
                key={s}
                className="font-mono text-[9px] px-2 py-0.5 rounded-full uppercase tracking-wide"
                style={{
                  fontFamily: C.mono,
                  background: i <= stepIdx ? `${scenario.color}18` : C.surfHigh,
                  color: i <= stepIdx ? scenario.color : C.outline,
                  border: `1px solid ${i <= stepIdx ? `${scenario.color}33` : `${C.outlineVar}44`}`,
                }}
              >
                {s === 'directives' ? '01 Directives' : s === 'stack' ? '02 AI Pick' : '03 Generate'}
              </span>
            ))}
          </div>
        </div>

        <div className="flex-1 p-4 flex flex-col gap-3 min-h-0 overflow-hidden">
          {/* Directives panel */}
          <div
            className="rounded-xl border p-3 shrink-0"
            style={{ borderColor: `${C.outlineVar}55`, background: C.white }}
          >
            <div
              className="font-mono text-[9px] uppercase tracking-wider mb-2 font-semibold"
              style={{ color: C.outline, fontFamily: C.mono }}
            >
              Product directives
            </div>
            <div className="flex items-start gap-2">
              <span className="text-xs shrink-0">{scenario.tag}</span>
              <p
                className="text-[13px] leading-relaxed m-0"
                style={{ color: C.onSurf, fontFamily: C.body }}
              >
                {typed}
                {step === 'directives' && typed.length < scenario.idea.length && (
                  <span
                    className="inline-block w-1.5 h-3.5 ml-0.5 rounded-sm animate-pulse"
                    style={{ background: C.orange }}
                  />
                )}
              </p>
            </div>
          </div>

          {/* Stack pills — visible from step 2 */}
          <div
            className="rounded-xl border p-3 shrink-0 transition-opacity duration-500"
            style={{
              borderColor: `${C.outlineVar}55`,
              background: C.surfLow,
              opacity: step === 'directives' ? 0.35 : 1,
            }}
          >
            <div
              className="font-mono text-[9px] uppercase tracking-wider mb-2 font-semibold"
              style={{ color: C.outline, fontFamily: C.mono }}
            >
              Configure environment · AI Pick
            </div>
            <div className="flex flex-wrap gap-1.5">
              {scenario.pills.map((pill, i) => (
                <span
                  key={pill}
                  className="text-[10px] px-2.5 py-1 rounded-full font-medium transition-all duration-300"
                  style={{
                    fontFamily: C.body,
                    background: step !== 'directives' && i <= (step === 'stack' ? scenario.pills.length - 1 : scenario.pills.length)
                      ? `${scenario.color}15`
                      : C.white,
                    color: step !== 'directives' ? scenario.color : C.outline,
                    border: `1px solid ${step !== 'directives' ? `${scenario.color}40` : `${C.outlineVar}66`}`,
                    opacity: step === 'directives' ? 0.5 : 1,
                    transform: step === 'pack' || (step === 'stack' && i < scenario.pills.length) ? 'scale(1)' : 'scale(0.98)',
                  }}
                >
                  {pill}
                </span>
              ))}
            </div>
          </div>

          {/* File output — step 3 */}
          <div
            className="rounded-xl border flex-1 min-h-0 flex flex-col overflow-hidden"
            style={{ borderColor: `${C.outlineVar}55`, background: '#fafafa' }}
          >
            <div
              className="flex items-center justify-between px-3 py-2 border-b shrink-0"
              style={{ borderColor: `${C.outlineVar}44`, background: C.white }}
            >
              <span
                className="font-mono text-[9px] uppercase tracking-wider font-semibold"
                style={{ color: C.navy, fontFamily: C.mono }}
              >
                Context pack output
              </span>
              <span
                className="font-mono text-[9px]"
                style={{ color: C.outline, fontFamily: C.mono }}
              >
                {step === 'pack' ? `${visibleFiles} / ${scenario.files.length} files` : '—'}
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {step !== 'pack' ? (
                <div
                  className="h-full flex flex-col items-center justify-center gap-2 text-center"
                  style={{ color: C.outline }}
                >
                  <span className="font-mono text-[11px]" style={{ fontFamily: C.mono }}>
                    {step === 'directives' ? 'Waiting for directives…' : 'Stack resolved — ready to generate'}
                  </span>
                </div>
              ) : (
                scenario.files.slice(0, visibleFiles).map((file) => (
                  <div
                    key={file.name}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11px] animate-[fadeUp_0.25s_ease_both]"
                    style={{
                      background: C.white,
                      border: `1px solid ${C.outlineVar}44`,
                      fontFamily: C.mono,
                      color: C.onSurfVar,
                    }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ background: TYPE_COLORS[file.type] || C.outline }}
                    />
                    <span className="truncate">{file.name}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div
          className="flex items-center justify-between px-4 py-2.5 border-t shrink-0 font-mono text-[10px]"
          style={{
            borderColor: `${C.outlineVar}66`,
            background: C.surfLow,
            color: C.outline,
            fontFamily: C.mono,
          }}
        >
          <span>
            {step === 'directives' && 'STATE: CAPTURING IDEA'}
            {step === 'stack' && 'STATE: AI PICK · SYNERGISTIC STACK'}
            {step === 'pack' && 'STATE: GENERATING CONTEXT PACK'}
          </span>
          <span style={{ color: scenario.color }}>BYOK · client-side</span>
        </div>
      </div>
      <p
        className="text-center mt-3 font-mono text-[10px] uppercase tracking-widest select-none"
        style={{ color: C.outline, fontFamily: C.mono }}
      >
        Same workspace flow · describe → AI Pick → generate
      </p>
    </div>
  );
}
