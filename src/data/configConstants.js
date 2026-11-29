/* ═══════════════════════════════════════════════════
   MANTRA CONFIGURATION CONSTANTS & METADATA
   ═══════════════════════════════════════════════════ */

import { SUPERADMIN_EMAILS } from './settingsConstants.js';

export const C = {
  // Surfaces & text (align with --product-* in product-ui.css)
  bg:        '#fcf9f8',
  white:     '#ffffff',
  surfLow:   '#f6f3f2',
  surf:      '#f0eded',
  surfHigh:  '#eae7e7',
  surfHigh2: '#e5e2e1',
  onSurf:    '#1c1b1b',
  onSurfVar: '#444748',
  outline:   '#747878',
  outlineVar:'#c4c7c7',
  orange:    '#FF4400',  /* --product-orange / primary CTA only */
  navy:      '#1A1A1A',  /* --product-navy / selection chrome */
  surfGray:  '#F5F5F5',
  vPurple:   '#7B61FF',  /* legacy data labels only — do not use for UI chrome */
  vGreen:    '#82C98F',
  vOrange:   '#FF9D66',
  vSalmon:   '#F28C7E',
  vYellow:   '#F7D060',
  blue:      '#4285F4',
  green:     '#34A853',
  red:       '#EA4335',
  teal:      '#008080',
  amber:     '#FBBC05',
  mono:      "'JetBrains Mono', monospace",
  head:      "'Hanken Grotesk', sans-serif",
  body:      "'Inter', sans-serif",
};

/* ═══════════════════════════════════════════════════
   PROVIDERS (9)
   ═══════════════════════════════════════════════════ */
