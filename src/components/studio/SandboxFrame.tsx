import { useState } from 'react';
import { ExternalLink, Monitor, Smartphone } from 'lucide-react';

interface SandboxFrameProps {
  html: string;
  hostedUrl?: string | null;
}

export function SandboxFrame({ html, hostedUrl }: SandboxFrameProps) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');

  return (
    <div className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eae7e7] bg-[#fcf9f8] px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#1c1b1b]">
          <span>Sandboxed Preview</span>
          {hostedUrl && (
            <a
              href={hostedUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded bg-[#15803d]/10 px-2 py-0.5 font-mono text-[10px] text-[#15803d] hover:underline"
            >
              {hostedUrl}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <div className="inline-flex rounded-lg border border-[#eae7e7] bg-[#ffffff] p-0.5">
          <button
            type="button"
            onClick={() => setViewport('desktop')}
            aria-label="Desktop viewport"
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
              viewport === 'desktop' ? 'bg-[#1c1b1b] text-white' : 'text-[#444748]'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            Desktop
          </button>
          <button
            type="button"
            onClick={() => setViewport('mobile')}
            aria-label="Mobile viewport"
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
              viewport === 'mobile' ? 'bg-[#1c1b1b] text-white' : 'text-[#444748]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            Mobile
          </button>
        </div>
      </div>

      <div className="flex justify-center bg-[#f0eded] p-4">
        <iframe
          title="Mantra Forge Interactive Preview"
          srcDoc={html || '<p style="font-family:sans-serif;padding:24px;">Belum ada preview.</p>'}
          sandbox="allow-scripts"
          className={`h-[520px] rounded-xl border border-[#eae7e7] bg-white shadow-sm transition-all ${
            viewport === 'mobile' ? 'w-[390px]' : 'w-full'
          }`}
        />
      </div>
    </div>
  );
}
