import { createFileRoute } from '@tanstack/react-router';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ByokModal } from '../components/studio/ByokModal.js';
import { CommandPalette } from '../components/studio/CommandPalette.js';
import { GitHubExportModal } from '../components/studio/GitHubExportModal.js';
import { SavedProjectsDrawer } from '../components/studio/SavedProjectsDrawer.js';
import { SettingsModal } from '../components/studio/SettingsModal.js';
import { StageBrief } from '../components/studio/StageBrief.js';
import { StageBundle } from '../components/studio/StageBundle.js';
import { StageGrill } from '../components/studio/StageGrill.js';
import { StagePreviewHandoff } from '../components/studio/StagePreviewHandoff.js';
import { StageStackPrd } from '../components/studio/StageStackPrd.js';
import { StudioHeader } from '../components/studio/StudioHeader.js';
import { VerboseTracePanel } from '../components/studio/VerboseTracePanel.js';
import { useStudioState } from '../hooks/useStudioState.js';
import { isByokConfigured } from '../lib/byokClient.js';

export const Route = createFileRoute('/studio')({
  validateSearch: (
    search: Record<string, unknown>
  ): { demo?: string; mode?: string; pack?: string } => ({
    demo: typeof search.demo === 'string' && search.demo ? search.demo : undefined,
    mode: typeof search.mode === 'string' && search.mode ? search.mode : undefined,
    pack: typeof search.pack === 'string' && search.pack ? search.pack : undefined,
  }),
  component: StudioPage,
});

