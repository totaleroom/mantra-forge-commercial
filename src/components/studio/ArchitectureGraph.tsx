import type { FloorplanGraph } from '../../lib/studioTypes.js';

export function ArchitectureGraph({ floorplan }: { floorplan: FloorplanGraph | null }) {
  if (!floorplan || !floorplan.nodes?.length) {
    return (
      <div className="rounded-xl border border-[#eae7e7] bg-[#fcf9f8] p-8 text-center text-xs text-[#6b6969]">
        Belum ada graf arsitektur. Jalankan tahap sintesis lebih dulu.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        {floorplan.nodes.map((node) => (
          <div
            key={node.id}
            className="rounded-xl border border-[#eae7e7] bg-[#fcf9f8] p-4 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1c1b1b]">{node.label}</span>
              <span className="rounded bg-[#1c1b1b] px-2 py-0.5 font-mono text-[10px] text-white">
                {node.type}
              </span>
            </div>
            <div className="font-mono text-xs font-semibold text-[#FF4400]">{node.tech}</div>
            <p className="text-xs text-[#444748]">{node.role}</p>
            <div className="flex flex-wrap gap-1 pt-1">
              {node.endpoints.slice(0, 5).map((ep) => (
                <span
                  key={ep}
                  className="rounded border border-[#eae7e7] bg-[#ffffff] px-2 py-0.5 font-mono text-[10px] text-[#444748]"
                >
                  {ep}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[#eae7e7] bg-[#ffffff] p-4">
        <div className="mb-2 text-xs font-bold text-[#1c1b1b]">Aliran Data & Kontrak</div>
        <div className="flex flex-wrap gap-2">
          {floorplan.edges.map((edge) => (
            <div
              key={edge.id}
              className="rounded-lg border border-[#eae7e7] bg-[#fcf9f8] px-3 py-1.5 font-mono text-[11px] text-[#1c1b1b]"
            >
              {edge.source} -&gt; {edge.target} ({edge.label})
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
