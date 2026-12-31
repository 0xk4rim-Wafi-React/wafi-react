# WAFI README — Image Generation Prompts Only
# ============================================
# Copy-paste each block directly into Midjourney / DALL-E 3 / Flux / Stable Diffusion XL
# All prompts inherit global constraints: flat 2.5D isometric, 1.5px stroke, 8px grid, 24px safe padding,
# transparent background, SVG vector output, no hardcoded hex (CSS variables only), WCAG AA contrast.
# Blue↔Green gradient ONLY on purple-team assets (#6, #7). Excluded: "Blue Teaming" logo (do not generate).
#
# Palette reference (for prompting only — final SVG uses CSS variables):
# BLUE:  #0B1D3A → #143C6E → #1E5F9E → #2A8FD6 → #3BB5E6
# GREEN: #052E16 → #0A4D1E → #0F6B26 → #14A832 → #22D44A
#
# Aspect ratios: --ar 16:10 | --ar 4:3 | --ar 1:1 | --ar 1200:630 (social)
# Quality flags: --style raw --quality 2 --stylize 150 (Midjourney) / equivalent for others
#
# ============================================

# 1. hero-banner.svg
Professional isometric SOC illustration, modern security operations center, curved ultrawide monitors showing real-time threat graphs, MITRE ATT&CK wallboard, server racks with fiber cables, analysts collaborating, clean flat 2.5D style, 1.5px stroke, 8px grid, 24px safe padding, blue gradient background (deep to vibrant), transparent background, SVG vector, no text except "WAFI" centered bottom in Space Grotesk --ar 16:10 --style raw --quality 2 --stylize 150

# 2. architecture-overview.svg
C4 level 2 architecture diagram, containers: API Gateway, Auth Service, Worker Pool, PostgreSQL, Redis, Kafka, NGINX, externals: GitHub Actions, AWS/GCP, Adversary, curved arrows: blue=legit traffic, green=attack paths, purple=purple team, legend integrated, flat 2.5D, 1.5px stroke, 8px grid, 24px padding, blue nodes/green arrows, transparent BG, SVG --ar 4:3 --style raw --quality 2

# 3. threat-model.svg
STRIDE x MITRE matrix visualization, 6 columns (Spoofing, Tampering, Repudiation, Info Disclosure, DoS, Elevation), rows=system components, cells: threat icon (sword), control icon (shield), residual (both), 24px icons, 8px grid, flat 2.5D, green threats/blue controls, transparent BG, SVG --ar 4:3 --style raw --quality 2

# 4. red-team-flow.svg
Cyber kill chain horizontal flow, 7 hexagonal nodes: Recon, Weaponization, Delivery, Exploitation, Installation, C2, Actions on Objective, curved fluid arrows, distinct icons per phase (magnifying glass, package, email, explosion, bug, satellite, target), green gradient left-to-right, labels vertical under nodes, 8px grid, 24px padding, flat 2.5D, transparent BG, SVG --ar 16:10 --style raw --quality 2

# 5. blue-team-detection.svg
Mirror of red-team-flow: 7 phases Collect, Enrich, Detect, Triage, Investigate, Respond, Recover, same geometry, blue gradient, icons: inbox, flask, alarm, clipboard, magnifier, gear, check, flat 2.5D, transparent BG, SVG --ar 16:10 --style raw --quality 2

# 6. purple-team-loop.svg
Concentric rings Purple Team loop, center "Shared Intel", ring1 Red TTPs (green), ring2 Blue Detections (blue), ring3 Purple Emulation/Validation/Hardening (blue-green radial gradient center to edge), bidirectional arrows, sector icons, 1:1 square, 8px grid, flat 2.5D, transparent BG, SVG --ar 1:1 --style raw --quality 2

