'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Lightbulb,
  PenTool,
  Zap,
  Package,
  Wrench,
  Play,
  Terminal,
  Rocket,
} from 'lucide-react'

interface Phase {
  id: string
  icon: keyof typeof ICON_MAP
  label: string
  sub: string
  desc: string
  color: string
  group: string
  tag?: string
}

const ICON_MAP = {
  idea: Lightbulb,
  describe: PenTool,
  engine: Zap,
  pack: Package,
  distribute: Wrench,
  session: Play,
  build: Terminal,
  ship: Rocket,
}

const PHASES: Phase[] = [
  { id: 'idea', icon: 'idea', label: 'Raw Idea', sub: 'Any format', desc: 'A concept, problem, or vision — unstructured.', color: '#FF4400', group: 'INPUT' },
  { id: 'describe', icon: 'describe', label: 'Describe', sub: 'Free-form', desc: 'Natural language. No template required.', color: '#FF4400', group: 'INPUT' },
  { id: 'engine', icon: 'engine', label: 'Mantra Engine', sub: 'Blueprint + scaffold', desc: 'BYOK LLM + deterministic templates. Quality enforced.', color: '#FF4400', group: 'MANTRA', tag: 'CORE' },
  { id: 'pack', icon: 'pack', label: 'Context Pack', sub: '25–35 files', desc: 'PRD, schema, scaffold, IDE rules, build-order.', color: '#1A1A1A', group: 'MANTRA' },
  { id: 'distribute', icon: 'distribute', label: 'Distribute', sub: 'ZIP + MCP', desc: 'Export to repo. Connect IDE agents via MCP SSE.', color: '#FF4400', group: 'SETUP' },
  { id: 'session', icon: 'session', label: 'Open Session', sub: 'INDEX.md first', desc: 'Agents read .agent/INDEX.md — no drift.', color: '#1A1A1A', group: 'LOOP' },
  { id: 'build', icon: 'build', label: 'Build', sub: 'On-rails', desc: 'Schema, API, and rules stay aligned.', color: '#FF4400', group: 'LOOP' },
  { id: 'ship', icon: 'ship', label: 'Ship', sub: 'Boot-ready', desc: 'Validated export. Repeat the loop.', color: '#FF4400', group: 'LOOP', tag: 'GOAL' },
]

const TOTAL = PHASES.length

