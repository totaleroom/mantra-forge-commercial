# Implementation Plan - Phase 5: Web-Native Security, Recovery & Visual Sandboxing

> **Status (June 2026): Implemented.** The Phase 5 components below (TOTP admin recovery, resizable workspace panes, sandboxed iframe preview, timeline tree, context-aware chatbot with RTK/Caveman, Lusion WebGL engine) have shipped — see `task.md` for the completed checklist.
>
> **Later workstreams (not covered by this plan) are documented elsewhere:**
> - **Engine quality Phases 0-3** (persona prompt split, validator scoring, agent-grounding MCP tools, stack-aware Prisma/Drizzle + Better/Clerk/No-Auth scaffolding) → `ARCHITECTURE.md` §11, `ROADMAP.md`.
> - **Concurrency & scaling** (pluggable `rateLimiter` / `sessionCache` / `writeQueue` / `semaphore`, WAL + `busy_timeout=5000`, `connection_limit=8`, per-user MCP semaphore, `/api/admin/concurrency` observability) → `ARCHITECTURE.md` §10, `AGENTS.md` / `CLAUDE.md` "Concurrency & Scaling".
>
> This file is retained as a historical plan record.

This plan details the implementation of **Phase 5: Web-Native Security, Recovery & Visual Sandboxing**. It integrates Google OAuth/Passkey configurations, a TOTP (Google Authenticator) emergency override API, a CLI-based local session generator, a highly premium resizable multi-pane workspace layout (File Tree, Code Editor, Sandbox Preview, and Chatbot Panel) with narrow margins, an animated prompt timeline tree, and an interactive context-aware chatbot panel.

It also integrates token-saving features inspired by the **decolua/9router** repository, specifically an **RTK-inspired Token Saver** (lossless context compression) and **Caveman Prompts** (concise output generator).

---

## Technical Concept: How the Chatbot Panel is Built

To create an assistant panel similar to VS Code, Cursor, or Gemini, the architecture uses four main pillars:
1. **Dynamic Split-Pane Flex Layout**: Renders a vertical resizer bar (a thin 2px-4px splitter line) between panels. Clicking and dragging the resizer updates panel width values in the React state (`fileTreeWidth`, `chatbotWidth`, `previewWidth`), which are applied as inline styles. To prevent lag during drag events, standard `pointer-events: none` overlays are applied to iframes and editors.
2. **Workspace Context Injection**: When the user submits a message, the client automatically grabs the currently active file's metadata (`activeFile`), the active branch (`activeBranch`), and its raw text content (`draftContent` or `content`). This payload is injected into the LLM API request as system context (e.g., *“You are an AI assistant. Below is the file the user is currently editing: [filename] \`\`\`[content]\`\`\`”*).
3. **Markdown Rendering with Embedded Actions**: The chat thread parses incoming markdown text on-the-fly. Code blocks are rendered with custom controls:
   - **Copy to Clipboard**
   - **Apply Patch**: Instantly overwrites the active editor buffer with the code block.
4. **SSE (Server-Sent Events) Stream Handler**: Fetches response completions from `/api/chatbot/query` using Honos' stream helper or the provider's SSE stream directly, updating the assistant message bubble progressively in real-time.

---

## Technical Concept: RTK Token Saver & Caveman Prompts

Inspired by our breakdown of the `decolua/9router` repository, we will implement:
1. **RTK Token Saver (Lossless Context Compression)**:
   - When files are passed to the chatbot as prompt context, RTK filters automatically analyze the file format (e.g. git diffs, build output, line-numbered code dumps, duplicate logs) and apply lossless compression.
   - For example, consecutive repeating log lines are collapsed (`... 14 duplicate lines`), middle lines of deep stack traces are cropped, and unified diff hunks are truncated to stay within token budgets.
   - This achieves **20-40% savings in input tokens**, improving generation latency and lowering SaaS API costs.
2. **Caveman Conciseness Mode**:
   - A setting that injects terse rules into system messages to instruct the LLM to skip pleasantries ("Sure, I can help you with that") and articles, producing telegraphic, technical code answers. This significantly saves output tokens and speeds up completions.

---

## User Review Required