# 7. mitre-mapping.svg
MITRE ATT&CK Enterprise matrix, tactics as columns, techniques as rows, cells: green check=covered, yellow warn=partial, red cross=gap, filter tabs Red/Blue/Purple top, legend, 8px grid, flat 2.5D, blue structure/green tech, transparent BG, SVG --ar 4:3 --style raw --quality 2

# 8. ci-cd-pipeline.svg
Secure CI/CD pipeline horizontal: Code → Build → SAST → Container Scan → DAST → Deploy Staging → E2E → Canary → Prod, green shield gates at security stages, pass/fail badges, flat 2.5D, blue infra/green gates, 8px grid, 24px padding, transparent BG, SVG --ar 16:10 --style raw --quality 2

# 9. observability-stack.svg
4 pillars: Metrics (Prometheus), Logs (Loki), Traces (Tempo), Profiles (Pyroscope) → Central (Grafana) → Alerting (PagerDuty/Slack) → On-call, dotted flows, flat 2.5D, blue telemetry/green alerting, transparent BG, SVG --ar 4:3 --style raw --quality 2

# 10. secrets-management.svg
HashiCorp Vault center (lock icon), auto-rotation (green circular arrow), sidecar injection (blue arrow), audit log (blue eye), break-glass (subtle red hammer), 1:1, flat 2.5D, blue vault/green rotation, transparent BG, SVG --ar 1:1 --style raw --quality 2

# 11. incident-response.svg
Vertical IR timeline 6 phases: Preparation, Detection, Containment, Eradication, Recovery, Lessons Learned, each: icon, 3 bullets max, owner, SLA, dotted connectors, flat 2.5D, blue process/green action, transparent BG, SVG --ar 16:10 --style raw --quality 2

# 12. compliance-framework.svg
Mindmap: center "WAFI Compliance", branches: ISO 27001, SOC 2, NIS2, GDPR, PCI-DSS, FedRAMP, leaves=mapped controls, color-coded families, flat 2.5D, blue structure/green evidence, transparent BG, SVG --ar 4:3 --style raw --quality 2

# 13. developer-workflow.svg
Secure SDLC loop: Plan → Code → Review → Test → Secure → Deploy → Monitor → Learn, badges: Policy as Code, Shift Left, GitOps, flat 2.5D, blue dev/green security, transparent BG, SVG --ar 16:10 --style raw --quality 2

# 14. metrics-dashboard.svg
4 KPI cards: MTTR (timer), MTTD (search), Coverage (shield), Risk Score (chart down), sparklines, trend arrows, color thresholds, flat 2.5D, blue quantitative/green qualitative, transparent BG, SVG --ar 4:3 --style raw --quality 2

# 15. contributors-graph.svg
Force-directed graph: nodes=contributors (size=commits), edges=co-reviews, colors=role (Red/Blue/Purple/Core), legend, radial time gradient (blue to green), 1:1, flat 2.5D, transparent BG, SVG --ar 1:1 --style raw --quality 2

# 16. roadmap-timeline.svg
Quarterly timeline: Now/Next/Later, milestones: release(target), hardening(shield), red team(sword), research(flask), docs(book), version tags, flat 2.5D, blue now/green future, transparent BG, SVG --ar 16:10 --style raw --quality 2

# 17. faq-illustration.svg
Professional undraw-style: developer with question bubble, open docs, laptop, checklist, friendly but corporate, flat 2.5D, light blue/green accent, transparent BG, SVG --ar 4:3 --style raw --quality 2

# 18. license-badge.svg
Shields.io style badge: "MIT License" or "Apache-2.0", JetBrains Mono, 4px radius, flat, blue neutral, transparent BG, SVG --ar 1:1 --style raw --quality 2

# 19. social-preview.png (RASTER ONLY)
Hero banner cropped to 1200x630, "WAFI — Red/Blue/Purple Team Platform" centered, Blue Teaming logo placed top-right (provided separately), transparent BG → export PNG only --ar 1200:630 --style raw --quality 2

# ============================================
# END — 19 prompts, ready to generate
# ============================================