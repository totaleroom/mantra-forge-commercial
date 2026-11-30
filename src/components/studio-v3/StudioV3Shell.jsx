import React, { useState, useEffect } from 'react';
import { useStudioV3State } from './useStudioV3State';
import StudioV3Header, { StudioV3MobileNav } from './StudioV3Header';
import ModeIdeaStack from './ModeIdeaStack';
import ModeGrillMe from './ModeGrillMe';
import ModeSpecBlueprint from './ModeSpecBlueprint';
import ModeFilesCode from './ModeFilesCode';
import ModePreviewHandoff from './ModePreviewHandoff';
import ByokConfigModal from '../studio/ByokConfigModal';
import GitHubExportModal from '../studio/GitHubExportModal';
import SettingsModal from '../SettingsModal/SettingsModal';
import { isSuperAdmin } from '../../data/settingsConstants';

export default function StudioV3Shell({
  session,
  onNavigateLanding,
  onNavigateDocs,
  onNavigateAdmin,
  onNavigateSignIn,
  onLogout,
}) {
  const studio = useStudioV3State({ session });
  const [byokOpen, setByokOpen] = useState(false);
  const [githubOpen, setGithubOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Listen for CommandPalette custom events
  useEffect(() => {
    const openSettings = () => setSettingsOpen(true);
    const openByok = () => setByokOpen(true);
    document.addEventListener('mantra-open-settings', openSettings);
    document.addEventListener('mantra-open-byok', openByok);
    return () => {
      document.removeEventListener('mantra-open-settings', openSettings);
      document.removeEventListener('mantra-open-byok', openByok);
    };
  }, []);

  const activeStage = studio.state.stage;
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeStage]);

  const userStatus = session?.user?.accountStatus || 'active';
  const showActivationWarning =
    Boolean(session?.user) && !isSuperAdmin(session?.user) && userStatus !== 'active';

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      <StudioV3Header
        projectName={studio.state.projectName}
        onProjectNameChange={(val) => studio.updateProjectField('projectName', val)}
        activeStage={activeStage}
        gates={studio.gates}
        onSelectStage={studio.selectStage}
        hasByok={studio.hasByok}
        byokModel={studio.byokConfig?.selectedModel}
        onOpenByok={() => setByokOpen(true)}
        onExportZip={studio.exportZip}
        canExportZip={studio.state.files.length > 0}
        onSaveCloud={studio.savePackToCloud}
        isSavingCloud={studio.busyAction === 'save'}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenAdmin={onNavigateAdmin}
        onOpenDocs={onNavigateDocs}
        onGoLanding={onNavigateLanding}
        session={session}
        onOpenSignIn={onNavigateSignIn}
      />

      <StudioV3MobileNav
        activeStage={activeStage}
        gates={studio.gates}
        onSelectStage={studio.selectStage}
      />

      {/* Account Activation Status Banner (pending / suspended non-admin accounts) */}
      {showActivationWarning && (
        <div className="max-w-7xl mx-auto w-full px-4 lg:px-8 pt-3">
          <div className="px-4 py-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 text-xs font-medium">
            {userStatus === 'suspended'
              ? 'Akun Anda sedang ditangguhkan oleh administrator. Hubungi admin untuk mengaktifkan kembali akses cloud workspace.'
              : 'Akun Anda sedang menunggu aktivasi dari administrator. Setelah diaktifkan melalui Panel Admin, seluruh fitur cloud workspace akan terbuka.'}
          </div>
        </div>
      )}

      {/* Lightweight Toast Notification */}
      {studio.notice && (
        <div className="max-w-7xl mx-auto w-full px-4 lg:px-8 pt-3">
          <div
            role="status"
            className={`px-4 py-2.5 rounded-lg border text-xs font-medium ${
              studio.notice.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : studio.notice.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-surface-container-lowest border-museum-gray text-on-background'
            }`}
          >
            {studio.notice.text}
          </div>
        </div>
      )}

      {/* Active Stage Workspace */}
      <main className="flex-1 flex flex-col min-h-0">
        {activeStage === 'brief' && (
          <ModeIdeaStack
            state={studio.state}
            hasByok={studio.hasByok}
            byokConfig={studio.byokConfig}
            busyAction={studio.busyAction}
            processState={studio.processState}
            onRetryAction={studio.retryLastAction}
            onDismissError={studio.dismissProcessError}
            onUpdateField={studio.updateProjectField}
            onLoadPreset={studio.loadBriefPreset}
            onStartGrillMe={() => studio.startGrillMe({ round: 1 })}
            onOpenByok={() => setByokOpen(true)}
          />
        )}

        {activeStage === 'grill' && (
          <ModeGrillMe
            state={studio.state}
            answeredCount={studio.answeredCount}
            totalQuestions={studio.totalGrillQuestions}
            allAnswered={studio.allGrillAnswered}
            busyAction={studio.busyAction}
            processState={studio.processState}
            onRetryAction={studio.retryLastAction}
            onDismissError={studio.dismissProcessError}
            onSetAnswer={studio.setGrillAnswer}
            onPickRecommended={studio.pickRecommendedForQuestion}
            onFillAllRecommended={studio.fillAllRecommendedAnswers}
            onDeepenRound2={() => studio.startGrillMe({ round: 2 })}
            onProceedToStack={studio.runAiStackAndPrd}
            onBackToBrief={() => studio.selectStage('brief')}
          />
        )}

        {activeStage === 'stack' && (
          <ModeSpecBlueprint
            state={studio.state}
            busyAction={studio.busyAction}
            processState={studio.processState}
            onRetryAction={studio.retryLastAction}
            onDismissError={studio.dismissProcessError}
            onUpdateStackLayer={studio.updateStackLayer}
            onUpdatePrd={studio.updatePrdMarkdown}
            onSynthesizeBundle={studio.synthesizeFullBundle}
            onBackToGrill={() => studio.selectStage('grill')}
          />
        )}

        {activeStage === 'bundle' && (
          <ModeFilesCode
            state={studio.state}
            activeFilePath={studio.activeFilePath}
            onSelectFile={studio.setActiveFilePath}
            onUpdateFile={studio.updateFileContent}
            onApplyPatch={studio.applyContextualPatch}
            busyAction={studio.busyAction}
            processState={studio.processState}
            onRetryAction={studio.retryLastAction}
            onDismissError={studio.dismissProcessError}
            hasByok={studio.hasByok}
            onExportZip={studio.exportZip}
            onNextStage={() => studio.selectStage('preview')}
          />
        )}

        {activeStage === 'preview' && (
          <ModePreviewHandoff
            state={studio.state}
            busyAction={studio.busyAction}
            processState={studio.processState}
            onRetryAction={studio.retryLastAction}
            onDismissError={studio.dismissProcessError}
            instaboxStatus={studio.instaboxStatus}
            instaboxPreviews={studio.instaboxPreviews}
            instaboxManualCmd={studio.instaboxManualCmd}
            onToggleTask={studio.toggleTask}
            onExportZip={studio.exportZip}
            onOpenGitHub={() => setGithubOpen(true)}
            onCheckInstaboxStatus={() => studio.refreshInstaboxStatus({ probe: true })}
            onDeployInstabox={studio.deployPreviewInstabox}
            onStopInstabox={studio.stopPreviewInstabox}
            onDownloadTarball={studio.downloadPreviewTarball}
          />
        )}
      </main>

      {/* Modals */}
      <ByokConfigModal
        isOpen={byokOpen}
        onClose={() => setByokOpen(false)}
        initialConfig={studio.byokConfig}
        onApply={(cfg) => studio.setByokConfig(cfg)}
      />

      <GitHubExportModal
        isOpen={githubOpen}
        onClose={() => setGithubOpen(false)}
        projectName={studio.state.projectName}
        files={studio.state.files}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        session={session}
        byokConfig={studio.byokConfig}
        onOpenByok={() => {
          setSettingsOpen(false);
          setByokOpen(true);
        }}
        onOpenAdmin={() => {
          setSettingsOpen(false);
          onNavigateAdmin?.();
        }}
        onOpenSignIn={() => {
          setSettingsOpen(false);
          onNavigateSignIn();
        }}
        onLogout={onLogout}
      />
    </div>
  );
}