> [!IMPORTANT]
> **Authentication, Recovery, & Resizable Workspace Layout**:
> 1. General users authenticate using Google OAuth/Passkeys. Superadmin fallbacks utilize TOTP (offline time-based 6-digit codes) and direct server CLI session overrides.
> 2. The `ResultView` workspace layout will be upgraded to support **resizable split-pane panels** (File Tree, Editor, Preview, and Chatbot) with narrow margins.
> 3. The **Chatbot Support** is moved from a floating widget into a **fully integrated sidebar panel on the right side** of the workspace, similar to an IDE's AI assistant panel. It will automatically fetch the active file and its content to answer context-aware questions using the configured LLM API provider.
> 4. We will add a side-by-side **resizable Preview Pane** that renders HTML mockups or markdown previews in a sandboxed iframe.
> 5. **Token Saving Options**: Toggle controls for **RTK Token Saver** and **Caveman Mode** will be built directly into the chatbot input area.
> 6. **Lusion Audiovisual Engine**: We will add a WebGL 3D backdrop featuring a floating, morphing refractive glass core, GSAP scroll triggered camera pans, particle drifts, and mechanical UI sound feedback.

## Open Questions

> [!IMPORTANT]
> **Audiovisual UX Configuration**:
> 1. Should we add a persistent **sound mute/unmute toggle** directly in the top header navbar to let users turn off the chime/hum feedback easily?
> 2. For performance scaling, should we include a **"Low Performance Mode" toggle** that turns off the WebGL canvas, replacing it with a static canvas gradient, for users on low-spec devices?

---

## Proposed Changes

### Component 1: Admin Recovery System (CLI & TOTP API)

We will build the database session override scripts and the TOTP verification handlers.

#### [NEW] [admin-session.ts](file:///c:/Users/RamadhYu/Documents/Yura/Experimental/vibecoding/projects/scripts/admin-session.ts)
* Command-line utility to generate a secure superadmin session directly inside the database.
* Accepts `--email` argument.
* Queries the User table for the matching email, creates a new session in the Session table, and prints a direct login URL containing the session token.

#### [MODIFY] [server/index.ts](file:///c:/Users/RamadhYu/Documents/Yura/Experimental/vibecoding/projects/server/index.ts)
* Configure a secure TOTP secret seed in environment variables (e.g., `ADMIN_TOTP_SECRET`).
* Add a POST `/api/admin/verify-totp` route:
  - Accepts `{ email, code }` in the request body.
  - Verifies the 6-digit `code` against the `ADMIN_TOTP_SECRET` using a standard TOTP verification window (allowing ±30s clock drift).
  - If valid, generates a new user session and writes a secure HttpOnly cookie to log in the superadmin immediately.
* Configure Google OAuth credentials in the Better-Auth configuration blocks.

---

### Component 2: Frontend Admin Override Gateway

We will add a hidden override portal in the React application.

#### [MODIFY] [AIContextForge.jsx](file:///c:/Users/RamadhYu/Documents/Yura/Experimental/vibecoding/projects/src/AIContextForge.jsx)
* Add a secret route/view state for `/admin-override` or a keyboard shortcut trigger (e.g., `Ctrl+Shift+A`).
* Displays a minimal, secure form asking for:
  - Superadmin Email
  - 6-digit Authenticator Code (TOTP)
* Submits credentials to `/api/admin/verify-totp`. Upon success, sets the active user session and redirects to the workspace dashboard.

---

### Component 3: Resizable Panel Columns in ResultView

We will convert the main body layout into resizable panes with custom drag handlers.

#### [MODIFY] [AIContextForge.jsx](file:///c:/Users/RamadhYu/Documents/Yura/Experimental/vibecoding/projects/src/AIContextForge.jsx)
* State variables:
  - `fileTreeWidth` (default: 240px, range: 150px - 450px)
  - `previewWidth` (default: 400px, range: 250px - 700px)
  - `chatbotWidth` (default: 360px, range: 250px - 600px)
  - `showPreview` (default: false)
  - `showChatbot` (default: true)
* Custom Split Pane drag handlers:
  - Implement resizing on mousedown of the left resizer bar (between file tree and editor).
  - Implement resizing on mousedown of the middle-right resizer bar (between editor and preview).
  - Implement resizing on mousedown of the right resizer bar (between preview/editor and chatbot).
  - Listen for mousemove and mouseup on `document` during active drag to calculate widths.
* Add split pane style overrides:
  - Flat narrow margins, custom resize handles with highlight color `C.vPurple` on hover/active drag.

---

### Component 4: Sandboxed Local Iframe Preview Panel

We will implement visual validation for generated files.