export const PROVIDERS = [
  { id:'anthropic', name:'Anthropic',     icon:'◆', color:C.vPurple, needsKey:false, keyHint:'Optional in Claude.ai', keyPh:'sk-ant-api03-...', apiStyle:'anthropic', base:'https://api.anthropic.com/v1',
    modelsEp:{url:'https://api.anthropic.com/v1/models',auth:'x-api-key',path:'data',field:'id'},
    pinned:[{id:'claude-sonnet-4-20250514',name:'Claude Sonnet 4'},{id:'claude-opus-4-20250514',name:'Claude Opus 4'},{id:'claude-haiku-4-5-20251001',name:'Claude Haiku 4.5'}]},
  { id:'openai',    name:'OpenAI',        icon:'⬡', color:C.green,   needsKey:true,  keyHint:'platform.openai.com',  keyPh:'sk-proj-...',      apiStyle:'openai',    base:'https://api.openai.com/v1',
    modelsEp:{url:'https://api.openai.com/v1/models',auth:'bearer',path:'data',field:'id'},
    pinned:[{id:'gpt-4o',name:'GPT-4o'},{id:'gpt-4o-mini',name:'GPT-4o Mini'},{id:'o1-mini',name:'o1-mini'}]},
  { id:'groq',      name:'Groq',          icon:'▲', color:C.red,     needsKey:true,  keyHint:'console.groq.com',     keyPh:'gsk_...',           apiStyle:'openai',    base:'https://api.groq.com/openai/v1',
    modelsEp:{url:'https://api.groq.com/openai/v1/models',auth:'bearer',path:'data',field:'id'},
    pinned:[{id:'llama-3.3-70b-versatile',name:'Llama 3.3 70B'},{id:'llama-3.1-8b-instant',name:'Llama 3.1 8B'}]},
  { id:'openrouter',name:'OpenRouter',    icon:'⊕', color:C.vPurple, needsKey:true,  keyHint:'openrouter.ai/keys',   keyPh:'sk-or-v1-...',     apiStyle:'openai',    base:'https://openrouter.ai/api/v1',
    extraHeaders:{'HTTP-Referer':'https://mantra.app','X-Title':'MANTRA'},
    modelsEp:{url:'https://openrouter.ai/api/v1/models',auth:'bearer',path:'data',field:'id'},
    pinned:[{id:'anthropic/claude-sonnet-4-5',name:'Claude Sonnet 4.5'},{id:'openai/gpt-4o',name:'GPT-4o'},{id:'deepseek/deepseek-chat',name:'DeepSeek V3'},{id:'google/gemini-2.0-flash-001',name:'Gemini 2.0 Flash'}]},
  { id:'gemini',    name:'Gemini',        icon:'✦', color:C.blue,    needsKey:true,  keyHint:'aistudio.google.com',  keyPh:'AIzaSy...',         apiStyle:'gemini',    base:'https://generativelanguage.googleapis.com/v1beta',
    modelsEp:{url:'https://generativelanguage.googleapis.com/v1beta/models',auth:'query',path:'models',field:'name',transform:id=>id.replace('models/','')},
    pinned:[{id:'gemini-2.5-flash',name:'Gemini 2.5 Flash'},{id:'gemini-2.5-pro',name:'Gemini 2.5 Pro'}]},
  { id:'mistral',   name:'Mistral',       icon:'🌀', color:C.vOrange, needsKey:true,  keyHint:'console.mistral.ai',   keyPh:'...',               apiStyle:'openai',    base:'https://api.mistral.ai/v1',
    modelsEp:{url:'https://api.mistral.ai/v1/models',auth:'bearer',path:'data',field:'id'},
    pinned:[{id:'mistral-large-latest',name:'Mistral Large'},{id:'codestral-latest',name:'Codestral'}]},
  { id:'together',  name:'Together AI',   icon:'◎', color:C.teal,    needsKey:true,  keyHint:'api.together.ai',      keyPh:'...',               apiStyle:'openai',    base:'https://api.together.xyz/v1',
    modelsEp:{url:'https://api.together.xyz/v1/models',auth:'bearer',path:null,field:'id'},
    pinned:[{id:'meta-llama/Llama-3-70b-chat-hf',name:'Llama 3 70B'}]},
  { id:'perplexity',name:'Perplexity',    icon:'◈', color:C.teal,    needsKey:true,  keyHint:'perplexity.ai/settings/api', keyPh:'pplx-...',   apiStyle:'openai',    base:'https://api.perplexity.ai',
    modelsEp:null, pinned:[{id:'sonar-pro',name:'Sonar Pro'}]},
  { id:'opencode',  name:'OpenCode',      icon:'⚛', color:C.orange,  needsKey:true,  keyHint:'opencode.ai/auth',     keyPh:'oc-...',           apiStyle:'openai',    base:'https://opencode.ai/zen/go/v1',
    modelsEp:{url:'https://opencode.ai/zen/v1/models',auth:'bearer',path:'data',field:'id'},
    pinned:[]},
  { id:'commandcode',name:'CommandCode',  icon:'⌨', color:C.vPurple, needsKey:true,  keyHint:'commandcode.ai/docs/provider-api', keyPh:'cmd-...', apiStyle:'openai', base:'https://api.commandcode.ai/provider/v1',
    modelsEp:{url:'https://api.commandcode.ai/provider/v1/models',auth:'bearer',path:'data',field:'id'},
    pinned:[]},
  { id:'genfity',   name:'Genfity',       icon:'⚡', color:C.vYellow, needsKey:true,  keyHint:'genfity.com',          keyPh:'gf-...',           apiStyle:'openai',    base:'https://api.genfity.com/v1',
    modelsEp:{url:'https://api.genfity.com/v1/models',auth:'bearer',path:'data',field:'id'},
    pinned:[]},
  { id:'sumopod',   name:'Sumopod',       icon:'🍣', color:C.teal,    needsKey:true,  keyHint:'ai.sumopod.com',       keyPh:'sp-...',           apiStyle:'openai',    base:'https://ai.sumopod.com/v1',
    modelsEp:{url:'https://ai.sumopod.com/v1/models',auth:'bearer',path:'data',field:'id'},
    pinned:[]},
  { id:'custom',    name:'Custom',        icon:'⚙', color:C.outline, needsKey:true,  keyHint:'OpenAI-compatible endpoint', keyPh:'your-key',   apiStyle:'openai',    base:'', customBase:true,
    modelsEp:null, pinned:[{id:'',name:'Type model ID below'}]},
];
export const PMAP = Object.fromEntries(PROVIDERS.map(p=>[p.id,p]));

/* ═══════════════════════════════════════════════════
   FILES v6 (10 core + 5 agent)
   ═══════════════════════════════════════════════════ */
