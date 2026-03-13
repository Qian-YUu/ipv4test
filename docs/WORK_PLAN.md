# Subnet Calculator Web - Work Plan (SOP)

Goal: Build a small web app that takes an IPv4 address plus either a CIDR prefix length or a subnet mask, and outputs:
- Subnet mask (dotted decimal)
- "Network name" (assume: network address / network ID)
- Broadcast address
- IP network range (network -> broadcast)
- Usable IP range (first host -> last host)

Assumptions (can adjust later):
- IPv4 only.
- Input can be either:
  - `IP + /prefix` (example: `192.168.1.10` + `24`)
  - `IP + subnet mask` (example: `192.168.1.10` + `255.255.255.0`)
- For `/31` and `/32`, "usable IP range" is special:
  - `/32`: only one IP; usable range equals the single IP.
  - `/31`: point-to-point; both IPs are usable (RFC 3021 behavior).
- No external copyrighted assets; UI can reference the "Kochikame / police box" vibe via colors, layout, and copywriting.

Deliverables:
- `index.html`, `style.css`, `app.js`
- A single-page UI with inputs, validation, and output panels
- A few built-in example buttons for quick testing

## SOP Checklist (Progress)

### 1) Project Setup
- [ ] Create/confirm file layout: `index.html`, `style.css`, `app.js`, `docs/WORK_PLAN.md`
- [ ] Decide: where to host/run (file-open, local server, or static hosting)
- [ ] Define supported inputs:
  - [ ] Accept whitespace and leading zeros policy
  - [ ] Accept `/prefix` with or without leading slash
  - [ ] Accept mask with dots only (no hex)

### 2) UI Spec (Kochikame-style vibe)
- [ ] Pick a visual direction: "retro manga police station notice board"
- [ ] Define CSS variables: background, ink, accent, warning, panel
- [ ] Layout:
  - [ ] Header with title + tagline in playful tone
  - [ ] Input card: IP, prefix OR mask, auto-detect toggle
  - [ ] Output grid: mask, network ID, broadcast, ranges
  - [ ] Copy/Share button (optional): copy results as text
- [ ] Accessibility:
  - [ ] Keyboard-friendly controls
  - [ ] Color contrast check for key text

### 3) Calculation Engine (app.js)
- [ ] Parse IPv4 string to 32-bit integer
- [ ] Parse CIDR prefix to mask
- [ ] Parse dotted mask to 32-bit integer
- [ ] Validate mask is contiguous (e.g. 255.255.0.255 is invalid)
- [ ] Compute:
  - [ ] Network address = `ip & mask`
  - [ ] Broadcast = `network | ~mask`
  - [ ] Network range: `network` -> `broadcast`
  - [ ] Usable range:
    - [ ] If prefix <= 30: `network+1` -> `broadcast-1`
    - [ ] If prefix == 31: `network` -> `broadcast`
    - [ ] If prefix == 32: `ip` -> `ip`
- [ ] Produce user-friendly errors (Chinese)

### 4) Rendering + Interaction (app.js)
- [ ] Two input modes:
  - [ ] "CIDR" mode (prefix)
  - [ ] "Mask" mode (subnet mask)
- [ ] Auto-calc on input (debounced)
- [ ] "Example" buttons to fill inputs
- [ ] Output formatting:
  - [ ] Show network ID as "網段名稱" (network address)
  - [ ] Show broadcast as "廣播位置"
  - [ ] Show both ranges clearly labeled
- [ ] Edge-case messaging for /31 and /32

### 5) Styling (style.css)
- [ ] Typography: use a non-default font stack (no Inter/Roboto/system-only)
- [ ] Background: subtle pattern (paper / station board)
- [ ] Panels: bold borders, label chips, stamped-look badges
- [ ] Motion: small staged reveal for results (prefers-reduced-motion respected)
- [ ] Mobile: responsive grid and comfortable tap targets

### 6) Verification (Manual Test SOP)
- [ ] Case A: `192.168.1.10 /24`
  - [ ] Mask `255.255.255.0`
  - [ ] Network `192.168.1.0`
  - [ ] Broadcast `192.168.1.255`
  - [ ] Usable `192.168.1.1` -> `192.168.1.254`
- [ ] Case B: `10.0.0.1` + mask `255.255.255.252` (`/30`)
  - [ ] Network `10.0.0.0`
  - [ ] Broadcast `10.0.0.3`
  - [ ] Usable `10.0.0.1` -> `10.0.0.2`
- [ ] Case C: `/31` behavior check (example `192.0.2.10 /31`)
  - [ ] Usable range equals network -> broadcast
- [ ] Case D: invalid mask `255.0.255.0`
  - [ ] Show validation error and do not output misleading results

## Acceptance Criteria
- UI works offline by opening `index.html`.
- Both input styles (prefix or mask) produce the same correct results.
- Errors are clear and localized (Traditional Chinese).
- The visual style is clearly "police station / retro manga" inspired without using copyrighted images.

## Change Log
- [ ] 2026-03-13: Initial plan created.

