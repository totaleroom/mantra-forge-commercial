import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const CWD = process.cwd();

// --- 1. ARCHITECTURE EVALUATION ENGINE ---
// Re-implemented locally for CLI operations
const TECH_WEIGHT = {
  'nextjs': { ram: 3, cpu: 3, complexity: 4, label: 'Next.js + TS' },
  'react-vite': { ram: 1, cpu: 1, complexity: 2, label: 'React + Vite' },
  'hono': { ram: 1, cpu: 1, complexity: 2, label: 'Hono' },
  'nestjs': { ram: 4, cpu: 3, complexity: 5, label: 'NestJS' },
  'weaviate': { ram: 5, cpu: 4, complexity: 4, label: 'Weaviate' },
  'milvus': { ram: 5, cpu: 4, complexity: 4, label: 'Milvus' },
  'redis': { ram: 2, cpu: 1, complexity: 2, label: 'Redis Cache' },
  'neo4j': { ram: 4, cpu: 3, complexity: 4, label: 'Neo4j Graph' },
  'graphql': { ram: 2, cpu: 2, complexity: 3, label: 'GraphQL API' },
};

const VPS_CAPACITY = {
  '1GB': 6,
  '2GB': 10,
  '4GB': 18,
  '8GB+': 30,
};

function runAudit(stackTags, vpsRam = '1GB') {
  const warnings = [];
  const maxWeight = VPS_CAPACITY[vpsRam] || 6;
  let totalWeight = 0;

  console.log(`\n🔍 Auditing Stack: [${stackTags.join(', ')}] on ${vpsRam} VPS (Max Weight: ${maxWeight})`);

  // Calculate stack weights
  stackTags.forEach(tag => {
    const key = tag.toLowerCase().replace(/[^a-z0-9]/g, '');
    const weight = TECH_WEIGHT[key] || { ram: 1, cpu: 1, complexity: 2 };
    totalWeight += weight.ram;

    // Check individual rules
    if (key === 'weaviate' || key === 'milvus') {
      if (vpsRam === '1GB' || vpsRam === '2GB') {
        warnings.push(`⛔ [RAM EXHAUSTION] Vector DB (${tag}) membutuhkan RAM minimal 4GB. Sangat berisiko di VPS ${vpsRam}.`);
      }
    }
    if (key === 'nestjs' && vpsRam === '1GB') {
      warnings.push(`⛔ [RAM EXHAUSTION] NestJS terlalu berat untuk VPS 1GB. Gunakan Express atau Hono.`);
    }
    if (key === 'nextjs' && stackTags.includes('Landing Page')) {
      warnings.push(`⚠️ [OVERKILL] Next.js untuk Landing Page terlalu berlebihan. React + Vite atau HTML statis jauh lebih efisien.`);
    }
  });

  if (totalWeight > maxWeight) {
    warnings.push(`⛔ [RAM OVERLOAD] Total bobot RAM stack (${totalWeight}) melebihi kapasitas aman VPS ${vpsRam} (${maxWeight}).`);
  }

  if (warnings.length === 0) {
    console.log('✅ Stack optimal! Tidak ditemukan ketidakcocokan arsitektur.');
  } else {
    console.log('\n⚠️ Peringatan Ditemukan:');
    warnings.forEach(w => console.log(`  ${w}`));
  }
}

// --- 2. DOCUMENTATION FETCH & CRAWLER ---
async function fetchDocs(url) {
  try {
    console.log(`🌐 Fetching documentation from: ${url}...`);
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const html = await res.text();

    // Basic markdown conversion (strip scripts, styles, extract text/headings)
    let body = html
      .replace(/<script[^>]*>([\s\S]*?)<\/script>/gi, '')
      .replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, '')
      .replace(/<[^>]+>/g, '\n')
      .replace(/\n\s*\n/g, '\n\n')
      .trim();

    const parsedUrl = new URL(url);
    const domain = parsedUrl.hostname.replace('www.', '');
    const filename = `${domain}-${Date.now()}.md`;
    const docDir = path.join(CWD, 'docs');

    if (!fs.existsSync(docDir)) {
      fs.mkdirSync(docDir);
    }

    const filePath = path.join(docDir, filename);
    fs.writeFileSync(filePath, `# Grounded Docs from ${domain}\n\nURL: ${url}\n\n${body.substring(0, 10000)}...`);
    console.log(`💾 Docs successfully saved to: ${filePath}`);
  } catch (err) {
    console.error(`❌ Failed to fetch documentation: ${err.message}`);
  }
}

