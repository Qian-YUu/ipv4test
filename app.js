(() => {
  "use strict";

  function normalizePrefixText(text) {
    const t = (text || "").trim();
    if (t.startsWith("/")) return t.slice(1).trim();
    return t;
  }

  function parseIPv4ToUint32(ipText) {
    const t = (ipText || "").trim();
    const parts = t.split(".");
    if (parts.length !== 4) throw new Error("IP 格式錯誤：需要 a.b.c.d 四段。");
    const octets = parts.map((p) => {
      if (!p.length) throw new Error("IP 格式錯誤：有空白段。");
      if (!/^\d+$/.test(p)) throw new Error("IP 格式錯誤：只能是數字。");
      const n = Number(p);
      if (!Number.isInteger(n) || n < 0 || n > 255) throw new Error("IP 格式錯誤：每段需 0~255。");
      return n;
    });
    // Use unsigned 32-bit ops
    return (
      ((octets[0] << 24) >>> 0) |
      ((octets[1] << 16) >>> 0) |
      ((octets[2] << 8) >>> 0) |
      (octets[3] >>> 0)
    ) >>> 0;
  }

  function uint32ToIPv4(u32) {
    const x = u32 >>> 0;
    const a = (x >>> 24) & 255;
    const b = (x >>> 16) & 255;
    const c = (x >>> 8) & 255;
    const d = x & 255;
    return `${a}.${b}.${c}.${d}`;
  }

  function prefixToMaskUint32(prefix) {
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
      throw new Error("首碼(prefix) 需為 0~32 的整數。");
    }
    if (prefix === 0) return 0 >>> 0;
    // Build mask with top prefix bits set.
    return (0xffffffff << (32 - prefix)) >>> 0;
  }

  function maskUint32ToPrefix(mask) {
    // Count leading ones, then ensure remaining bits are zeros (contiguous mask).
    const m = mask >>> 0;
    let prefix = 0;
    for (let bit = 31; bit >= 0; bit--) {
      if (((m >>> bit) & 1) === 1) prefix++;
      else break;
    }
    const expected = prefixToMaskUint32(prefix);
    if ((expected >>> 0) !== (m >>> 0)) {
      throw new Error("子網路遮罩不合法：必須是連續的 1，再接連續的 0。");
    }
    return prefix;
  }

  function parseMaskToUint32(maskText) {
    const m = parseIPv4ToUint32(maskText);
    // Validate contiguity
    maskUint32ToPrefix(m);
    return m >>> 0;
  }

  function parsePrefix(prefixText) {
    const t = normalizePrefixText(prefixText);
    if (!t) throw new Error("請輸入首碼(prefix) 或子網路遮罩。");
    if (!/^\d+$/.test(t)) throw new Error("首碼(prefix) 只能是 0~32 的數字（可輸入 /24）。");
    const p = Number(t);
    if (!Number.isInteger(p) || p < 0 || p > 32) throw new Error("首碼(prefix) 需為 0~32。");
    return p;
  }

  function computeSubnet({ ipUint32, maskUint32, prefix }) {
    const ip = ipUint32 >>> 0;
    const mask = maskUint32 >>> 0;
    const network = (ip & mask) >>> 0;
    const broadcast = (network | (~mask >>> 0)) >>> 0;

    const rangeStart = network;
    const rangeEnd = broadcast;

    let usableStart;
    let usableEnd;
    let note = "";

    if (prefix === 32) {
      usableStart = ip;
      usableEnd = ip;
      note = "提示：/32 代表單一主機位址。";
    } else if (prefix === 31) {
      usableStart = network;
      usableEnd = broadcast;
      note = "提示：/31 常用於點對點連線，兩個位址都可用（沒有傳統網路位址/廣播保留）。";
    } else {
      usableStart = (network + 1) >>> 0;
      usableEnd = (broadcast - 1) >>> 0;
      const hostCount = Math.max(0, (2 ** (32 - prefix)) - 2);
      note = `可用主機數：約 ${hostCount.toLocaleString("en-US")} 個`;
    }

    const networkStr = uint32ToIPv4(network);
    return {
      mask: uint32ToIPv4(mask),
      prefix,
      networkId: networkStr,
      networkCidr: `${networkStr}/${prefix}`,
      broadcast: uint32ToIPv4(broadcast),
      rangeStart: uint32ToIPv4(rangeStart),
      rangeEnd: uint32ToIPv4(rangeEnd),
      usableStart: uint32ToIPv4(usableStart),
      usableEnd: uint32ToIPv4(usableEnd),
      note,
    };
  }

  function parseMaskOrPrefix(maskOrPrefix) {
    const mop = (maskOrPrefix || "").trim();
    const mode = detectMode(maskOrPrefix);
    if (mode === "mask") {
      const maskUint32 = parseMaskToUint32(mop);
      const prefix = maskUint32ToPrefix(maskUint32);
      return { maskUint32, prefix, inputMode: "mask" };
    }
    const prefix = parsePrefix(mop);
    const maskUint32 = prefixToMaskUint32(prefix);
    return { maskUint32, prefix, inputMode: "prefix" };
  }

  function detectMode(text) {
    const trimmed = (text || "").trim();
    if (!trimmed) return "auto";
    if (trimmed.includes(".")) return "mask";
    return "prefix";
  }

  function calculateFromStrings(ipText, maskOrPrefixText) {
    const ipUint32 = parseIPv4ToUint32(ipText);
    const { maskUint32, prefix, inputMode } = parseMaskOrPrefix(maskOrPrefixText);
    return { ...computeSubnet({ ipUint32, maskUint32, prefix }), inputMode };
  }

  // Allow quick self-check in Node: `node -e "require('./app.js'); console.log(globalThis.__kobanSubnet.calculateFromStrings('192.168.1.10','24'))"`
  if (typeof document === "undefined") {
    globalThis.__kobanSubnet = {
      parseIPv4ToUint32,
      uint32ToIPv4,
      prefixToMaskUint32,
      maskUint32ToPrefix,
      parseMaskToUint32,
      calculateFromStrings,
    };
    return;
  }

  const el = (id) => document.getElementById(id);

  const calcForm = el("calcForm");
  const ipInput = el("ipInput");
  const maskOrPrefixInput = el("maskOrPrefixInput");
  const clearBtn = el("clearBtn");
  const copyBtn = el("copyBtn");
  const statusLine = el("statusLine");
  const modeChip = el("modeChip");
  const stamp = el("stamp");

  const resultGrid = el("resultGrid");
  const emptyState = el("emptyState");
  const outMask = el("outMask");
  const outPrefix = el("outPrefix");
  const outNetwork = el("outNetwork");
  const outBroadcast = el("outBroadcast");
  const outRange = el("outRange");
  const outUsable = el("outUsable");
  const outNote = el("outNote");

  const exampleButtons = Array.from(document.querySelectorAll("[data-example]"));

  function setStatus(kind, text) {
    statusLine.classList.toggle("is-bad", kind === "bad");
    statusLine.classList.toggle("is-good", kind === "good");
    statusLine.textContent = text || "";
  }

  function showResultsVisible(isVisible) {
    resultGrid.hidden = !isVisible;
    emptyState.hidden = isVisible;
  }

  function setStamp(kind) {
    // kind: idle | ok | bad
    if (kind === "ok") {
      stamp.textContent = "已查獲";
      stamp.style.background = "rgba(25,122,90,.14)";
    } else if (kind === "bad") {
      stamp.textContent = "退回重寫";
      stamp.style.background = "rgba(178,106,0,.14)";
    } else {
      stamp.textContent = "待命中";
      stamp.style.background = "rgba(207,46,46,.13)";
    }
  }

  function updateModeChip() {
    const mode = detectMode(maskOrPrefixInput.value);
    if (mode === "mask") modeChip.textContent = "遮罩模式";
    else if (mode === "prefix") modeChip.textContent = "首碼模式";
    else modeChip.textContent = "自動判斷";
  }

  function getInputs() {
    return {
      ip: (ipInput.value || "").trim(),
      maskOrPrefix: (maskOrPrefixInput.value || "").trim(),
    };
  }

  function renderResult(result) {
    outMask.textContent = result.mask;
    outPrefix.textContent = `/${result.prefix}`;
    outNetwork.textContent = result.networkCidr;
    outBroadcast.textContent = result.broadcast;
    outRange.textContent = `${result.rangeStart}  →  ${result.rangeEnd}`;
    outUsable.textContent = `${result.usableStart}  →  ${result.usableEnd}`;
    outNote.textContent = result.note || "";
  }

  function clearOutputs() {
    showResultsVisible(false);
    setStatus("", "");
    setStamp("idle");
    outNote.textContent = "";
  }

  function calculateNow() {
    updateModeChip();
    const { ip, maskOrPrefix } = getInputs();
    if (!ip && !maskOrPrefix) {
      clearOutputs();
      return;
    }

    try {
      const result = calculateFromStrings(ip, maskOrPrefix);
      renderResult(result);
      showResultsVisible(true);
      setStamp("ok");
      const modeText = result.inputMode === "mask" ? "遮罩" : "首碼";
      setStatus("good", `已計算（以 ${modeText} 方式解析）。數字要老實輸入，不要給我亂打。`);
    } catch (err) {
      showResultsVisible(false);
      setStamp("bad");
      const msg = err && typeof err.message === "string" ? err.message : "輸入有誤，請再檢查。";
      setStatus("bad", `退回重寫：${msg}`);
    }
  }

  function debounce(fn, ms) {
    let t = 0;
    return (...args) => {
      window.clearTimeout(t);
      t = window.setTimeout(() => fn(...args), ms);
    };
  }

  const calculateSoon = debounce(calculateNow, 120);

  calcForm.addEventListener("submit", (e) => {
    e.preventDefault();
    calculateNow();
  });

  ipInput.addEventListener("input", calculateSoon);
  maskOrPrefixInput.addEventListener("input", calculateSoon);

  clearBtn.addEventListener("click", () => {
    ipInput.value = "";
    maskOrPrefixInput.value = "";
    updateModeChip();
    clearOutputs();
    ipInput.focus();
  });

  copyBtn.addEventListener("click", async () => {
    if (resultGrid.hidden) {
      setStatus("bad", "目前沒有結果可以複製。先去計算。");
      setStamp("bad");
      return;
    }

    const lines = [
      `IP: ${ipInput.value.trim()}`,
      `Mask: ${outMask.textContent}`,
      `Prefix: ${outPrefix.textContent}`,
      `Network: ${outNetwork.textContent}`,
      `Broadcast: ${outBroadcast.textContent}`,
      `Range: ${outRange.textContent}`,
      `Usable: ${outUsable.textContent}`,
    ];
    if (outNote.textContent.trim()) lines.push(`Note: ${outNote.textContent.trim()}`);

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setStatus("good", "已複製結果。去貼給同事，別貼錯。");
      setStamp("ok");
    } catch {
      setStatus("bad", "複製失敗：瀏覽器可能不允許剪貼簿。");
      setStamp("bad");
    }
  });

  for (const btn of exampleButtons) {
    btn.addEventListener("click", () => {
      const raw = btn.getAttribute("data-example") || "";
      const [ip, mop] = raw.split("|");
      ipInput.value = (ip || "").trim();
      maskOrPrefixInput.value = (mop || "").trim();
      calculateNow();
      ipInput.focus();
    });
  }

  function runBrowserSelfChecks() {
    const cases = [
      {
        name: "Case A /24",
        ip: "192.168.1.10",
        mop: "24",
        expect: {
          mask: "255.255.255.0",
          networkCidr: "192.168.1.0/24",
          broadcast: "192.168.1.255",
          usableStart: "192.168.1.1",
          usableEnd: "192.168.1.254",
        },
      },
      {
        name: "Case B /30 via mask",
        ip: "10.0.0.1",
        mop: "255.255.255.252",
        expect: {
          mask: "255.255.255.252",
          networkCidr: "10.0.0.0/30",
          broadcast: "10.0.0.3",
          usableStart: "10.0.0.1",
          usableEnd: "10.0.0.2",
        },
      },
      {
        name: "Case C /31 p2p",
        ip: "192.0.2.10",
        mop: "31",
        expect: {
          mask: "255.255.255.254",
          networkCidr: "192.0.2.10/31",
          broadcast: "192.0.2.11",
          usableStart: "192.0.2.10",
          usableEnd: "192.0.2.11",
        },
      },
      {
        name: "Case D /32",
        ip: "203.0.113.9",
        mop: "32",
        expect: {
          mask: "255.255.255.255",
          networkCidr: "203.0.113.9/32",
          broadcast: "203.0.113.9",
          usableStart: "203.0.113.9",
          usableEnd: "203.0.113.9",
        },
      },
    ];

    let okCount = 0;
    for (const c of cases) {
      try {
        const r = calculateFromStrings(c.ip, c.mop);
        const fields = Object.keys(c.expect);
        const bad = fields.filter((k) => r[k] !== c.expect[k]);
        if (bad.length) {
          console.warn("[Self-check failed]", c.name, { got: r, expect: c.expect, bad });
        } else {
          okCount++;
        }
      } catch (e) {
        console.warn("[Self-check error]", c.name, e);
      }
    }

    try {
      calculateFromStrings("10.0.0.1", "255.0.255.0");
      console.warn("[Self-check failed] invalid mask should throw");
    } catch {
      okCount++;
    }

    if (okCount === cases.length + 1) {
      console.info("[Self-check ok] subnet engine looks consistent");
    }
  }

  // Initial state
  updateModeChip();
  clearOutputs();
  runBrowserSelfChecks();
})();