#### [MODIFY] [AIContextForge.jsx](file:///c:/Users/RamadhYu/Documents/Yura/Experimental/vibecoding/projects/src/AIContextForge.jsx)
* Inside `ResultView`, convert the tabbed Preview into a resizable column:
  - Toggled via a top bar button "Preview Pane".
  - If the active generated file has an HTML extension (e.g. `.html` mockup) or Markdown (`.md`), render it inside a secure `<iframe>` component.
  - Iframe attributes: `sandbox="allow-scripts"` and `srcDoc` loaded dynamically from the generated file content.
  - Provides a beautiful local sandbox view of layout configurations and templates.

---

### Component 5: Animated Prompt Timeline Tree

We will build an interactive visual timeline to trace generated prompt history.

#### [MODIFY] [AIContextForge.jsx](file:///c:/Users/RamadhYu/Documents/Yura/Experimental/vibecoding/projects/src/AIContextForge.jsx)
* Create a `TimelineTree` component inside `ResultView`'s branch history:
  - Renders a clean vertical tree structure using SVG nodes.
  - Each node represents a prompt generation commit/revision.
  - Displays name, time, and active branch.
  - Clicking on a historical node lets you instantly load and compare files from that revision branch.

---

### Component 6: Context-Aware Chatbot Panel (with RTK & Caveman Options)

We will build an interactive assistant panel on the right side of the workspace.

#### [NEW] [rtk.js](file:///c:/Users/RamadhYu/Documents/Yura/Experimental/vibecoding/projects/src/lib/rtk.js)
* Implement light client-side RTK filters:
  - `gitDiff`: Compacts unified diff line additions/deletions.
  - `dedupLog`: Deduplicates consecutive warning/compilation lines and caps log lengths.
  - `smartTruncate`: Truncates large plain text dumps safely with a notice header.
  - `compressContext(text)`: Auto-detects patterns and compresses the content.

#### [MODIFY] [AIContextForge.jsx](file:///c:/Users/RamadhYu/Documents/Yura/Experimental/vibecoding/projects/src/AIContextForge.jsx)
* Add chatbot sidebar toggle button in the top bar.
* When toggled, renders a sidebar column on the right side of the workspace:
  - Displays messages in a chat interface (User vs Assistant) with markdown rendering.
  - Injects current active file name and file content as background context for user queries.
  - If **RTK Token Saver** is checked, filters the context contents to save prompt tokens before calling the LLM.
  - If **Caveman Mode** is checked, appends conciseness directives (Lite/Full/Ultra) to system instructions.
  - Adds quick actions like "Apply Code Patch" or "Copy Code".
  - Handles chat state and input field with automatic focus.
  - Integrated with `callAI` to invoke the configured provider model.

---

## Verification Plan

### Automated Tests
* Verify frontend and backend build compilation:
  ```bash
  npm run build
  ```

### Manual Verification
1. **Google OAuth & Passkey Check**: Confirm registration/login flows work for general users.
2. **TOTP Verification**: Go to the `/admin-override` view. Enter the admin email and the 6-digit code from Google Authenticator. Confirm the workspace unlocks.
3. **CLI Session Generator**: Shut down all network authentication. Run the CLI tool: `npx tsx scripts/admin-session.ts --email=admin@example.com`. Copy the generated URL into the browser, and verify it successfully logs you in.
4. **Resizable Columns**: Open the workspace. Drag the file tree border to the right and left, verify that it resizes smoothly within limits.
5. **Chatbot Panel & RTK / Caveman Toggles**: Toggle the Chatbot assistant in the top bar. Verify it slides out on the right. Ask it to "explain this code", check if it returns accurate code explanations based on the active file. Toggle **RTK Token Saver** and **Caveman Mode** and check if output becomes terse and input tokens are compressed. Drag its left border to verify it resizes smoothly.
6. **Iframe Preview**: Generate an HTML asset, click the "Preview" tab, and verify it renders inside the sandboxed iframe.
7. **Timeline Tree**: Switch between different generated branches. Verify the SVG timeline tree renders correctly and allows historical file lookups.

---

## Component 7: Lusion-Inspired Audiovisual WebGL & Three.js/GSAP Engine