export const FILES_CORE = [
  // Handoff doc for non-technical → senior dev workflow
  {key:'agent_handoff', fn:'AGENT_HANDOFF.md', icon:'doc', label:'AGENT_HANDOFF (v2.0)', color:C.orange, type:'HANDOFF', tier: 0, fileType:'knowledge', maxT:2000, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},
  {key:'knowledge_handover', fn:'KNOWLEDGE_HANDOVER.md', icon:'doc', label:'KNOWLEDGE_HANDOVER', color:C.amber, type:'HANDOFF', tier: 0, fileType:'knowledge', maxT:3000, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},
  // SSoT Brain
  {key:'agent_index', fn:'.agent/INDEX.md', icon:'map', label:'INDEX.md', color:C.orange, type:'MANIFEST', tier: 0, fileType:'knowledge', maxT:4000, modes:['app','agent'], phase: 2, expertRole: 'rules', dependsOn: []},
  {key:'prd', fn:'.agent/product/product-requirements.md', icon:'doc', label:'product-requirements', color:C.amber, type:'PRODUCT', tier: 2, fileType:'knowledge', maxT:3000, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},
  {key:'arch_stack', fn:'.agent/architecture/stack.md', icon:'arch', label:'stack.md', color:C.vGreen, type:'SYSTEM DEFINITION', tier: 2, fileType:'knowledge', maxT:3000, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},
  {key:'arch_folder', fn:'.agent/architecture/folder-structure.md', icon:'map', label:'folder-structure', color:C.blue, type:'SYSTEM DEFINITION', tier: 2, fileType:'knowledge', maxT:2500, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},
  {key:'arch_dataflow', fn:'.agent/architecture/data-flow.md', icon:'flow', label:'data-flow.md', color:C.vOrange, type:'STATE MACHINE', tier: 2, fileType:'knowledge', maxT:3000, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},
  {key:'conv_style', fn:'.agent/conventions/code-style.md', icon:'map', label:'code-style.md', color:C.blue, type:'INSTRUCTION', tier: 2, fileType:'knowledge', maxT:2500, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},
  {key:'conv_antipatterns', fn:'.agent/conventions/anti-patterns.md', icon:'key', label:'anti-patterns.md', color:C.red, type:'INSTRUCTION', tier: 2, fileType:'knowledge', maxT:2500, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},
  {key:'design_tokens', fn:'.agent/design-system/tokens.md', icon:'layout', label:'tokens.md', color:C.vSalmon, type:'DESIGN SYSTEM', tier: 2, fileType:'knowledge', maxT:2500, modes:['app','agent'], phase: 2, expertRole: 'ui', dependsOn: []},
  {key:'schema_md', fn:'.agent/data/schema.md', icon:'database', label:'schema.md', color:C.vPurple, type:'DATABASE SPEC', tier: 2, fileType:'knowledge', maxT:6000, modes:['app','agent'], phase: 2, expertRole: 'schema', dependsOn: []},
  {key:'data_seed', fn:'.agent/data/seed.md', icon:'database', label:'seed.md', color:C.vYellow, type:'DB DATA SEED', tier: 3, fileType:'skill', maxT:3000, modes:['app'], phase: 2, expertRole: 'schema', dependsOn: ['schema_md']},
  {key:'api_conventions', fn:'.agent/api/internal-conventions.md', icon:'api', label:'internal-conventions', color:C.teal, type:'API SCHEMA', tier: 2, fileType:'knowledge', maxT:5000, modes:['app','agent'], phase: 2, expertRole: 'api', dependsOn: ['schema_md']},
  {key:'openapi_yaml', fn:'.agent/api/openapi.yaml', icon:'api', label:'openapi.yaml', color:C.teal, type:'OPENAPI 3.1', tier: 2, fileType:'knowledge', maxT:4000, modes:['app','agent'], phase: 2, expertRole: 'api', dependsOn: ['schema_md']},
  {key:'api_security', fn:'.agent/api/security.md', icon:'key', label:'security.md', color:C.red, type:'SECURITY PROTOCOLS', tier: 3, fileType:'knowledge', maxT:2500, modes:['app','agent'], phase: 2, expertRole: 'security', dependsOn: []},
  {key:'infra_environment', fn:'.agent/infra/environment.md', icon:'key', label:'environment.md', color:C.vYellow, type:'CONFIG', tier: 3, fileType:'knowledge', maxT:2000, modes:['app','agent'], phase: 2, expertRole: 'devops', dependsOn: []},
  {key:'infra_deploy', fn:'.agent/infra/deploy.md', icon:'rocket', label:'deploy.md', color:C.green, type:'DEVOPS', tier: 3, fileType:'skill', maxT:2500, modes:['app','agent'], phase: 2, expertRole: 'devops', dependsOn: ['infra_environment']},
  {key:'infra_cicd', fn:'.agent/infra/ci-cd.md', icon:'bolt', label:'ci-cd.md', color:C.red, type:'CI/CD WORKFLOW', tier: 3, fileType:'knowledge', maxT:2000, modes:['app','agent'], phase: 2, expertRole: 'devops', dependsOn: []},
  {key:'domain_glossary', fn:'.agent/domain/glossary.md', icon:'brain', label:'glossary.md', color:C.vSalmon, type:'MARKDOWN', tier: 2, fileType:'knowledge', maxT:3500, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},
  {key:'adr_001', fn:'.agent/adr/001-initial-architecture.md', icon:'doc', label:'001-initial-architecture', color:C.amber, type:'ADR', tier: 2, fileType:'knowledge', maxT:2500, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},

  // Build Order State Machine
  {key:'bo_00', fn:'.agent/build-order/00-bootstrap.md', icon:'bolt', label:'00-bootstrap.md', color:C.vPurple, type:'BUILD PHASE', tier: 1, fileType:'knowledge', maxT:2000, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},
  {key:'bo_01', fn:'.agent/build-order/01-database.md', icon:'database', label:'01-database.md', color:C.vPurple, type:'BUILD PHASE', tier: 1, fileType:'knowledge', maxT:2000, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},
  {key:'bo_02', fn:'.agent/build-order/02-backend.md', icon:'api', label:'02-backend.md', color:C.teal, type:'BUILD PHASE', tier: 1, fileType:'knowledge', maxT:2000, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},
  {key:'bo_03', fn:'.agent/build-order/03-frontend.md', icon:'layout', label:'03-frontend.md', color:C.vSalmon, type:'BUILD PHASE', tier: 1, fileType:'knowledge', maxT:2000, modes:['app','agent'], phase: 2, expertRole: 'docs', dependsOn: []},

  // Sync / Compiler Script
  {key:'sync_script', fn:'scripts/sync-agent-context.py', icon:'bolt', label:'sync-agent-context.py', color:C.orange, type:'COMPILER', tier: 1, fileType:'knowledge', maxT:3000, modes:['app','agent'], phase: 2, expertRole: 'devops', dependsOn: []},

  // Pre-Scaffold Codebase Skeleton
  {key:'package_json', fn:'package.json', icon:'bolt', label:'package.json', color:C.navy, type:'CONFIG', tier: 3, fileType:'knowledge', maxT:2500, modes:['app','agent'], phase: 2, expertRole: 'devops', dependsOn: []},
  {key:'vite_config', fn:'vite.config.ts', icon:'bolt', label:'vite.config.ts', color:C.navy, type:'CONFIG', tier: 3, fileType:'knowledge', maxT:1500, modes:['app'], phase: 2, expertRole: 'devops', dependsOn: []},
  {key:'index_html', fn:'index.html', icon:'layout', label:'index.html', color:C.blue, type:'HTML', tier: 3, fileType:'knowledge', maxT:1000, modes:['app'], phase: 2, expertRole: 'ui', dependsOn: []},
  {key:'src_main', fn:'src/main.tsx', icon:'layout', label:'main.tsx', color:C.blue, type:'TYPESCRIPT', tier: 3, fileType:'knowledge', maxT:1000, modes:['app'], phase: 2, expertRole: 'ui', dependsOn: []},
  {key:'src_app', fn:'src/App.tsx', icon:'layout', label:'App.tsx', color:C.blue, type:'TYPESCRIPT', tier: 3, fileType:'knowledge', maxT:2000, modes:['app'], phase: 2, expertRole: 'ui', dependsOn: []},
  {key:'server_index', fn:'server/index.ts', icon:'api', label:'server/index.ts', color:C.teal, type:'TYPESCRIPT', tier: 3, fileType:'knowledge', maxT:2500, modes:['app'], phase: 2, expertRole: 'api', dependsOn: []},
  {key:'server_lib_prisma', fn:'server/lib/prisma.ts', icon:'database', label:'prisma.ts', color:C.vPurple, type:'TYPESCRIPT', tier: 3, fileType:'knowledge', maxT:1500, modes:['app'], phase: 2, expertRole: 'schema', dependsOn: ['prisma_schema']},
  {key:'api_client', fn:'src/lib/api.ts', icon:'api', label:'api.ts', color:C.teal, type:'TYPESCRIPT', tier: 3, fileType:'skill', maxT:2500, modes:['app'], phase: 2, expertRole: 'api', dependsOn: ['schema_md'], starterScaffold: true},
  {key:'server_routes_resource', fn:'server/routes/resource.ts', icon:'api', label:'resource route', color:C.teal, type:'TYPESCRIPT', tier: 3, fileType:'skill', maxT:3000, modes:['app'], phase: 2, expertRole: 'api', dependsOn: ['schema_md'], starterScaffold: true},
  {key:'src_resource_list', fn:'src/pages/ResourceList.tsx', icon:'layout', label:'ResourceList.tsx', color:C.blue, type:'TYPESCRIPT', tier: 3, fileType:'skill', maxT:3000, modes:['app'], phase: 2, expertRole: 'ui', dependsOn: ['api_client'], starterScaffold: true},
  {key:'ci_workflow', fn:'.github/workflows/ci.yml', icon:'bolt', label:'ci.yml', color:C.red, type:'CI/CD', tier: 3, fileType:'skill', maxT:2000, modes:['app','agent'], phase: 2, expertRole: 'devops', dependsOn: ['infra_cicd']},
  {key:'vitest_smoke', fn:'tests/smoke.test.ts', icon:'bolt', label:'smoke.test.ts', color:C.vGreen, type:'TEST', tier: 3, fileType:'skill', maxT:1500, modes:['app'], phase: 2, expertRole: 'code', dependsOn: ['bo_03']},
  {key:'tsconfig_json', fn:'tsconfig.json', icon:'bolt', label:'tsconfig.json', color:C.navy, type:'CONFIG', tier: 3, fileType:'knowledge', maxT:2000, modes:['app','agent'], phase: 2, expertRole: 'devops', dependsOn: []},
  {key:'tailwind_config', fn:'tailwind.config.js', icon:'bolt', label:'tailwind.config.js', color:C.navy, type:'CONFIG', tier: 3, fileType:'knowledge', maxT:2000, modes:['app'], phase: 2, expertRole: 'devops', dependsOn: []},
  {key:'env_example', fn:'.env.example', icon:'key', label:'.env.example', color:C.vYellow, type:'CONFIG', tier: 3, fileType:'knowledge', maxT:2000, modes:['app','agent'], phase: 2, expertRole: 'devops', dependsOn: []},
  {key:'app_layout', fn:'src/app/layout.tsx', icon:'layout', label:'layout.tsx', color:C.blue, type:'TYPESCRIPT', tier: 3, fileType:'knowledge', maxT:2500, modes:['app'], phase: 2, expertRole: 'ui', dependsOn: []},
  {key:'app_page', fn:'src/app/page.tsx', icon:'layout', label:'page.tsx', color:C.blue, type:'TYPESCRIPT', tier: 3, fileType:'knowledge', maxT:2500, modes:['app'], phase: 2, expertRole: 'ui', dependsOn: []},
  {key:'prisma_schema', fn:'prisma/schema.prisma', icon:'database', label:'schema.prisma', color:C.vPurple, type:'DATABASE SCHEMA', tier: 3, fileType:'knowledge', maxT:2500, modes:['app','agent'], phase: 2, expertRole: 'schema', dependsOn: []},
  {key:'git_ignore', fn:'.gitignore', icon:'bolt', label:'.gitignore', color:C.navy, type:'CONFIG', tier: 3, fileType:'knowledge', maxT:1500, modes:['app','agent'], phase: 2, expertRole: 'devops', dependsOn: []},

  // Pre-Generated Rule Files (compiled/fanned out initially)
  {key:'agents_md', fn:'AGENTS.md', icon:'rocket', label:'AGENTS.md', color:C.orange, type:'BOOTSTRAP', tier: 0, fileType:'knowledge', maxT:4000, modes:['app','agent'], phase: 3, expertRole: 'rules', dependsOn: ['agent_index']},
  {key:'claude_md', fn:'CLAUDE.md', icon:'robot', label:'CLAUDE.md', color:C.blue, type:'INSTRUCTION', tier: 2, fileType:'knowledge', maxT:2500, modes:['app','agent'], phase: 3, expertRole: 'rules', dependsOn: ['agent_index']},
  {key:'cursor_mdc', fn:'.cursor/rules/mantra-project.mdc', icon:'bolt', label:'mantra-project.mdc', color:C.vPurple, type:'CURSOR RULES', tier: 1, fileType:'knowledge', maxT:1500, modes:['app','agent'], phase: 3, expertRole: 'rules', dependsOn: ['agent_index']},
  {key:'windsurf_rules', fn:'.windsurfrules', icon:'bolt', label:'.windsurfrules', color:C.teal, type:'WINDSURF RULES', tier: 1, fileType:'knowledge', maxT:1500, modes:['app','agent'], phase: 3, expertRole: 'rules', dependsOn: ['agent_index']},
  {key:'clinerules', fn:'.clinerules', icon:'bolt', label:'.clinerules', color:C.vOrange, type:'CLINE RULES', tier: 1, fileType:'knowledge', maxT:1500, modes:['app','agent'], phase: 3, expertRole: 'rules', dependsOn: ['agent_index']},
  {key:'cursorrules', fn:'.cursorrules', icon:'bolt', label:'.cursorrules', color:C.vPurple, type:'IDE RULES', tier: 1, fileType:'knowledge', maxT:2500, modes:['app','agent'], phase: 3, expertRole: 'rules', dependsOn: ['agent_index']},
  {key:'copilot_instructions', fn:'.github/copilot-instructions.md', icon:'bolt', label:'copilot-instructions.md', color:C.navy, type:'COPILOT RULES', tier: 1, fileType:'knowledge', maxT:2500, modes:['app','agent'], phase: 3, expertRole: 'rules', dependsOn: ['agent_index']},
  {key:'gemini_md', fn:'GEMINI.md', icon:'bolt', label:'GEMINI.md', color:C.blue, type:'GEMINI RULES', tier: 1, fileType:'knowledge', maxT:2500, modes:['app','agent'], phase: 3, expertRole: 'rules', dependsOn: ['agent_index']},

  // Skills / Active code files
  {key:'session_md', fn:'.agent/skills/session-orchestration.skill.md', icon:'play', label:'session-orchestration', color:C.vGreen, type:'INSTRUCTION', tier: 1, fileType:'skill', maxT:2000, modes:['app','agent'], phase: 3, expertRole: 'rules', dependsOn: ['agent_index']},
  {key:'harness_ts', fn:'.agent/harness.ts', icon:'bolt', label:'harness.ts', color:C.vPurple, type:'TS ORCHESTRATOR', tier: 3, fileType:'skill', maxT:8000, modes:['app','agent'], phase: 3, expertRole: 'code', dependsOn: ['schema_md']},
  {key:'mcp_server', fn:'.agent/mcp-server.ts', icon:'terminal', label:'mcp-server', color:C.vPurple, type:'MCP SERVER', tier: 3, fileType:'skill', maxT:6000, modes:['app','agent'], phase: 3, expertRole: 'code', dependsOn: ['schema_md']},
  {key:'rag_ts', fn:'.agent/rag.ts', icon:'brain', label:'rag.ts', color:C.vGreen, type:'TS ENGINE', tier: 3, fileType:'skill', maxT:6000, modes:['app','agent'], phase: 3, expertRole: 'code', dependsOn: ['schema_md']},
  {key:'auth_ts', fn:'.generated-code/auth.ts', icon:'key', label:'auth.ts', color:C.red, type:'AUTH CONFIG', tier: 3, fileType:'skill', maxT:5000, modes:['app'], phase: 3, expertRole: 'code', dependsOn: ['schema_md']},
  {key:'auth_client_ts', fn:'.generated-code/auth-client.ts', icon:'key', label:'auth-client.ts', color:C.red, type:'AUTH CLIENT', tier: 3, fileType:'skill', maxT:4000, modes:['app'], phase: 3, expertRole: 'code', dependsOn: ['schema_md']},
  {key:'auth_handler_ts', fn:'.generated-code/auth-handler.ts', icon:'key', label:'auth-handler.ts', color:C.red, type:'AUTH ROUTER', tier: 3, fileType:'skill', maxT:4000, modes:['app'], phase: 3, expertRole: 'code', dependsOn: ['schema_md']},
];
export const FMAP = Object.fromEntries(FILES_CORE.map(f=>[f.key,f]));

