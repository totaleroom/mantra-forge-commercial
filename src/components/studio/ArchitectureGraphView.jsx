import React, { useState, useEffect, useMemo } from 'react';
import {
  Globe,
  Server,
  Database,
  KeyRound,
  Cpu,
  Layers,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Table,
  FileCode2,
  X,
  ExternalLink,
  Radio
} from 'lucide-react';

const TYPE_CONFIG = {
  frontend: {
    icon: Globe,
    badgeBg: 'bg-primary/10 text-primary border-primary/20',
    cardBorder: 'border-museum-gray hover:border-primary/50',
    nodeColor: '#FF4400',
    glow: 'shadow-[0_4px_20px_rgba(255,68,0,0.12)]',
    defaultCol: 0,
  },
  backend: {
    icon: Server,
    badgeBg: 'bg-surface-container text-on-background border-museum-gray',
    cardBorder: 'border-museum-gray hover:border-neutral-500',
    nodeColor: '#1C1B1B',
    glow: 'shadow-[0_4px_20px_rgba(28,27,27,0.08)]',
    defaultCol: 1,
  },
  service: {
    icon: Server,
    badgeBg: 'bg-surface-container text-on-background border-museum-gray',
    cardBorder: 'border-museum-gray hover:border-neutral-500',
    nodeColor: '#1C1B1B',
    glow: 'shadow-[0_4px_20px_rgba(28,27,27,0.08)]',
    defaultCol: 1,
  },
  auth: {
    icon: KeyRound,
    badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
    cardBorder: 'border-museum-gray hover:border-amber-400',
    nodeColor: '#b45309',
    glow: 'shadow-[0_4px_20px_rgba(245,158,11,0.1)]',
    defaultCol: 2,
  },
  database: {
    icon: Database,
    badgeBg: 'bg-sky-50 text-sky-800 border-sky-200',
    cardBorder: 'border-museum-gray hover:border-sky-400',
    nodeColor: '#0284c7',
    glow: 'shadow-[0_4px_20px_rgba(2,132,199,0.1)]',
    defaultCol: 2,
  },
  cache: {
    icon: Cpu,
    badgeBg: 'bg-orange-50 text-orange-800 border-orange-200',
    cardBorder: 'border-museum-gray hover:border-orange-400',
    nodeColor: '#ea580c',
    glow: 'shadow-[0_4px_20px_rgba(234,88,12,0.1)]',
    defaultCol: 2,
  },
  storage: {
    icon: Database,
    badgeBg: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    cardBorder: 'border-museum-gray hover:border-indigo-400',
    nodeColor: '#4f46e5',
    glow: 'shadow-[0_4px_20px_rgba(79,70,229,0.1)]',
    defaultCol: 2,
  },
};