export default function MantraWorkflowEnhanced() {
  const curRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [active, setActive] = useState(0)
  const [done, setDone] = useState<Set<number>>(new Set())
  const [hovered, setHovered] = useState<number | null>(null)
  const [pct, setPct] = useState(0)

  useEffect(() => {
    const HOLD = 1000
    const STEP = 500

    function tick() {
      const cur = curRef.current
      setActive(cur)
      setDone(new Set(Array.from({ length: cur }, (_, i) => i)))
      setPct(Math.round((cur / (TOTAL - 1)) * 100))

      if (cur >= TOTAL - 1) {
        timerRef.current = setTimeout(() => {
          setDone(new Set())
          setPct(0)
          curRef.current = 0
          timerRef.current = setTimeout(tick, 500)
        }, HOLD + 1200)
        return
      }

      timerRef.current = setTimeout(() => {
        curRef.current += 1
        tick()
      }, HOLD + STEP)
    }

    timerRef.current = setTimeout(tick, 500)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const activePhase = PHASES[active]

  return (
    <div className="relative bg-surface-container-lowest border border-museum-gray rounded-2xl p-5 sm:p-6 md:p-8 w-full shadow-sm">
      <style>{CSS}</style>

      <div className="flex flex-col items-center gap-2 mb-6 md:mb-8 select-none">
        <div className="flex items-center gap-2 bg-museum-gray border border-museum-gray/60 rounded-full px-3 py-1">
          <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
          <span className="font-label-caps text-[10px] tracking-[0.1em] text-primary uppercase font-bold">
            MANTRA PROTOCOL FLOW
          </span>
        </div>
        <h2 className="font-display-xl text-xl md:text-2xl text-on-background tracking-tight font-medium text-center m-0">
          From idea to agent-ready context
        </h2>
      </div>

      {/* 2×4 grid on md+ — full width, no horizontal scroll */}
      <div className="workflow-grid w-full mb-6 md:mb-8">
        {PHASES.map((phase, idx) => {
          const isActive = active === idx
          const isDone = done.has(idx)
          const isHov = hovered === idx
          const Icon = ICON_MAP[phase.icon]

          return (
            <div
              key={phase.id}
              data-phase={phase.id}
              className={`workflow-node ${isActive ? 'workflow-node--active' : ''} ${isDone ? 'workflow-node--done' : ''}`}
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
            >
              <span className="workflow-group">{phase.group}</span>
              {phase.tag && (
                <span className="workflow-tag">{phase.tag}</span>
              )}
              <span className={`workflow-index ${isActive ? 'text-primary' : ''}`}>
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span className="workflow-icon">
                <Icon size={24} className={isActive ? 'text-[#FF4400]' : 'text-neutral-500'} />
              </span>
              <span className={`workflow-label ${isActive ? 'text-on-background' : 'text-secondary'}`}>
                {phase.label}
              </span>
              <span className="workflow-sub">{phase.sub}</span>

              {isHov && (
                <div className="workflow-tooltip">
                  <div className="font-mono-code text-[9px] text-primary font-bold mb-1 uppercase tracking-wider">
                    {phase.label}
                  </div>
                  <p className="font-body-sm text-[10px] text-secondary leading-relaxed m-0">{phase.desc}</p>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="w-full max-w-lg mx-auto flex flex-col gap-2 select-none">
        <div className="flex justify-between items-center text-[10px] font-mono-code">
          <span className="text-primary font-bold uppercase tracking-wider flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            {activePhase?.label}
          </span>
          <span className="text-secondary/60 font-semibold">{pct}%</span>
        </div>
        <div className="flex gap-1 h-1.5 w-full bg-museum-gray rounded-full overflow-hidden">
          {PHASES.map((ph, i) => (
            <div
              key={ph.id}
              className="flex-1 transition-all duration-500"
              style={{
                background: done.has(i) || active === i ? ph.color : 'transparent',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

const CSS = `
  .workflow-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    align-items: stretch;
  }

  @media (min-width: 640px) {
    .workflow-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
    }
  }

  .workflow-node {
    position: relative;
    min-width: 0;
    min-height: 132px;
    border-radius: 12px;
    border: 1px solid var(--color-museum-gray, #e2e2e2);
    background: #fff;
    padding: 14px 12px;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 4px;
    cursor: default;
    transition: border-color 0.3s, box-shadow 0.3s;
  }

  @media (min-width: 640px) {
    .workflow-node {
      min-height: 156px;
      padding: 16px 14px;
    }
  }

  .workflow-node--active {
    border-color: #FF4400;
    box-shadow: 0 0 0 1px rgba(255, 68, 0, 0.12), 0 8px 24px rgba(255, 68, 0, 0.08);
  }

  .workflow-node--done {
    border-color: rgba(255, 68, 0, 0.35);
  }

  .workflow-group {
    position: absolute;
    top: 10px;
    left: 10px;
    font-family: ui-monospace, monospace;
    font-size: 8px;
    letter-spacing: 0.08em;
    font-weight: 700;
    color: rgba(116, 120, 120, 0.85);
    text-transform: uppercase;
  }

  .workflow-tag {
    position: absolute;
    top: 10px;
    right: 10px;
    font-family: ui-monospace, monospace;
    font-size: 7px;
    font-weight: 700;
    color: #FF4400;
    background: rgba(255, 68, 0, 0.1);
    padding: 2px 6px;
    border-radius: 4px;
  }

  .workflow-index {
    font-family: ui-monospace, monospace;
    font-size: 10px;
    font-weight: 700;
    color: rgba(116, 120, 120, 0.6);
  }

  .workflow-icon {
    display: flex;
    align-items: center;
    margin: 6px 0 2px;
  }

  .workflow-label {
    font-size: 13px;
    font-weight: 700;
    line-height: 1.3;
  }

  .workflow-sub {
    font-family: ui-monospace, monospace;
    font-size: 9px;
    color: rgba(116, 120, 120, 0.8);
    line-height: 1.35;
  }

  .workflow-tooltip {
    position: absolute;
    left: 50%;
    bottom: calc(100% + 8px);
    transform: translateX(-50%);
    z-index: 50;
    width: max-content;
    max-width: 220px;
    background: #fff;
    border: 1px solid var(--color-museum-gray, #e2e2e2);
    border-radius: 8px;
    padding: 10px 12px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
    animation: workflowFadeUp 0.2s ease both;
    pointer-events: none;
  }

  @keyframes workflowFadeUp {
    from { opacity: 0; transform: translateX(-50%) translateY(4px); }
    to { opacity: 1; transform: translateX(-50%) translateY(0); }
  }
`