function StudioPage() {
  const search = Route.useSearch();
  const studio = useStudioState({
    demo: search.demo || undefined,
    mode: search.mode || undefined,
    pack: search.pack || undefined,
  });

  const [byokOpen, setByokOpen] = useState(
    () => search.mode === 'byok' && !isByokConfigured(studio.byokCfg)
  );
  const [packsOpen, setPacksOpen] = useState(false);
  const [githubOpen, setGithubOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // If navigated with ?pack=<id>, load pack from Cloud Library
  useEffect(() => {
    if (search.pack) {
      void studio.loadCloudPack(search.pack);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.pack]);

  // Refresh saved packs whenever drawer opens
  useEffect(() => {
    if (packsOpen) {
      void studio.refreshCloudPacks();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packsOpen]);

  // Global Cmd/Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleDemoMode = (nextDemo: boolean) => {
    if (!nextDemo && !isByokConfigured(studio.byokCfg)) {
      setByokOpen(true);
      return;
    }
    studio.setDemoMode(nextDemo);
    studio.setStatusNotice(
      nextDemo
        ? 'Beralih ke Mode Demo Instan.'
        : `Mode Live BYOK aktif (${studio.byokCfg?.selectedModel}).`
    );
  };

  const handleQuickGenerateDemo = async () => {
    studio.hydrateFromDemoProject(studio.scenarioId, studio.idea);
    studio.setStage(4);
    studio.setStatusNotice('Context Pack instan berhasil disusun dari Mode Demo.');
  };

  return (
    <div className="min-h-screen bg-[#fcf9f8] text-[#1c1b1b]">
      <StudioHeader
        stage={studio.stage}
        onSelectStage={studio.setStage}
        demoMode={studio.demoMode}
        useLiveByok={studio.useLiveByok}
        onToggleDemoMode={handleToggleDemoMode}
        onOpenByok={() => setByokOpen(true)}
        onOpenPacks={() => setPacksOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {studio.errorMsg && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-[#b91c1c]/30 bg-[#b91c1c]/10 px-4 py-3 text-xs text-[#b91c1c]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{studio.errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => studio.setErrorMsg(null)}
              className="font-semibold underline"
            >
              Tutup
            </button>
          </div>
        )}

        {studio.statusNotice && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-xl border border-[#15803d]/30 bg-[#15803d]/10 px-4 py-2.5 text-xs text-[#15803d]"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{studio.statusNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => studio.setStatusNotice(null)}
              className="font-semibold underline"
            >
              Tutup
            </button>
          </div>
        )}

        <VerboseTracePanel events={studio.traceEvents} busyLabel={studio.busyLabel} />

        {studio.stage === 1 && (
          <StageBrief
            scenarioId={studio.scenarioId}
            onSelectScenario={studio.loadScenarioPreset}
            projectName={studio.projectName}
            onChangeProjectName={studio.setProjectName}
            idea={studio.idea}
            onChangeIdea={studio.setIdea}
            mode={studio.mode}
            onChangeMode={studio.setMode}
            busy={Boolean(studio.busyLabel)}
            onRunGrill={() => void studio.runGrillDiscovery(1)}
            onQuickGenerateDemo={() => void handleQuickGenerateDemo()}
          />
        )}

        {studio.stage === 2 && (
          <StageGrill
            questions={studio.questions}
            answers={studio.answers}
            onChangeAnswer={(qId, val) => studio.setAnswers((prev) => ({ ...prev, [qId]: val }))}
            round={studio.grillRound}
            busy={Boolean(studio.busyLabel)}
            onDeepenRound2={() => void studio.runGrillDiscovery(2)}
            onProceedStackPrd={() => void studio.runStackAndPrdStage()}
          />
        )}

        {studio.stage === 3 && (
          <StageStackPrd
            stack={studio.stack}
            onChangeStack={studio.setStack}
            rationaleByLayer={studio.rationaleByLayer}
            tradeOffSummary={studio.tradeOffSummary}
            keyRisksMitigated={studio.keyRisksMitigated}
            prdMarkdown={studio.prdMarkdown}
            onChangePrd={studio.setPrdMarkdown}
            qualityReport={studio.qualityReport}
            busy={Boolean(studio.busyLabel)}
            onSynthesizeBundle={() => void studio.runSynthesizeBundleStage()}
          />
        )}

        {studio.stage === 4 && (
          <StageBundle
            files={studio.files}
            activeFilePath={studio.activeFilePath}
            onSelectFile={studio.setActiveFilePath}
            onUpdateFile={studio.updateFileContent}
            floorplan={studio.floorplan}
            qualityReport={studio.qualityReport}
            busy={Boolean(studio.busyLabel)}
            onApplyPatch={studio.applySurgicalPatch}
            onProceedPreview={() => studio.setStage(5)}
          />
        )}

        {studio.stage === 5 && (
          <StagePreviewHandoff
            projectName={studio.projectName}
            mockupHtml={studio.mockupHtml}
            hostedPreview={studio.hostedPreview}
            tasks={studio.tasks}
            onToggleTask={(taskId) =>
              studio.setTasks((prev) =>
                prev.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t))
              )
            }
            busy={Boolean(studio.busyLabel)}
            onPublish24h={studio.publishPreview24h}
            onDownloadZip={studio.downloadZipBundle}
            onDownloadTarGz={studio.downloadPreviewTarGz}
            onSaveCloud={studio.saveCurrentPackToCloud}
            onSyncMcp={studio.syncCurrentToMcp}
            onOpenGitHubExport={() => setGithubOpen(true)}
          />
        )}
      </main>

      <ByokModal
        open={byokOpen}
        onOpenChange={setByokOpen}
        config={studio.byokCfg}
        onSave={studio.setByokCfg}
        onSwitchLiveMode={() => studio.setDemoMode(false)}
      />

      <SavedProjectsDrawer
        open={packsOpen}
        onOpenChange={setPacksOpen}
        packs={studio.cloudPacks}
        loading={studio.packsLoading}
        busy={Boolean(studio.busyLabel)}
        onRefresh={studio.refreshCloudPacks}
        onSaveCurrent={studio.saveCurrentPackToCloud}
        onLoadPack={studio.loadCloudPack}
        onDeletePack={studio.deleteCloudPack}
      />

      <GitHubExportModal
        open={githubOpen}
        onOpenChange={setGithubOpen}
        defaultRepoName={studio.projectName}
        files={studio.files}
      />

      <SettingsModal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        byokCfg={studio.byokCfg}
        onOpenByok={() => setByokOpen(true)}
      />

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        onSelectStage={studio.setStage}
        onSelectScenario={studio.loadScenarioPreset}
        onOpenByok={() => setByokOpen(true)}
        onOpenPacks={() => setPacksOpen(true)}
        onPublish24h={studio.publishPreview24h}
        onDownloadZip={studio.downloadZipBundle}
        onDownloadTarGz={studio.downloadPreviewTarGz}
      />
    </div>
  );
}
