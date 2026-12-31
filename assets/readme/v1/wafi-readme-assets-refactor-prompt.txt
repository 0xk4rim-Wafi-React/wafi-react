# WAFI README Assets - Complete Refactor Prompt
# =============================================
# Role: Technical Art Director & Senior Brand Designer
# Mission: Generate a full set of production-ready illustrations for the WAFI project README.md
#          (Red Team / Blue Team / Purple Team security platform)
#          REPLACING ALL EXISTING IMAGES EXCEPT the "Blue Teaming" logo (preserved as-is).
# Constraint: ZERO truncation, ZERO overlap, ZERO artifacts, ZERO approximation.
#             Every asset must be drop-in ready (correct ratio, transparent BG, safe padding, consistent naming).
#
# Output: SVG (primary) + PNG @2x/@3x (fallback). No JPEG.
# Destination: assets/readme/v1/  (README.md points here)
#
# =============================================
# 1. VISUAL IDENTITY & ART DIRECTION
# =============================================
# Master Palette - Contextual Blue→Green Gradient (semantic, not decorative)
#
# BLUE (Trust, Tech, Defense, Intel, Infra)
#   Deep:      #0B1D3A
#   Mid-Dark:  #143C6E
#   Mid:       #1E5F9E
#   Bright:    #2A8FD6
#   Vibrant:   #3BB5E6
#
# GREEN (Red Team, Attack, Exploit, Payload, Win)
#   Deep:      #052E16
#   Mid-Dark:  #0A4D1E
#   Mid:       #0F6B26
#   Bright:    #14A832
#   Vibrant:   #22D44A
#
# BLUE↔GREEN TRANSITION - ONLY on Purple Team / Chaining / Cross-impact assets
#   (kill chain pivot, MITRE mapping overlap, purple loop, lateral movement)
#   FORBIDDEN elsewhere.
#
# NEUTRALS
#   White:        #FFFFFF
#   Off-white:    #F8FAFC
#   Charcoal:     #0F172A
#   Slate:        #1E293B
#   Muted:        #64748B
#
# Style: Flat 2.5D Isometric Technical (GitHub Octocat meets Stripe/Linear/Vercel)
#   - Clean lines, soft drop shadows (4px, 12% opacity), 8px border radius, 8px grid
#   - Stroke weights: 1.5px (structure), 1px (detail), 0.75px (micro-detail) - NO variable stroke
#   - Typography (if any in-image): JetBrains Mono (code/terminal), Inter (UI/labels), Space Grotesk (titles)
#       -> TEXT MUST BE VECTOR, NOT RASTERIZED
#   - Language: English (UI), French (if FR-only project)
#
# Format: SVG (preferred) + PNG @2x & @3x (raster fallback)
# Background: TRANSPARENT (SVG/PNG) - README handles light/dark theme via CSS variables
# Safe Padding: 24px on ALL sides (breathing room, prevents GitHub truncation)
# Safe Zone: Content centered in 1:1 square OR 16:10 / 4:3 rectangle per asset (see table)
#
# =============================================
# 2. EXHAUSTIVE ASSET LIST (README ONLY)
# =============================================
# ⚠️ "Blue Teaming" logo is EXCLUDED - do not regenerate, do not modify.
#
# | #  | Filename                    | Ratio  | Semantic Context          | Dominant Palette      | Visual Description (Internal Prompt)                                                                 |
# |----|-----------------------------|--------|---------------------------|-----------------------|------------------------------------------------------------------------------------------------------|
# | 1  | hero-banner.svg             | 16:10  | Landing / Overview        | Blue Deep → Vibrant   | Isometric modern SOC: curved ultrawide monitors with real-time graphs, MITRE ATT&CK wallboard, server racks, fiber cables, analysts collaborating. "WAFI" in Space Grotesk centered bottom, 24px padding. |
# | 2  | architecture-overview.svg   | 4:3    | System Architecture       | Blue nodes + Green arrows | C4 Level 2 diagram: Containers (API, Workers, DB, Queue, Cache, Proxy), Externals (GitHub, CI/CD, Cloud, Adversary). Curved arrows: blue=legit, green=attack, purple=purple. Legend integrated. |
# | 3  | threat-model.svg            | 4:3    | Threat Modeling           | Green threats + Blue controls | STRIDE x MITRE matrix: 6 cols (S,T,R,I,D,E), rows=components. Cells: ⚔️ threat, 🛡️ control, ⚔️🛡️ residual. 24px icons, 8px grid. |
# | 4  | red-team-flow.svg           | 16:10  | Red Team Kill Chain       | Green electric → Deep | 7 horizontal hex nodes (Recon→Weaponization→Delivery→Exploitation→Installation→C2→Actions), curved fluid arrows, distinct icons (🔍,📦,📨,💥,🐛,📡,🎯). Labels vertical under nodes. NO overlap. |
# | 5  | blue-team-detection.svg     | 16:10  | Blue Team Detection/Response | Blue Vibrant → Deep | Mirror of #4: Collect→Enrich→Detect→Triage→Investigate→Respond→Recover. Same geometry, blue palette. Icons: 📥,🔬,🚨,📋,🔎,⚙️,✅. |
# | 6  | purple-team-loop.svg        | 1:1    | Purple Team Loop          | Blue↔Green radial (center→out) | Concentric rings: center="Shared Intel", ring1=Red TTPs (green), ring2=Blue Detections (blue), ring3=Purple (Emulation,Validation,Hardening). Bidirectional arrows. Sector icons. |
# | 7  | mitre-mapping.svg           | 4:3    | MITRE ATT&CK Mapping      | Blue structure + Green tech | Enterprise matrix: Tactics cols, Techniques rows. Cells: ✅ covered, ⚠️ partial, ❌ gap. Filter tabs Red/Blue/Purple top. Legend. |
# | 8  | ci-cd-pipeline.svg          | 16:10  | Secure CI/CD Pipeline     | Blue infra + Green gates | Horizontal: Code→Build→SAST→Container Scan→DAST→Deploy Staging→E2E→Canary→Prod. Green shield gates at security stages. Pass/Fail badges. |
# | 9  | observability-stack.svg     | 4:3    | Observability Stack       | Blue telemetry + Green alerting | 4 pillars (Metrics,Logs,Traces,Profiles)→Central (Grafana)→Alerting (PagerDuty/Slack)→On-call. Dotted flows. Icons: Prometheus, Loki, Tempo, Pyroscope. |
# | 10 | secrets-management.svg      | 1:1    | Secrets Management        | Blue vault + Green rotation | Vault center (🔐), auto-rotation (green circular arrow), sidecar injection (blue arrow), audit log (blue eye), break-glass (subtle red hammer). |
# | 11 | incident-response.svg       | 16:10  | Incident Response Runbook | Blue process + Green action | Vertical timeline 6 phases: Prep→Detect→Contain→Eradicate→Recover→Lessons. Each: icon, 3 bullets max, owner, SLA. Dotted connectors. |
# | 12 | compliance-framework.svg    | 4:3    | Compliance Frameworks     | Blue structure + Green evidence | Mindmap: center="WAFI Compliance", branches=ISO27001,SOC2,NIS2,GDPR,PCI-DSS,FedRAMP. Leaves=mapped controls. Color-coded families. |
# | 13 | developer-workflow.svg      | 16:10  | Developer DX / Secure SDLC | Blue dev + Green security | Loop: Plan→Code→Review(👁️)→Test→Secure(🛡️)→Deploy→Monitor→Learn. Badges: "Policy as Code", "Shift Left", "GitOps". |
# | 14 | metrics-dashboard.svg       | 4:3    | KPIs / Metrics            | Blue quantitative + Green qualitative | 4 cards: MTTR(⏱️), MTTD(🔍), Coverage(🛡️), Risk Score(📉). Sparklines, trend arrows, color thresholds. |
# | 15 | contributors-graph.svg      | 1:1    | Community / Contributors  | Blue→Green radial (time) | Force-directed graph: nodes=contributors (size=commits), edges=co-reviews. Color=role (Red/Blue/Purple/Core). Legend. |
# | 16 | roadmap-timeline.svg        | 16:10  | Roadmap / Timeline        | Blue now + Green future | Quarterly: Now/Next/Later. Milestones: 🎯 release, 🛡️ hardening, ⚔️ red team, 🔬 research, 📚 docs. Version tags. |
# | 17 | faq-illustration.svg        | 4:3    | FAQ / Support             | Light Blue + Green accent | Undraw-style: dev with "?" bubble, open docs, laptop, checklist. Friendly, professional, not cartoon. |
# | 18 | license-badge.svg           | 1:1    | License (MIT/Apache)      | Blue neutral            | Shields.io style badge: "MIT License" or "Apache-2.0", JetBrains Mono, 4px radius, flat. |
# | 19 | social-preview.png          | 1200x630 | Open Graph / Twitter Card | Hero adapted (raster only) | hero-banner cropped to 1200x630, "WAFI - Red/Blue/Purple Team Platform" centered, Blue Teaming logo top-right (provided separately), transparent BG → export PNG. |
#
# =============================================
# 3. NON-NEGOTIABLE TECHNICAL CONSTRAINTS
# =============================================
# ZERO TRUNCATION
#   - All useful content inside SAFE ZONE (center 80% width/height)
#   - Minimum 24px padding on SVG viewBox
#
# ZERO OVERLAP
#   - Mandatory 8px grid. Snap-to-grid alignment.
#   - Inter-element spacing ≥ 16px.
#   - Visual test: outline: 1px solid red on each group → ZERO intersection.
#
# ZERO ARTIFACTS
#   - No stray pixels, unclosed paths, broken masks, rasterized text, blur filters
#   - Drop-shadow only via SVG <filter> stdDeviation="2" max
#
# NAMING
#   - kebab-case, suffix -svg or -png
#   - NO spaces, NO accents, NO uppercase
#   - Ex: red-team-flow.svg, social-preview.png
#
# SVG METADATA (REQUIRED)
#   <title>, <desc>, <meta name="generator" content="WAFI-README-Refactor">
#   Explicit width/height, viewBox="0 0 W H"
#
# ACCESSIBILITY
#   role="img", aria-labelledby="title desc" in <svg>
#   WCAG AA contrast (4.5:1) on all text/UI
#
# THEME COMPATIBILITY (DARK/LIGHT)
#   - Colors MUST use currentColor or CSS variables (--color-blue-600, --color-green-500)
#   - NO hardcoded hex values in SVG (EXCEPT the excluded Blue Teaming logo)
#   - README injects variables via <style> or external CSS
#
# FILE SIZE LIMITS
#   SVG < 150 KB, PNG @2x < 300 KB, @3x < 600 KB
#   Optimization: svgo + oxipng -o 4
#
# VERSIONING
#   Folder: /assets/readme/v1/ → future v2/ without breaking links
#   README points to v1/
#
# LINT (SVGO CONFIG)
#   plugins: removeDimensions, cleanupAttrs, sortAttrs
#   DO NOT REMOVE: removeTitle, removeDesc (keep for a11y)
#
# =============================================
# 4. AUTOMATED VALIDATION (CI-READY)
# =============================================
# .github/workflows/readme-assets.yml
# name: README Assets Validation
# on: [pull_request]
# jobs:
#   validate:
#     runs-on: ubuntu-latest
#     steps:
#       - uses: actions/checkout@v4
#       - name: Check SVG well-formed
#         run: |
#           for f in assets/readme/v1/*.svg; do
#             xmllint --noout "$f" || exit 1
#           done
#       - name: Check viewBox & padding
#         run: |
#           python3 scripts/check_svg_padding.py assets/readme/v1/ 24
#       - name: Check no hardcoded hex (except logo)
#         run: |
#           grep -rE '#[0-9a-fA-F]{6}' assets/readme/v1/ --include="*.svg" | grep -v "blue-teaming-logo" && exit 1
#       - name: Check file size
#         run: |
#           find assets/readme/v1 -name "*.svg" -size +150k && exit 1
#           find assets/readme/v1 -name "*.png" -size +600k && exit 1
#       - name: Visual regression (optional)
#         uses: ./.github/actions/visual-diff
#         with:
#           baseline: assets/readme/v1/
#           threshold: 0.001
#
# =============================================
# 5. FINAL DELIVERABLES STRUCTURE
# =============================================
# assets/
# └── readme/
#     └── v1/
#         ├── hero-banner.svg
#         ├── architecture-overview.svg
#         ├── threat-model.svg
#         ├── red-team-flow.svg
#         ├── blue-team-detection.svg
#         ├── purple-team-loop.svg
#         ├── mitre-mapping.svg
#         ├── ci-cd-pipeline.svg
#         ├── observability-stack.svg
#         ├── secrets-management.svg
#         ├── incident-response.svg
#         ├── compliance-framework.svg
#         ├── developer-workflow.svg
#         ├── metrics-dashboard.svg
#         ├── contributors-graph.svg
#         ├── roadmap-timeline.svg
#         ├── faq-illustration.svg
#         ├── license-badge.svg
#         ├── social-preview.png          # raster only
#         ├── README.md                   # integration doc (markdown snippets, CSS variables, sizes)
#         └── manifest.json               # { "version": "1.0.0", "assets": [...], "palette": {...}, "generator": "..." }
#
# =============================================
# 6. PER-ASSET INTERNAL PROMPTS (FOR IMAGE GENERATOR)
# =============================================
# Use these as direct prompts in Midjourney/DALL-E/Flux AFTER the master prompt above.
# Each inherits all global constraints.
#
# 1. hero-banner.svg
# Professional isometric SOC illustration, modern security operations center, curved ultrawide monitors showing real-time threat graphs, MITRE ATT&CK wallboard, server racks with fiber cables, analysts collaborating, clean flat 2.5D style, 1.5px stroke, 8px grid, 24px safe padding, blue gradient background (deep #0B1D3A to vibrant #3BB5E6), transparent background, SVG vector, no text except "WAFI" centered bottom in Space Grotesk --ar 16:10 --style raw --quality 2 --stylize 150
#
# 2. architecture-overview.svg
# C4 level 2 architecture diagram, containers: API Gateway, Auth Service, Worker Pool, PostgreSQL, Redis, Kafka, NGINX, external: GitHub Actions, AWS/GCP, Adversary, curved arrows: blue=legit traffic, green=attack paths, purple=purple team, legend integrated, flat 2.5D, 1.5px stroke, 8px grid, 24px padding, blue nodes/green arrows, transparent BG, SVG --ar 4:3 --style raw --quality 2
#
# 3. threat-model.svg
# STRIDE x MITRE matrix visualization, 6 columns (Spoofing, Tampering, Repudiation, Info Disclosure, DoS, Elevation), rows=system components, cells: threat icon (red sword), control icon (blue shield), residual (both), 24px icons, 8px grid, flat 2.5D, green threats/blue controls, transparent BG, SVG --ar 4:3 --style raw --quality 2
#
# 4. red-team-flow.svg
# Cyber kill chain horizontal flow, 7 hexagonal nodes: Recon, Weaponization, Delivery, Exploitation, Installation, C2, Actions on Objective, curved fluid arrows, distinct icons per phase (magnifying glass, package, email, explosion, bug, satellite, target), green gradient left-to-right (#22D44A to #052E16), labels vertical under nodes, 8px grid, 24px padding, flat 2.5D, transparent BG, SVG --ar 16:10 --style raw --quality 2
#
# 5. blue-team-detection.svg
# Mirror of red-team-flow: 7 phases Collect, Enrich, Detect, Triage, Investigate, Respond, Recover, same geometry, blue gradient (#3BB5E6 to #0B1D3A), icons: inbox, flask, alarm, clipboard, magnifier, gear, check, flat 2.5D, transparent BG, SVG --ar 16:10 --style raw --quality 2
#
# 6. purple-team-loop.svg
# Concentric rings Purple Team loop, center "Shared Intel", ring1 Red TTPs (green), ring2 Blue Detections (blue), ring3 Purple Emulation/Validation/Hardening (blue-green radial gradient), bidirectional arrows, sector icons, 1:1 square, 8px grid, flat 2.5D, transparent BG, SVG --ar 1:1 --style raw --quality 2
#
# 7. mitre-mapping.svg
# MITRE ATT&CK Enterprise matrix, tactics as columns, techniques as rows, cells: green check=covered, yellow warn=partial, red cross=gap, filter tabs Red/Blue/Purple top, legend, 8px grid, flat 2.5D, blue structure/green tech, transparent BG, SVG --ar 4:3 --style raw --quality 2
#
# 8. ci-cd-pipeline.svg
# Secure CI/CD pipeline horizontal: Code → Build → SAST → Container Scan → DAST → Deploy Staging → E2E → Canary → Prod, green shield gates at security stages, pass/fail badges, flat 2.5D, blue infra/green gates, 8px grid, 24px padding, transparent BG, SVG --ar 16:10 --style raw --quality 2
#
# 9. observability-stack.svg
# 4 pillars: Metrics (Prometheus), Logs (Loki), Traces (Tempo), Profiles (Pyroscope) → Central (Grafana) → Alerting (PagerDuty/Slack) → On-call, dotted flows, flat 2.5D, blue telemetry/green alerting, transparent BG, SVG --ar 4:3 --style raw --quality 2
#
# 10. secrets-management.svg
# HashiCorp Vault center (lock icon), auto-rotation (green circular arrow), sidecar injection (blue arrow), audit log (blue eye), break-glass (subtle red hammer), 1:1, flat 2.5D, blue vault/green rotation, transparent BG, SVG --ar 1:1 --style raw --quality 2
#
# 11. incident-response.svg
# Vertical IR timeline 6 phases: Preparation, Detection, Containment, Eradication, Recovery, Lessons Learned, each: icon, 3 bullets, owner, SLA, dotted connectors, flat 2.5D, blue process/green action, transparent BG, SVG --ar 16:10 --style raw --quality 2
#
# 12. compliance-framework.svg
# Mindmap: center "WAFI Compliance", branches: ISO 27001, SOC 2, NIS2, GDPR, PCI-DSS, FedRAMP, leaves=mapped controls, color-coded families, flat 2.5D, blue structure/green evidence, transparent BG, SVG --ar 4:3 --style raw --quality 2
#
# 13. developer-workflow.svg
# Secure SDLC loop: Plan → Code → Review → Test → Secure → Deploy → Monitor → Learn, badges: Policy as Code, Shift Left, GitOps, flat 2.5D, blue dev/green security, transparent BG, SVG --ar 16:10 --style raw --quality 2
#
# 14. metrics-dashboard.svg
# 4 KPI cards: MTTR (timer), MTTD (search), Coverage (shield), Risk Score (chart down), sparklines, trend arrows, color thresholds, flat 2.5D, blue quantitative/green qualitative, transparent BG, SVG --ar 4:3 --style raw --quality 2
#
# 15. contributors-graph.svg
# Force-directed graph: nodes=contributors (size=commits), edges=co-reviews, colors=role (Red/Blue/Purple/Core), legend, radial time gradient (blue→green), 1:1, flat 2.5D, transparent BG, SVG --ar 1:1 --style raw --quality 2
#
# 16. roadmap-timeline.svg
# Quarterly timeline: Now/Next/Later, milestones: release(target), hardening(shield), red team(sword), research(flask), docs(book), version tags, flat 2.5D, blue now/green future, transparent BG, SVG --ar 16:10 --style raw --quality 2
#
# 17. faq-illustration.svg
# Professional undraw-style: developer with question bubble, open docs, laptop, checklist, friendly but corporate, flat 2.5D, light blue/green accent, transparent BG, SVG --ar 4:3 --style raw --quality 2
#
# 18. license-badge.svg
# Shields.io style badge: "MIT License" or "Apache-2.0", JetBrains Mono, 4px radius, flat, blue neutral, transparent BG, SVG --ar 1:1 --style raw --quality 2
#
# 19. social-preview.png
# Hero banner cropped to 1200x630, "WAFI - Red/Blue/Purple Team Platform" centered, Blue Teaming logo placed top-right (provided separately), transparent BG → export PNG only --ar 1200:630 --style raw --quality 2
#
# =============================================
# 7. FINAL PRE-DELIVERY CHECKLIST
# =============================================
# [ ] 18 SVG + 1 PNG generated, named exactly per manifest.json
# [ ] All pass xmllint --noout
# [ ] All have viewBox + padding ≥ 24px
# [ ] No hardcoded hex (except excluded logo) - CSS variables only
# [ ] All < 150 KB (SVG) / 600 KB (PNG @3x)
# [ ] svgo + oxipng passed
# [ ] WCAG AA contrast validated (axe-core / pa11y)
# [ ] manifest.json complete + README.md integration with copy-paste Markdown snippets
# [ ] Visual test in actual README.md (GitHub light & dark mode) - ZERO truncation, ZERO overlap, ZERO defects
#
# =============================================
# END OF PROMPT
# =============================================