We will build a high-fidelity visual and auditory system that mimics the premium interactive feel of [Lusion](https://lusion.co/). This component introduces a central interactive 3D WebGL background, scroll-driven camera movements, drifting particles, and high-fidelity navigation sound design.

### New Package Dependencies
We will install the following peer-reviewed visualization packages:
* `three` (WebGL 3D graphics rendering engine)
* `gsap` (GreenSock Animation Platform for scroll-linked orchestrations and smooth micro-animations)

### Architectural Design

```mermaid
graph TD
    A[MantraLanding / Workspace] --> B[LusionVisualEngine]
    B --> C[Three.js Canvas Container]
    B --> D[Web Audio Manager]
    C --> C1[Refractive Glass Core - Custom Transmission Shader]
    C --> C2[Drifting Particles - THREE.Points]
    C --> C3[GSAP ScrollTrigger Timeline]
    D --> D1[Mechanical Chimes & Low-pass sweeps]
```

---

### File Modifications

#### [NEW] [LusionVisualEngine.jsx](file:///c:/Users/RamadhYu/Documents/Yura/Experimental/vibecoding/projects/src/components/LusionVisualEngine.jsx)
This component encapsulates the WebGL context, audio synth, and scroll triggers.
* **Three.js Scene Setup**:
  - Sets up `THREE.WebGLRenderer`, `THREE.PerspectiveCamera`, and a standard post-processing pipeline.
  - Implements a floating 3D molten glass/chrome core in the center using `THREE.MeshPhysicalMaterial` (with `transmission: 1.0`, `roughness: 0.15`, `thickness: 2.0`, `ior: 1.5`, and custom noise displacement vertex shaders).
  - Displacement noise is updated per frame using a simplex or perlin noise algorithm in the vertex shader, causing the sphere to morph fluidly.
* **Ambient Particle Drift**:
  - Creates a `THREE.BufferGeometry` containing 500-1000 randomized points.
  - Animates the coordinates over time to simulate a light, floating cosmic drift.
  - Accelerates drift velocity and adds turbulence when generation state changes (e.g. `isGenerating = true`).
* **GSAP ScrollTrigger Linkage**:
  - Registers `gsap` and `ScrollTrigger`.
  - Configures a timeline that pans/rotates the Three.js camera and morphs the core's noise intensity based on the user's scroll depth across landing page selectors (`#hero`, `#how-it-works`, `#pricing`).
* **Web Audio Navigation Synth**:
  - Instantiates an `AudioContext` only after user interaction.
  - Provides a lightweight synthesizer module that plays high-fidelity auditory feedback (sine/triangle oscillators with custom envelope filters) for navigation events:
    - *Hover chimes*: Fast frequency sweeps.
    - *Compile hums*: Continuous low-frequency oscillator (LFO) with low-pass filters that pulse during document generation.
    - *Completion bells*: Crisp high-frequency resonant chime.

#### [MODIFY] [MantraLanding.jsx](file:///c:/Users/RamadhYu/Documents/Yura/Experimental/vibecoding/projects/src/MantraLanding.jsx)
* Import and mount `<LusionVisualEngine page="landing" />` as a fixed, fullscreen background layer (`z-index: 0`).
* Add semantic section element IDs (`#hero`, `#how-it-works`, `#pricing`) to hook into GSAP ScrollTrigger boundaries.
* Add navigation audio sound triggers `onMouseEnter` / `onClick` to landing page navbar items, CTA buttons, and pricing selectors.
* Ensure all content columns use glassmorphism CSS (`backdrop-filter: blur(12px)`) with transparent overlays to let the background WebGL core shine through.

#### [MODIFY] [AIContextForge.jsx](file:///c:/Users/RamadhYu/Documents/Yura/Experimental/vibecoding/projects/src/AIContextForge.jsx)
* Import and mount `<LusionVisualEngine page="app" isGenerating={isGenerating} />` in the main workspace view.
* When document generations start, pass `isGenerating={true}` to transition the 3D core into a rapid-spinning, high-velocity particle drift state and play the compile audio hum.
* Trigger completion chimes when files finish writing to the client workspace.

---

## Verification Plan

### Automated Tests
* Verify frontend and backend build compilation:
  ```bash
  npm run build
  ```

### Manual Verification
1. **WebGL Canvas Check**: Launch the app, navigate to the landing page, and check that a floating, morphing 3D glass/chrome sphere renders fluidly without freezing the browser thread.
2. **GSAP ScrollTrigger Verification**: Scroll down the landing page. Verify that the camera rotates, moves closer, or pans around the 3D core as you pass different sections.
3. **Particle Acceleration**: Click the "Generate" button. Confirm that the particles surrounding the glass core speed up and drift turbulently.
4. **Web Audio Check**: Enable audio. Hover over navigation links and pricing cards to verify smooth auditory sweep sounds. Verify a soft hum plays during generation and a clear bell chime sounds on completion.
5. **Responsive Performance**: Test on multiple screen sizes and verify frame rate stays above 45fps on standard desktop systems.