// --- 3. GIT QUICK SAVE & LINT ---
function runGitSave(message) {
  try {
    console.log('🧹 Running build check...');
    execSync('npm run build', { stdio: 'inherit' });

    console.log('📦 Staging changes...');
    execSync('git add .');

    const commitMsg = message || `auto-checkpoint: build verified - ${new Date().toISOString()}`;
    console.log(`💾 Creating commit: "${commitMsg}"...`);
    execSync(`git commit -m "${commitMsg}"`);
    console.log('✅ Changes safely committed!');
  } catch (err) {
    console.error(`❌ Operation aborted or failed: ${err.message}`);
  }
}

// --- 4. SHADCN UI MCP RUNNER ---
function runShadcnMcp() {
  try {
    console.log('🚀 Launching Shadcn UI MCP Server locally...');
    execSync('npx @sherifbutt/shadcn-ui-mcp-server', { stdio: 'inherit' });
  } catch (err) {
    console.error(`❌ Failed to start Shadcn MCP: ${err.message}`);
  }
}

// --- 5. SMITHERY CLI WRAPPERS ---
function runSmitherySearch(query) {
  try {
    console.log(`🔍 Searching Smithery for: "${query}"...`);
    execSync(`npx smithery mcp search ${query}`, { stdio: 'inherit' });
  } catch (err) {
    console.error(`❌ Smithery search failed: ${err.message}`);
  }
}

function runSmitheryAdd(name) {
  try {
    console.log(`📦 Adding MCP Server via Smithery: "${name}"...`);
    execSync(`npx smithery mcp add ${name}`, { stdio: 'inherit' });
  } catch (err) {
    console.error(`❌ Smithery add failed: ${err.message}`);
  }
}

// --- CLI COMMAND ROUTER ---
const [,, command, ...args] = process.argv;

if (!command) {
  console.log(`
🛠️ AIContextForge Workspace Helper
Commands:
  node scripts/helper.js audit <vpsRam> <tech1,tech2,...> - Audit stack arsitektur
  node scripts/helper.js fetch-docs <url>                - Unduh & ubah doc menjadi markdown lokal
  node scripts/helper.js git-save "<message>"            - Jalankan build check & buat commit aman
  node scripts/helper.js mcp-shadcn                      - Jalankan local Shadcn UI MCP Server
  node scripts/helper.js mcp-search <query>              - Cari server MCP via Smithery
  node scripts/helper.js mcp-add <name>                  - Pasang server MCP via Smithery
  `);
  process.exit(0);
}

if (command === 'audit') {
  const vpsRam = args[0] || '1GB';
  const stack = (args[1] || '').split(',').map(s => s.trim()).filter(Boolean);
  runAudit(stack, vpsRam);
} else if (command === 'fetch-docs') {
  const url = args[0];
  if (!url) {
    console.error('❌ Harap berikan URL tujuan.');
    process.exit(1);
  }
  fetchDocs(url);
} else if (command === 'git-save') {
  runGitSave(args[0]);
} else if (command === 'mcp-shadcn') {
  runShadcnMcp();
} else if (command === 'mcp-search') {
  const query = args[0];
  if (!query) {
    console.error('❌ Harap berikan kata kunci pencarian.');
    process.exit(1);
  }
  runSmitherySearch(query);
} else if (command === 'mcp-add') {
  const name = args[0];
  if (!name) {
    console.error('❌ Harap berikan nama server MCP.');
    process.exit(1);
  }
  runSmitheryAdd(name);
} else {
  console.log(`❌ Perintah tidak dikenal: ${command}`);
}