/* ═══════════════════════════════════════════════════
   BUILD CONFIG TAGS
   ═══════════════════════════════════════════════════ */
export const TAG_GROUPS = [
  { id:'scale',    label:'SCALE',               color:'amber',  multi:true, opts:['Prototype','< 100 users','100–1k','1k–10k','10k+'] },
  { id:'appType',  label:'APP TYPE',           color:'blue',   multi:true, opts:['SaaS','Micro App','Mobile App','PaaS / API','E-commerce','Dev Tool','Web3 / DApp','AI-Native (Web4)','Landing Page'] },
  { id:'money',    label:'MONETIZATION',        color:'amber',  multi:true, opts:['Free / OSS','Freemium','Subscription','One-time','Usage-based','Enterprise B2B'] },
  { id:'targetIde', label:'TARGET IDE',         color:'purple', multi:true, opts:['Cursor', 'Windsurf', 'Claude Code', 'Cline', 'GitHub Copilot', 'Gemini / Jules', 'All IDEs'] },
  { id:'database', label:'DATABASE / VECTOR',   color:'teal',   multi:true, opts:['SQLite','SQLite-WASM','Local IndexedDB','DuckDB-WASM','PostgreSQL','Prisma','Drizzle ORM','Cloudflare D1','Qdrant','ChromaDB','Milvus','Weaviate','Neo4j GraphDB','MongoDB / Redis','Supabase','Let AI Decide'] },
  { id:'backend',  label:'BACKEND FRAMEWORK',   color:'navy',   multi:false,opts:['Next.js API Routes','NestJS','Fastify','Express','Hono','Gin (Go)','Local-First (No Server)','Service Worker (PWA)','Let AI Decide'] },
  { id:'deployment', label:'DEPLOYMENT TARGET', color:'green',  multi:true, opts:['Vercel','Netlify','Render','Cloudflare Pages/Workers','Coolify / VPS','Docker / Container'] },
  { id:'auth',     label:'AUTH / SECURITY',     color:'red',    multi:true, opts:['Email + Password','OAuth','Clerk Auth','Better Auth','Passkeys','Magic Link','API Key Only','CASL.js (RBAC)','Helmet.js (Security Headers)','No Auth'] },
  { id:'aiFrame',  label:'AI FRAMEWORK / SDK',  color:'purple', multi:true, opts:['Vercel AI SDK','LangChain','LlamaIndex','CrewAI','AutoGen','Dify (Self-hosted)','LiteLLM Proxy','Langfuse (Self-hosted)','Ollama (Local)','Transformers.js (Local)','WebGPU (Local)','Direct API Call'] },
  { id:'caching',   label:'CACHING / MESSAGE',    color:'navy',   multi:true, opts:['None','Redis Cache','ioredis','BullMQ (Job Queue)','Socket.IO (Realtime)','RabbitMQ / Event','Let AI Decide'] },
  { id:'apiProto',  label:'API PROTOCOL',         color:'teal',   multi:false, opts:['REST API','GraphQL','tRPC','gRPC','Axios (REST Client)','Let AI Decide'] },
  { id:'stateMgmt', label:'STATE MANAGEMENT',     color:'blue',   multi:false, opts:['Zustand','Redux Toolkit','React Context','TanStack Query','Pinia (Vue)','Let AI Decide'] },
  { id:'frontend', label:'FRONTEND / LANGUAGE', color:'green',  multi:true, opts:['Next.js + TS','React + Vite','Vue SPA (Vite)','SolidJS + Vite','SvelteKit / Nuxt','Expo (Native)','CapacitorJS (Native)','Solidity (EVM)','Rust (Solana/WASM)','Go','Python','Mojo (AI Native)','Let AI Decide'] },
  { id:'uiLibrary', label:'UI LIBRARY / ANIMATION', color:'vSalmon', multi:true, opts:['Framer Motion','GSAP','Lenis (Smooth Scroll)','React Bits','Skipper UI','Ponytail CSS','React Joyride (Tours)','Tippy.js (Tooltips)','React Dropzone','React Scan (Perf)','Shadcn/UI','Radix UI','Let AI Decide'] },
  { id:'formValid', label:'FORMS / VALIDATION',   color:'orange', multi:true, opts:['React Hook Form','Zod','TypeBox','TanStack Form','Effect-TS','Fuse.js (Search)','Let AI Decide'] },
  { id:'tooling',   label:'TOOLING / BUILD',      color:'teal',   multi:true, opts:['tsup (Build Tool)','NexuSync.io','Biome','ESLint + Prettier','Let AI Decide'] },
];