export default function ArchitectureGraphView({
  floorplan,
  contract,
  isLoading = false,
}) {
  const [activeTab, setActiveTab] = useState('graph'); // 'graph' | 'contract'
  const [selectedNode, setSelectedNode] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  // Safe defaults
  const nodes = floorplan?.nodes || [];
  const edges = floorplan?.edges || [];

  // Dismiss selected node on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedNode(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Compute layered 2D coordinates for nodes
  const layoutData = useMemo(() => {
    const cardWidth = 220;
    const cardHeight = 110;
    const colSpacing = 280;
    const rowSpacing = 140;
    const startX = 60;
    const startY = 60;

    // Group nodes by column
    const columns = [[], [], []];
    nodes.forEach((node) => {
      const cfg = TYPE_CONFIG[node.type] || TYPE_CONFIG.service;
      const colIdx = Math.min(cfg.defaultCol, 2);
      columns[colIdx].push(node);
    });

    const positions = {};

    columns.forEach((colNodes, colIdx) => {
      const totalColHeight = colNodes.length * rowSpacing;
      const offsetY = Math.max(0, (400 - totalColHeight) / 2);

      colNodes.forEach((node, rowIdx) => {
        const x = startX + colIdx * colSpacing;
        const y = startY + offsetY + rowIdx * rowSpacing;
        positions[node.id] = {
          x,
          y,
          centerX: x + cardWidth / 2,
          centerY: y + cardHeight / 2,
          leftX: x,
          rightX: x + cardWidth,
          width: cardWidth,
          height: cardHeight,
        };
      });
    });

    return { positions, cardWidth, cardHeight };
  }, [nodes]);

  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.15, 1.8));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.15, 0.6));
  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="relative flex flex-col h-full w-full bg-background overflow-hidden select-none">
      {/* Top Controls Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-surface/90 backdrop-blur-md border-b border-museum-gray z-20">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 bg-surface-container/70 p-0.5 rounded-xl border border-museum-gray">
            <button
              type="button"
              onClick={() => setActiveTab('graph')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-body-md font-medium transition-colors cursor-pointer ${
                activeTab === 'graph'
                  ? 'bg-surface-container-lowest text-primary border border-museum-gray shadow-xs'
                  : 'text-secondary hover:text-on-background'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Floorplan Graph</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('contract')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-body-md font-medium transition-colors cursor-pointer ${
                activeTab === 'contract'
                  ? 'bg-surface-container-lowest text-primary border border-museum-gray shadow-xs'
                  : 'text-secondary hover:text-on-background'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              <span>Contracts & Entities</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs font-body-md text-secondary">
            <span className="px-2 py-0.5 rounded-md bg-surface-container border border-museum-gray text-[11px] font-mono-code tabular-nums">
              {nodes.length} Nodes
            </span>
            <span className="px-2 py-0.5 rounded-md bg-surface-container border border-museum-gray text-[11px] font-mono-code tabular-nums">
              {edges.length} Edges
            </span>
          </div>
        </div>

        {/* Zoom Controls */}
        {activeTab === 'graph' && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleZoomIn}
              className="p-1.5 rounded-lg hover:bg-museum-gray text-secondary hover:text-on-background transition-colors cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleZoomOut}
              className="p-1.5 rounded-lg hover:bg-museum-gray text-secondary hover:text-on-background transition-colors cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              className="p-1.5 rounded-lg hover:bg-museum-gray text-secondary hover:text-on-background transition-colors cursor-pointer"
              title="Reset View"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono-code text-secondary px-1">
              {Math.round(zoom * 100)}%
            </span>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="relative flex-1 w-full h-full overflow-hidden bg-background [background-image:linear-gradient(to_right,#EAE7E7_1px,transparent_1px),linear-gradient(to_bottom,#EAE7E7_1px,transparent_1px)] [background-size:24px_24px]">
        {activeTab === 'graph' ? (
          nodes.length === 0 && !isLoading ? (
            <div className="w-full h-full flex items-center justify-center p-6">
              <div className="max-w-md w-full rounded-2xl border border-museum-gray bg-surface-container-lowest/95 p-6 text-center space-y-2.5 shadow-xs">
                <div className="mx-auto w-10 h-10 rounded-xl bg-surface-container border border-museum-gray flex items-center justify-center text-primary">
                  <Layers className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-on-background font-display-xl">
                  Blueprint arsitektur belum disintesis
                </h3>
                <p className="text-xs text-secondary leading-relaxed">
                  Jalankan sintesis dari alur Discovery atau tulis spesifikasi di panel prompt sebelah kiri untuk menghasilkan floorplan arsitektur, entitas database, dan endpoint API.
                </p>
              </div>
            </div>
          ) : (
          <div
            className="w-full h-full overflow-auto cursor-grab active:cursor-grabbing p-4"
            style={{
              transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`,
              transformOrigin: 'top left',
              transition: 'transform 0.1s ease-out',
            }}
          >
            <svg
              className="w-[900px] h-[550px] overflow-visible"
              viewBox="0 0 900 550"
            >
              <defs>
                <marker
                  id="edge-arrow"
                  viewBox="0 0 10 10"
                  refX="6"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#9ca3af" />
                </marker>
                <marker
                  id="edge-arrow-active"
                  viewBox="0 0 10 10"
                  refX="6"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#FF4400" />
                </marker>
              </defs>

              {/* Render Relation Edges */}
              {edges.map((edge) => {
                const srcPos = layoutData.positions[edge.source];
                const tgtPos = layoutData.positions[edge.target];
                if (!srcPos || !tgtPos) return null;

                const x1 = srcPos.rightX;
                const y1 = srcPos.centerY;
                const x2 = tgtPos.leftX;
                const y2 = tgtPos.centerY;

                // Smooth cubic bezier path
                const dx = Math.max(40, (x2 - x1) * 0.5);
                const pathD = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;

                const isEdgeActive =
                  selectedNode &&
                  (selectedNode.id === edge.source || selectedNode.id === edge.target);

                return (
                  <g key={edge.id} className="transition-all duration-300">
                    {/* Shadow halo for active edge */}
                    {isEdgeActive && (
                      <path
                        d={pathD}
                        fill="none"
                        stroke="#FF4400"
                        strokeWidth="4"
                        strokeOpacity="0.2"
                      />
                    )}

                    {/* Main Edge Line */}
                    <path
                      d={pathD}
                      fill="none"
                      stroke={isEdgeActive ? '#FF4400' : '#cac4d0'}
                      strokeWidth={isEdgeActive ? 2 : 1.5}
                      strokeDasharray={isEdgeActive ? '5,5' : 'none'}
                      markerEnd={isEdgeActive ? 'url(#edge-arrow-active)' : 'url(#edge-arrow)'}
                    />

                    {/* Edge Label Pill */}
                    {edge.label && (
                      <g transform={`translate(${midX}, ${midY})`}>
                        <rect
                          x="-35"
                          y="-10"
                          width="70"
                          height="20"
                          rx="4"
                          fill="#ffffff"
                          stroke={isEdgeActive ? '#FF4400' : '#eae7e7'}
                          strokeWidth="1"
                        />
                        <text
                          x="0"
                          y="3"
                          fill={isEdgeActive ? '#FF4400' : '#444748'}
                          fontSize="9"
                          fontFamily="monospace"
                          fontWeight={isEdgeActive ? 'bold' : 'normal'}
                          textAnchor="middle"
                        >
                          {edge.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Render Node Cards inside foreignObject */}
              {nodes.map((node) => {
                const pos = layoutData.positions[node.id];
                if (!pos) return null;

                const cfg = TYPE_CONFIG[node.type] || TYPE_CONFIG.service;
                const IconComponent = cfg.icon;
                const isSelected = selectedNode?.id === node.id;

                return (
                  <foreignObject
                    key={node.id}
                    x={pos.x}
                    y={pos.y}
                    width={layoutData.cardWidth}
                    height={layoutData.cardHeight}
                    className="overflow-visible"
                  >
                    <div
                      onClick={() => setSelectedNode(node)}
                      className={`h-full w-full rounded-xl border bg-surface-container-lowest/95 backdrop-blur-md p-3.5 flex flex-col justify-between transition-all duration-200 cursor-pointer shadow-xs ${
                        isSelected
                          ? `border-primary bg-surface-container-lowest ${cfg.glow} ring-2 ring-primary/20 scale-[1.03]`
                          : `${cfg.cardBorder} hover:scale-[1.01] hover:shadow-[0_4px_16px_rgba(255,68,0,0.08)]`
                      }`}
                    >
                      {/* Node Header */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <IconComponent
                            className="w-4 h-4"
                            style={{ color: cfg.nodeColor }}
                          />
                          <span
                            className={`text-[9px] font-mono-code px-1.5 py-0.5 rounded border uppercase font-medium ${cfg.badgeBg}`}
                          >
                            {node.type}
                          </span>
                        </div>
                        {node.port && (
                          <span className="text-[10px] font-mono-code text-secondary bg-surface-container px-1.5 py-0.5 rounded border border-museum-gray">
                            :{node.port}
                          </span>
                        )}
                      </div>

                      {/* Node Name & Tech */}
                      <div>
                        <div className="text-xs font-body-md font-semibold text-on-background truncate">
                          {node.label}
                        </div>
                        <div className="text-[11px] font-body-md text-secondary truncate">
                          {node.tech}
                        </div>
                      </div>

                      {/* Node Footer: Endpoint summary */}
                      <div className="flex items-center justify-between text-[10px] font-body-md text-secondary pt-1.5 border-t border-museum-gray/60">
                        <span className="truncate">
                          {node.role || `${node.endpoints?.length || 0} routes`}
                        </span>
                        <Radio className="w-3 h-3 text-primary" />
                      </div>
                    </div>
                  </foreignObject>
                );
              })}
            </svg>
          </div>
          )
        ) : (
          (contract?.entities?.length || 0) === 0 && (contract?.endpoints?.length || 0) === 0 ? (
            <div className="w-full h-full flex items-center justify-center p-6">
              <div className="max-w-md w-full rounded-2xl border border-museum-gray bg-surface-container-lowest/95 p-6 text-center space-y-2.5 shadow-xs">
                <div className="mx-auto w-10 h-10 rounded-xl bg-surface-container border border-museum-gray flex items-center justify-center text-primary">
                  <Table className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-on-background font-display-xl">
                  Kontrak entitas & API belum tersedia
                </h3>
                <p className="text-xs text-secondary leading-relaxed">
                  Setelah sintesis spesifikasi selesai, daftar entitas Prisma, relasi data, dan rute API akan tampil otomatis di sini.
                </p>
              </div>
            </div>
          ) : (
          /* Contracts & Entities Tab */
          <div className="p-5 h-full overflow-y-auto space-y-6 product-scroll">
            <div>
              <h3 className="text-sm font-bold text-on-background font-display-xl mb-2 flex items-center gap-2">
                <Table className="w-4 h-4 text-primary" />
                <span>Data Schema Entities ({contract?.entities?.length || 0})</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {contract?.entities?.map((entity) => (
                  <div
                    key={entity.name}
                    className="p-3.5 bg-surface-container-lowest border border-museum-gray rounded-xl space-y-2 shadow-2xs hover:border-primary/30 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-on-background font-mono-code">
                        {entity.name}
                      </span>
                      <span className="text-[10px] font-mono-code text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20 font-semibold">
                        {entity.plural}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {entity.fields.map((field) => (
                        <div
                          key={field.name}
                          className="flex items-center justify-between text-[11px] font-mono-code text-secondary border-b border-museum-gray/50 pb-0.5"
                        >
                          <span className="text-on-background font-medium">{field.name}</span>
                          <span className="text-secondary/70">{field.type}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-on-background font-display-xl mb-2 flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-emerald-600" />
                <span>API Route Endpoints ({contract?.endpoints?.length || 0})</span>
              </h3>
              <div className="space-y-2">
                {contract?.endpoints?.map((ep, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2.5 bg-surface-container-lowest border border-museum-gray rounded-xl text-xs font-mono-code hover:border-primary/30 transition-all shadow-2xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          ep.method === 'GET'
                            ? 'bg-sky-50 text-sky-700 border border-sky-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {ep.method}
                      </span>
                      <span className="text-on-background font-semibold">{ep.path}</span>
                    </div>
                    <span className="text-[11px] text-secondary">{ep.description}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          )
        )}

        {/* Selected Node Inspector Flyout with Outside-Click Dismissal */}
        {selectedNode && (
          <>
            {/* Transparent backdrop for clicking outside to minimize/dismiss */}
            <div
              className="absolute inset-0 z-20 cursor-default bg-black/5 transition-opacity"
              onClick={() => setSelectedNode(null)}
              title="Click outside to minimize"
            />

            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-4 top-4 w-80 bg-surface-container-lowest border border-museum-gray rounded-2xl p-4 shadow-2xl backdrop-blur-md z-30 transition-all animate-in fade-in zoom-in-95 duration-150"
            >
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-museum-gray">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-on-background font-display-xl">
                    {selectedNode.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNode(null)}
                  className="text-secondary hover:text-on-background p-1 rounded-md hover:bg-museum-gray/60 transition-colors cursor-pointer"
                  title="Close inspector (Esc)"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs font-body-md">
                <div>
                  <span className="text-secondary text-[10px] font-semibold uppercase tracking-wider">Tech Stack</span>
                  <div className="text-on-background font-medium">{selectedNode.tech}</div>
                </div>
                {selectedNode.port && (
                  <div>
                    <span className="text-secondary text-[10px] font-semibold uppercase tracking-wider">Port</span>
                    <div className="text-primary font-mono-code font-semibold">:{selectedNode.port}</div>
                  </div>
                )}
                {selectedNode.role && (
                  <div>
                    <span className="text-secondary text-[10px] font-semibold uppercase tracking-wider">Responsibility</span>
                    <div className="text-secondary text-xs">{selectedNode.role}</div>
                  </div>
                )}
                {selectedNode.endpoints && selectedNode.endpoints.length > 0 && (
                  <div>
                    <span className="text-secondary/70 text-[10px] font-bold uppercase tracking-wider">EXPOSED ROUTES / ENTITIES</span>
                    <div className="mt-1 space-y-1 max-h-36 overflow-y-auto">
                      {selectedNode.endpoints.map((ep, i) => (
                        <div
                          key={i}
                          className="px-2 py-1 rounded-md bg-surface-container border border-museum-gray text-[11px] text-secondary truncate"
                        >
                          {ep}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}