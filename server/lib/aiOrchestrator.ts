import { runStaticAnalysis, AnalysisReport } from './staticAnalysis.js';
import { runBotCrawl, BotRunResult } from './botRunner.js';
import { callServerLLM } from './serverLlm.js';
import fs from 'fs';
import path from 'path';

export interface DiagnosticJob {
  id: string;
  type: 'static' | 'bot' | 'all';
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
  params: {
    targetUrl?: string;
    duration?: number;
    prompt?: string;
    aiModel?: string;
    aiTemperature?: number;
    byok?: {
      providerId: string;
      apiKey: string;
      model: string;
      customBase?: string;
    };
  };
  results: {
    staticReport?: AnalysisReport;
    botReport?: BotRunResult;
    aiExplanation?: string;
  };
  logs: string[];
  createdAt: string;
  completedAt?: string;
}

const activeJobs = new Map<string, DiagnosticJob>();

export function getJobsList(): DiagnosticJob[] {
  return Array.from(activeJobs.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function getJobStatus(jobId: string): DiagnosticJob | undefined {
  return activeJobs.get(jobId);
}

export function createDiagnosticJob(
  type: DiagnosticJob['type'],
  params: DiagnosticJob['params']
): string {
  const jobId = `job-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const job: DiagnosticJob = {
    id: jobId,
    type,
    status: 'pending',
    progress: 0,
    params,
    results: {},
    logs: [`[${new Date().toLocaleTimeString()}] Job initialized.`],
    createdAt: new Date().toISOString(),
  };

  activeJobs.set(jobId, job);

  // Start execution in the background asynchronously
  runJobBackground(jobId);

  return jobId;
}

async function runJobBackground(jobId: string) {
  const job = activeJobs.get(jobId);
  if (!job) return;

  const log = (msg: string) => {
    job.logs.push(`[${new Date().toLocaleTimeString()}] ${msg}`);
  };

  job.status = 'running';
  job.progress = 10;
  log(`Starting diagnostic execution type: ${job.type.toUpperCase()}`);

  try {
    // 1. Static Analysis Check
    if (job.type === 'static' || job.type === 'all') {
      log('Running static analysis scanner...');
      job.progress = 25;
      const staticReport = await runStaticAnalysis(process.cwd());
      job.results.staticReport = staticReport;
      log(
        `Static analysis scan complete. Scanned ${staticReport.summary.totalFilesScanned} files. Found ${staticReport.summary.errors} errors, ${staticReport.summary.warnings} warnings.`
      );
    }

    // 2. Bot Automation Check
    if (job.type === 'bot' || job.type === 'all') {
      const url = job.params.targetUrl || 'http://localhost:5173';
      log(`Spinning up bot automation crawler on target url: ${url}...`);
      job.progress = 50;
      const botReport = await runBotCrawl(url, job.params.duration || 8000);
      job.results.botReport = botReport;

      // Merge bot logs
      botReport.logs.forEach((l) => {
        job.logs.push(`[BOT] [${l.timestamp}] [${l.type.toUpperCase()}] ${l.message}`);
      });
      log(`Bot automation complete. Clicked ${botReport.elementsClicked} elements.`);
    }

    job.progress = 80;

    // 3. AI Explanation & Evaluation Check
    if (job.params.prompt && job.params.aiModel) {
      log(`Requesting AI analysis explanation using model: ${job.params.aiModel}...`);

      // Build a markdown synthesis report to feed the AI
      let reportContext = `## DIAGNOSTICS REPORT\n\n`;
      if (job.results.staticReport) {
        reportContext += `### Static Analysis Findings:\n`;
        job.results.staticReport.findings.forEach((f) => {
          reportContext += `- [${f.severity.toUpperCase()}] ${f.file}:${f.line} [${f.ruleId}]: ${f.message}\n`;
        });
      }
      if (job.results.botReport) {
        reportContext += `\n### Bot Automation Findings:\n`;
        reportContext += `- Success: ${job.results.botReport.success}\n`;
        reportContext += `- Elements Clicked: ${job.results.botReport.elementsClicked}\n`;
        job.results.botReport.logs
          .filter((l) => l.type === 'error')
          .forEach((l) => {
            reportContext += `- [ERROR] ${l.message}\n`;
          });
      }

      const systemPrompt = `You are the QA and Red Teaming AI Auditor for Mantra Forge. Analyze the diagnostic results and provide a bulletproof remediation guide. Summarize critical vulnerabilities, empty handlers, or UI crawl failures. Recommend specific code fixes.`;

      const userPrompt = `Audit Request Prompt: ${job.params.prompt}\n\n${reportContext}`;

      try {
        let providerId = 'gemini';
        let model = job.params.aiModel || 'gemini-2.0-flash';
        let apiKey = '';
        let customBase = '';

        if (model === 'byok' && job.params.byok) {
          log('Using client-configured BYOK credentials for AI audit...');
          providerId = job.params.byok.providerId;
          model = job.params.byok.model;
          apiKey = job.params.byok.apiKey;
          customBase = job.params.byok.customBase || '';
        } else {
          // Standard resolution
          providerId = model.includes('gpt')
            ? 'openai'
            : model.includes('claude')
              ? 'anthropic'
              : 'gemini';

          const apiKeyMap: Record<string, string | undefined> = {
            openai: process.env.OPENAI_API_KEY,
            anthropic: process.env.ANTHROPIC_API_KEY,
            gemini: process.env.GEMINI_API_KEY,
          };
          apiKey = apiKeyMap[providerId] || '';

          // Fallback to active BYOK if env key is missing but BYOK is configured
          if (!apiKey && job.params.byok && job.params.byok.apiKey) {
            log(
              `No system API key found for ${providerId}. Falling back to active client BYOK credentials...`
            );
            providerId = job.params.byok.providerId;
            model = job.params.byok.model;
            apiKey = job.params.byok.apiKey;
            customBase = job.params.byok.customBase || '';
          }
        }

        const explanation = await callServerLLM({
          providerId,
          model,
          apiKey,
          customBase,
          systemPrompt,
          userPrompt,
        });

        job.results.aiExplanation = explanation;
        log('AI audit analysis completed.');
      } catch (err: any) {
        log(`AI execution failed: ${err.message || err}`);
        job.results.aiExplanation = `Failed to generate AI analysis: ${err.message}`;
      }
    }

    // Export report to filesystem
    const reportDir = path.resolve(process.cwd(), 'public', 'reports');
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }
    const reportFilePath = path.join(reportDir, `report-${job.id}.json`);
    await fs.promises.writeFile(reportFilePath, JSON.stringify(job, null, 2), 'utf-8');
    log(`Exported final report JSON to public/reports/report-${job.id}.json`);

    job.status = 'completed';
    job.progress = 100;
    job.completedAt = new Date().toISOString();
  } catch (err: any) {
    job.status = 'failed';
    log(`Job execution failed: ${err.message || err}`);
  }
}