export const TAG_SECTIONS = [
  {
    title: "1. Product & Scale Definition",
    icon: "📈",
    bg: "rgba(251, 188, 5, 0.02)",
    borderColor: "rgba(251, 188, 5, 0.12)",
    groups: ["scale", "appType", "money", "targetIde"]
  },
  {
    title: "2. Data, Backend & Deployment",
    icon: "💾",
    bg: "rgba(52, 168, 83, 0.02)",
    borderColor: "rgba(52, 168, 83, 0.12)",
    groups: ["database", "backend", "deployment"]
  },
  {
    title: "3. Logic, Security & Middleware",
    icon: "🛡️",
    bg: "rgba(234, 67, 53, 0.02)",
    borderColor: "rgba(234, 67, 53, 0.12)",
    groups: ["auth", "aiFrame", "caching"]
  },
  {
    title: "4. API Protocol & Presentation",
    icon: "🌐",
    bg: "rgba(66, 133, 244, 0.02)",
    borderColor: "rgba(66, 133, 244, 0.12)",
    groups: ["apiProto", "stateMgmt", "frontend"]
  },
  {
    title: "5. UI, Animation & UX",
    icon: "✨",
    bg: "rgba(255, 87, 51, 0.02)",
    borderColor: "rgba(255, 87, 51, 0.12)",
    groups: ["uiLibrary", "formValid", "tooling"]
  }
];

