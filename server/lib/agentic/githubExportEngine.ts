/**
 * GitHub Export Engine
 * Pushes project pack files directly to a new or existing GitHub repository
 * using the GitHub REST & Git Data API.
 */

export interface GitHubExportOptions {
  token: string;
  repoName: string;
  isPrivate?: boolean;
  description?: string;
  files: Array<{ path: string; content: string }>;
}

export interface GitHubExportResult {
  success: boolean;
  repoUrl: string;
  cloneUrl: string;
  owner: string;
  repoName: string;
  filesCount: number;
}

export async function exportToGitHub(options: GitHubExportOptions): Promise<GitHubExportResult> {
  const { token, repoName, isPrivate = false, description, files } = options;

  if (!token || !token.trim()) {
    throw new Error('GitHub token is required to export repository.');
  }

  const cleanRepoName = repoName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!cleanRepoName) {
    throw new Error('Invalid repository name.');
  }

  const headers = {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'Mantra-Forge-Agentic-Exporter/1.0',
    'Content-Type': 'application/json',
  };

  // 1. Get authenticated user login
  const userRes = await fetch('https://api.github.com/user', { headers });
  if (!userRes.ok) {
    const errBody = await userRes.text();
    throw new Error(
      `Failed to authenticate with GitHub: ${userRes.status} ${userRes.statusText} (${errBody})`
    );
  }
  const userData = (await userRes.json()) as { login: string };
  const owner = userData.login;

  // 2. Create the repository
  const targetRepo = cleanRepoName;
  const createRes = await fetch('https://api.github.com/user/repos', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: cleanRepoName,
      private: isPrivate,
      description: description || 'Autonomous application generated with Mantra Forge Studio V2',
      auto_init: true,
    }),
  });

  if (!createRes.ok) {
    const status = createRes.status;
    const errText = await createRes.text();
    // If repo exists (422 already exists), reuse it
    if (status !== 422 || !errText.includes('already exists')) {
      throw new Error(`GitHub repository creation failed: ${errText}`);
    }
  }

  // Brief pause to allow GitHub to initialize the default branch
  await new Promise((resolve) => setTimeout(resolve, 1500));

  // 3. Get latest commit SHA on main or master branch
  let baseBranch = 'main';
  let refRes = await fetch(
    `https://api.github.com/repos/${owner}/${targetRepo}/git/ref/heads/main`,
    { headers }
  );
  if (!refRes.ok) {
    baseBranch = 'master';
    refRes = await fetch(
      `https://api.github.com/repos/${owner}/${targetRepo}/git/ref/heads/master`,
      { headers }
    );
  }

  let latestCommitSha: string | null = null;
  if (refRes.ok) {
    const refData = (await refRes.json()) as { object: { sha: string } };
    latestCommitSha = refData.object.sha;
  }

  // 4. Create Tree with all files
  const treeItems = files.map((file) => ({
    path: file.path.replace(/^\/+/, ''),
    mode: '100644' as const,
    type: 'blob' as const,
    content: file.content,
  }));

  const treePayload: Record<string, unknown> = {
    tree: treeItems,
  };
  if (latestCommitSha) {
    treePayload.base_tree = latestCommitSha;
  }

  const treeRes = await fetch(`https://api.github.com/repos/${owner}/${targetRepo}/git/trees`, {
    method: 'POST',
    headers,
    body: JSON.stringify(treePayload),
  });

  if (!treeRes.ok) {
    const errText = await treeRes.text();
    throw new Error(`Failed to create Git tree: ${errText}`);
  }
  const treeData = (await treeRes.json()) as { sha: string };

  // 5. Create Commit
  const commitPayload: Record<string, unknown> = {
    message: 'feat: autonomous project export from Mantra Forge Studio V2',
    tree: treeData.sha,
  };
  if (latestCommitSha) {
    commitPayload.parents = [latestCommitSha];
  }

  const commitRes = await fetch(`https://api.github.com/repos/${owner}/${targetRepo}/git/commits`, {
    method: 'POST',
    headers,
    body: JSON.stringify(commitPayload),
  });

  if (!commitRes.ok) {
    const errText = await commitRes.text();
    throw new Error(`Failed to create Git commit: ${errText}`);
  }
  const commitData = (await commitRes.json()) as { sha: string };

  // 6. Update reference to point to new commit
  await fetch(`https://api.github.com/repos/${owner}/${targetRepo}/git/refs/heads/${baseBranch}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      sha: commitData.sha,
      force: true,
    }),
  });

  const repoUrl = `https://github.com/${owner}/${targetRepo}`;
  const cloneUrl = `https://github.com/${owner}/${targetRepo}.git`;

  return {
    success: true,
    repoUrl,
    cloneUrl,
    owner,
    repoName: targetRepo,
    filesCount: files.length,
  };
}