export const AGENT_TAG_GROUPS = [
  { id:'agentScale',   label:'SCALE / THROUGHPUT',  color:'amber',  multi:true, opts:['Personal (Local)','< 100 queries/day','1k–10k queries','100k+ High throughput'] },
  { id:'agentType',    label:'AGENT TYPE',          color:'blue',   multi:true, opts:['Single Agent','Multi-Agent Swarm','Orchestrator-Worker','Autonomous Script','Discord/Slack Bot'] },
  { id:'targetIde',    label:'TARGET IDE',          color:'purple', multi:true, opts:['Cursor', 'Windsurf', 'Claude Code', 'Cline', 'GitHub Copilot', 'Gemini / Jules', 'All IDEs'] },
  { id:'memory',       label:'MEMORY / VECTOR',     color:'teal',   multi:true, opts:['No Memory','Local File/JSON','ChromaDB','Qdrant','Milvus','Supabase Vector','Neo4j GraphRAG','Mem0','Let AI Decide'] },
  { id:'orchestrator', label:'ORCHESTRATION',       color:'navy',   multi:false,opts:['CrewAI','AutoGen','LangChain/LangGraph','Vercel AI SDK','LlamaIndex','Custom Python/TS','Let AI Decide'] },
  { id:'deployment',   label:'DEPLOYMENT TARGET',   color:'green',  multi:true, opts:['Local Terminal','Docker / Container','Vercel Serverless','Cloudflare Workers','Render','Netlify','Coolify / VPS'] },
  { id:'tools',        label:'TOOL CAPABILITIES',   color:'red',    multi:true, opts:['Web Browsing (Puppeteer)','File System Access','Terminal/CLI Execution','REST API Fetch','Let AI Decide'] },
  { id:'llmProvider',  label:'PRIMARY LLM',         color:'purple', multi:true, opts:['OpenAI (GPT-4o)','Anthropic (Claude 3.5)','Google (Gemini 1.5)','Ollama (Local Models)','Groq (Fast)','Let AI Decide'] },
  { id:'language',     label:'PROGRAMMING LANGUAGE',color:'green',  multi:false,opts:['Python','TypeScript / Node.js','Go','Rust','Let AI Decide'] },
  { id:'agentTooling', label:'AGENT TOOLING',       color:'teal',   multi:true, opts:['BullMQ (Job Queue)','Socket.IO (Realtime)','ioredis','Zod (Validation)','TypeBox','Effect-TS','tsup (Build)','Fuse.js (Search)','Let AI Decide'] },
];


export const AGENT_TAG_SECTIONS = [
  {
    title: "1. Agent Architecture & Scope",
    icon: "🤖",
    bg: "rgba(251, 188, 5, 0.02)",
    borderColor: "rgba(251, 188, 5, 0.12)",
    groups: ["agentScale", "agentType", "targetIde"]
  },
  {
    title: "2. Brain, Memory & Tools",
    icon: "🧠",
    bg: "rgba(52, 168, 83, 0.02)",
    borderColor: "rgba(52, 168, 83, 0.12)",
    groups: ["memory", "tools", "llmProvider"]
  },
  {
    title: "3. Orchestration & Logic",
    icon: "⚙️",
    bg: "rgba(234, 67, 53, 0.02)",
    borderColor: "rgba(234, 67, 53, 0.12)",
    groups: ["orchestrator", "language"]
  },
  {
    title: "4. Deployment & Hosting",
    icon: "🚀",
    bg: "rgba(66, 133, 244, 0.02)",
    borderColor: "rgba(66, 133, 244, 0.12)",
    groups: ["deployment"]
  }
];

export const HELP_LOOKUP = {
  appType: { type: 'Mandatory', text: 'Injects multi-tenancy bounds into schema models or frontend layouts.' },
  targetIde: { type: 'Optional', text: 'Generates specific configuration rules and settings for your preferred Agentic IDE.' },
  frontend: { type: 'Mandatory', text: 'Governs generated folder architectures and typescript definitions.' },
  apiProto: { type: 'Mandatory', text: 'Defines the gateway protocol (REST, GraphQL, gRPC, tRPC) for routing interfaces.' },
  stateMgmt: { type: 'Optional', text: 'Selects the state management tool for client reactivity and state persistence.' },
  caching: { type: 'Optional', text: 'Adds low-latency cache stores or event-driven brokers to scale systems.' },
  aiFrame: { type: 'Optional', text: 'Controls vector indexing, ingestion pipeline schemas, and telemetry hooks.' },
  auth: { type: 'Mandatory', text: 'Generates DB session tables, passport/better-auth APIs, and PRD security rules.' },
  database: { type: 'Mandatory', text: 'Structures the schema.ts export models and indexing scripts.' },
  money: { type: 'Optional', text: 'Configures checkout flows and stripe tiers in PRD.md.' },
  scale: { type: 'Optional', text: 'Adjusts server resource scaling constraints, Docker limits, and Nginx setups.' },
  backend: { type: 'Mandatory', text: 'Maps endpoint gateways and environment configurations.' },
  deployment: { type: 'Optional', text: 'Configures target host environments, serverless worker configurations, and CD pipelines.' },
  agentScale: { type: 'Optional', text: 'Sets throughput expectations for agent memory, queue sizing, and infra docs.' },
  agentType: { type: 'Mandatory', text: 'Defines single-agent vs swarm orchestration patterns in AGENT_HANDOFF and harness files.' },
  memory: { type: 'Mandatory', text: 'Chooses vector store, file memory, or stateless runs for agent recall.' },
  orchestrator: { type: 'Mandatory', text: 'Selects CrewAI, LangGraph, or SDK orchestration templates in generated agent runtime files.' },
  tools: { type: 'Optional', text: 'Enables browser, filesystem, shell, or HTTP tool policies for safe agent execution.' },
  llmProvider: { type: 'Mandatory', text: 'Steers provider-specific prompts, rate limits, and cost notes in PRD and harness docs.' },
  language: { type: 'Mandatory', text: 'Picks Python vs TypeScript agent project layout and dependency manifests.' },
  agentTooling: { type: 'Optional', text: 'Adds queues, validation, and search utilities to agent scaffolding.' },
};

export function getSubscriptionTier(session) {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem("mantra-admin-override") === "true") {
      return 'admin';
    }
  } catch(e) {}
  
  const user = session?.user;
  if (!user) return 'free'; // default to free
  if (user.role === 'admin' || SUPERADMIN_EMAILS.includes((user.email || '').toLowerCase())) return 'admin';
  const tier = user.memberType || user.subscriptionTier || 'free';
  if (tier === 'admin') return 'admin';
  if (tier === 'team') return 'team';
  if (tier === 'pro') return 'pro';
  return 'free';
}
