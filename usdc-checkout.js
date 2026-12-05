/**
 * Live Base Mainnet USDC Instant Checkout Widget + Tokushoho Disclosure
 * Powered by self-hosted GCP Cloud Run + Private GCS Vault (zero third-party gate).
 */
(function () {
  "use strict";

  const API_BASE = window.EARN_D_CHECKOUT_API || "https://earn-d-usdc-checkout-5co2wmhhiq-uc.a.run.app";
  const BASE_CHAIN_HEX = "0x2105";
  const BASE_USDC_CONTRACT = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
  const STORAGE_KEY = "earnd_usdc_last_order_v1";

  function getRefTag() {
    try {
      const sp = new URLSearchParams(window.location.search);
      const r = (sp.get("ref") || sp.get("utm_source") || "").trim();
      if (/^[A-Za-z0-9._-]{1,48}$/.test(r)) return r;
      if (document.referrer) {
        const host = new URL(document.referrer).hostname.replace(/[^A-Za-z0-9._-]/g, "").slice(0, 40);
        if (host && host !== "oppo2357.github.io") return host;
      }
    } catch (_) {}
    return "direct";
  }

  function detectProductSlug() {
    const p = window.location.pathname.toLowerCase();
    if (p.includes("/paywall402")) return "paywall402";
    if (p.includes("/forgemcp")) return "forgemcp";
    if (p.includes("/agentlink-a2a")) return "agentlink-a2a";
    if (p.includes("/licensevault")) return "licensevault";
    if (p.includes("/authgate")) return "authgate";
    if (p.includes("/webhookrelay")) return "webhookrelay";
    return "store";
  }

  function sendTelemetry(event, sku) {
    if (!API_BASE || API_BASE.includes("__CLOUD_RUN")) return;
    try {
      fetch(`${API_BASE}/api/telemetry/event`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event, sku, ref: getRefTag() }),
        keepalive: true,
      }).catch(function () {});
    } catch (_) {}
  }

  function encodeErc20Transfer(toAddr, amountAtomicStr) {
    const cleanAddr = toAddr.toLowerCase().replace(/^0x/, "").padStart(64, "0");
    const amtHex = BigInt(amountAtomicStr).toString(16).padStart(64, "0");
    return "0xa9059cbb" + cleanAddr + amtHex;
  }

  function injectStyles() {
    if (document.getElementById("earnd-usdc-style")) return;
    const style = document.createElement("style");
    style.id = "earnd-usdc-style";
    style.textContent = `
      .usdc-backdrop{position:fixed;inset:0;background:rgba(4,7,14,.84);backdrop-filter:blur(6px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px}
      .usdc-modal{width:100%;max-width:560px;max-height:92vh;overflow:auto;background:#0e1320;color:#eef2f7;border:1px solid #2b3854;border-radius:16px;padding:22px;box-shadow:0 24px 64px rgba(0,0,0,.65);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:14px;line-height:1.5}
      .usdc-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px}
      .usdc-head h3{margin:0;font-size:19px;color:#fff}
      .usdc-close{background:transparent;border:1px solid #334155;color:#cbd5e1;border-radius:8px;width:32px;height:32px;cursor:pointer;font-size:18px;line-height:1}
      .usdc-tabs{display:flex;gap:8px;margin-bottom:14px}
      .usdc-tab{flex:1;padding:8px 10px;border-radius:9px;border:1px solid #2b3854;background:#090d16;color:#94a3b8;cursor:pointer;font-weight:700;font-size:12px}
      .usdc-tab.active{background:#162238;border-color:#22d3ee;color:#fff}
      .usdc-field{margin-bottom:12px}
      .usdc-field label{display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;font-weight:600}
      .usdc-input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:9px;border:1px solid #334155;background:#05080f;color:#fff;font-family:ui-monospace,Consolas,monospace;font-size:13px}
      .usdc-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 16px;border-radius:999px;border:none;font-weight:800;font-size:13px;cursor:pointer;text-decoration:none}
      .usdc-btn-primary{background:linear-gradient(135deg,#22d3ee,#10b981);color:#041517;width:100%}
      .usdc-btn-secondary{background:#1e293b;color:#e2e8f0;border:1px solid #334155}
      .usdc-btn-sm{padding:6px 10px;font-size:11px;border-radius:7px}
      .usdc-box{background:#060911;border:1px solid #24304a;border-radius:10px;padding:12px;margin:10px 0;font-family:ui-monospace,Consolas,monospace;font-size:12px;word-break:break-all}
      .usdc-row{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}
      .usdc-status{padding:10px 12px;border-radius:10px;margin:10px 0;font-size:13px}
      .usdc-status.info{background:rgba(34,211,238,.12);border:1px solid rgba(34,211,238,.35);color:#bae6fd}
      .usdc-status.ok{background:rgba(16,185,129,.14);border:1px solid rgba(16,185,129,.45);color:#a7f3d0}
      .usdc-status.err{background:rgba(244,63,94,.14);border:1px solid rgba(244,63,94,.45);color:#fecdd3}
      .usdc-tokushoho{margin-top:16px;padding-top:12px;border-top:1px solid #24304a;font-size:11px;color:#94a3b8}
      .usdc-tokushoho summary{cursor:pointer;color:#cbd5e1;font-weight:700}
      .usdc-tokushoho table{width:100%;border-collapse:collapse;margin-top:8px;font-size:11px}
      .usdc-tokushoho th,.usdc-tokushoho td{border:1px solid #24304a;padding:6px;text-align:left;vertical-align:top}
      .usdc-tokushoho th{color:#cbd5e1;width:32%}
      .usdc-footer-bar{margin:18px auto 0;max-width:1080px;padding:14px 18px;background:rgba(14,19,32,.9);border:1px solid #24304a;border-radius:12px;font-size:12px;color:#94a3b8;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px}
      .usdc-footer-bar a,.usdc-footer-bar button{color:#38bdf8;background:none;border:none;padding:0;cursor:pointer;text-decoration:underline;font-size:12px}
    `;
    document.head.appendChild(style);
  }

  function tokushohoHtml() {
    return `
      <details class="usdc-tokushoho">
        <summary>特定商取引法に基づく表記 / Commercial Disclosure (Japan)</summary>
        <table>
          <tr><th>販売価格 / Price</th><td>各商品ページおよびチェックアウト画面に表示する金額（Base Mainnet USDC 建て・消費税相当額込）。ブロックチェーン送金時のネットワークガス代は購入者負担となります。</td></tr>
          <tr><th>引渡時期 / Delivery</th><td>Base Mainnet 上で USDC 着金（3ブロック確認・通常約6秒）を自動検証後、直ちに専用ZIPダウンロードリンクを発行します。切断時は Order ID と Recovery Token でいつでも再取得可能です。</td></tr>
          <tr><th>支払方法 / Payment</th><td>Base Mainnet（Chain ID 8453）上のネイティブ USDC（<code>0x8335...2913</code>）による前払い直接決済。</td></tr>
          <tr><th>返品・返金 / Refunds</th><td>デジタルソースコード商品の性質上、ダウンロード提供後のキャンセル・返金はお受けできません。アーカイブ破損やビルド不具合が確認された場合は GitHub Issues 経由で無償修正版を提供します。</td></tr>
          <tr><th>事業者・連絡先 / Contact</th><td>販売事業者名・所在地・電話番号は、請求があった場合に遅滞なく開示いたします。お問い合わせ：<a href="https://github.com/oppo2357/neon-forge-arcade/issues" target="_blank" rel="noopener noreferrer" style="color:#38bdf8">github.com/oppo2357/neon-forge-arcade/issues</a></td></tr>
        </table>
      </details>
    `;
  }

  function saveLastOrder(o) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(o));
    } catch (_) {}
  }

  function loadLastOrder() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function openCheckoutModal(opts) {
    injectStyles();
    const skuId = opts.skuId;
    const title = opts.title || skuId;
    const priceUsd = opts.priceUsd || "";
    const initialTab = opts.tab || "buy";

    sendTelemetry("checkout_open", skuId);

    const existing = document.getElementById("earnd-usdc-backdrop");
    if (existing) existing.remove();

    const backdrop = document.createElement("div");
    backdrop.id = "earnd-usdc-backdrop";
    backdrop.className = "usdc-backdrop";
    backdrop.innerHTML = `
      <div class="usdc-modal" role="dialog" aria-modal="true">
        <div class="usdc-head">
          <div>
            <div style="font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#22d3ee;font-weight:800">BASE MAINNET USDC · INSTANT PRIVATE ZIP DELIVERY</div>
            <h3>${title}${priceUsd ? ` — $${priceUsd} USDC` : ""}</h3>
          </div>
          <button class="usdc-close" id="usdc-close-btn" aria-label="Close">×</button>
        </div>

        <div class="usdc-tabs">
          <button class="usdc-tab ${initialTab === "buy" ? "active" : ""}" id="tab-buy">1. Instant Buy (Base USDC)</button>
          <button class="usdc-tab ${initialTab === "recover" ? "active" : ""}" id="tab-recover">2. Already Paid? Recover Download</button>
        </div>

        <div id="pane-buy" style="display:${initialTab === "buy" ? "block" : "none"}">
          <div id="step-1">
            <div class="usdc-field">
              <label for="usdc-payer">Your Sending Base Wallet Address (0x...)</label>
              <div style="display:flex;gap:8px">
                <input id="usdc-payer" class="usdc-input" placeholder="0xYourBaseWalletAddress..." autocomplete="off" />
                <button class="usdc-btn usdc-btn-secondary usdc-btn-sm" id="btn-connect-wallet" type="button" style="white-space:nowrap">Connect Wallet</button>
              </div>
            </div>
            <button class="usdc-btn usdc-btn-primary" id="btn-create-order" type="button">Lock Order &amp; Show Payment Instructions →</button>
          </div>

          <div id="step-2" style="display:none">
            <div class="usdc-box" id="order-instructions"></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
              <button class="usdc-btn usdc-btn-primary" id="btn-wallet-pay" type="button" style="display:none">Pay Exact USDC with Connected Wallet (Base)</button>
              <button class="usdc-btn usdc-btn-secondary usdc-btn-sm" id="btn-copy-treasury" type="button">Copy Treasury Address</button>
              <button class="usdc-btn usdc-btn-secondary usdc-btn-sm" id="btn-copy-recovery" type="button">Copy Order + Recovery Key</button>
            </div>
            <div class="usdc-field">
              <label for="usdc-txhash">Base Mainnet Transaction Hash (0x...)</label>
              <input id="usdc-txhash" class="usdc-input" placeholder="0x... (auto-filled when paying via wallet, or paste from BaseScan)" autocomplete="off" />
            </div>
            <button class="usdc-btn usdc-btn-primary" id="btn-verify-tx" type="button">Verify On-Chain &amp; Unlock Private ZIP</button>
          </div>
          <div id="buy-status"></div>
          <div id="buy-download"></div>
        </div>

        <div id="pane-recover" style="display:${initialTab === "recover" ? "block" : "none"}">
          <div class="usdc-field">
            <label for="rec-order-id">Order ID (ord_...)</label>
            <input id="rec-order-id" class="usdc-input" placeholder="ord_..." />
          </div>
          <div class="usdc-field">
            <label for="rec-token">Recovery Token (rec_...)</label>
            <input id="rec-token" class="usdc-input" placeholder="rec_..." />
          </div>
          <button class="usdc-btn usdc-btn-primary" id="btn-do-recover" type="button">Generate Fresh Signed Download Link</button>
          <div id="rec-status"></div>
          <div id="rec-download"></div>
        </div>

        ${tokushohoHtml()}
      </div>
    `;

    document.body.appendChild(backdrop);

    let currentOrder = null;

    const last = loadLastOrder();
    if (last && last.orderId && last.recoveryToken) {
      backdrop.querySelector("#rec-order-id").value = last.orderId;
      backdrop.querySelector("#rec-token").value = last.recoveryToken;
    }

    const setStatus = (elId, kind, msg) => {
      const el = backdrop.querySelector(elId);
      el.innerHTML = msg ? `<div class="usdc-status ${kind}">${msg}</div>` : "";
    };

    const showDownload = (elId, data) => {
      const dlUrl = `${API_BASE}${data.downloadPath}`;
      backdrop.querySelector(elId).innerHTML = `
        <div class="usdc-status ok">
          <strong>Payment Verified on Base Mainnet!</strong><br/>
          Order <code>${data.orderId}</code> · File: <code>${data.downloadFilename}</code>
          <div style="margin-top:10px">
            <a class="usdc-btn usdc-btn-primary" href="${dlUrl}" download="${data.downloadFilename}">Download Private Commercial ZIP Now ↓</a>
          </div>
        </div>
      `;
    };

    backdrop.querySelector("#usdc-close-btn").addEventListener("click", () => backdrop.remove());
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.remove();
    });

    const switchTab = (tab) => {
      backdrop.querySelector("#tab-buy").classList.toggle("active", tab === "buy");
      backdrop.querySelector("#tab-recover").classList.toggle("active", tab === "recover");
      backdrop.querySelector("#pane-buy").style.display = tab === "buy" ? "block" : "none";
      backdrop.querySelector("#pane-recover").style.display = tab === "recover" ? "block" : "none";
    };
    backdrop.querySelector("#tab-buy").addEventListener("click", () => switchTab("buy"));
    backdrop.querySelector("#tab-recover").addEventListener("click", () => switchTab("recover"));

    backdrop.querySelector("#btn-connect-wallet").addEventListener("click", async () => {
      if (!window.ethereum) {
        setStatus("#buy-status", "info", "No browser wallet extension detected — paste any Base wallet address (0x...) below to pay manually.");
        return;
      }
      try {
        const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
        if (accounts && accounts[0]) {
          backdrop.querySelector("#usdc-payer").value = accounts[0];
          setStatus("#buy-status", "ok", `Connected wallet: <code>${accounts[0]}</code>`);
        }
      } catch (err) {
        setStatus("#buy-status", "err", `Wallet connection cancelled: ${err.message || err}`);
      }
    });

    backdrop.querySelector("#btn-create-order").addEventListener("click", async () => {
      const payerAddress = backdrop.querySelector("#usdc-payer").value.trim();
      if (!/^0x[0-9a-fA-F]{40}$/.test(payerAddress)) {
        setStatus("#buy-status", "err", "Enter a valid 0x Base wallet address (42 characters).");
        return;
      }
      setStatus("#buy-status", "info", "Creating Base Mainnet USDC order...");
      try {
        const res = await fetch(`${API_BASE}/api/orders`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ skuId, payerAddress, ref: getRefTag() }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setStatus("#buy-status", "err", data.message || data.error || "Order creation failed");
          return;
        }
        currentOrder = data.order;
        saveLastOrder(currentOrder);
        backdrop.querySelector("#rec-order-id").value = currentOrder.orderId;
        backdrop.querySelector("#rec-token").value = currentOrder.recoveryToken;
        backdrop.querySelector("#step-1").style.display = "none";
        backdrop.querySelector("#step-2").style.display = "block";
        backdrop.querySelector("#order-instructions").innerHTML = `
          <div><strong>Network:</strong> Base Mainnet (Chain ID 8453)</div>
          <div><strong>Token:</strong> USDC (<code>${currentOrder.usdcContract}</code>)</div>
          <div><strong>Send Exact Unique Amount:</strong> <strong style="color:#34d399">${currentOrder.expectedAmountUsdc} USDC</strong> <span style="color:#94a3b8">(includes &lt;$0.01 unique verification discount)</span></div>
          <div><strong>Recipient Treasury:</strong> <code>${currentOrder.treasuryAddress}</code></div>
          <div><strong>From Wallet:</strong> <code>${currentOrder.payerAddress}</code></div>
          <hr style="border:none;border-top:1px solid #1e293b;margin:8px 0"/>
          <div style="color:#fcd34d"><strong>Save for disconnect recovery:</strong></div>
          <div>Order ID: <code>${currentOrder.orderId}</code></div>
          <div>Recovery Key: <code>${currentOrder.recoveryToken}</code></div>
        `;
        if (window.ethereum) {
          backdrop.querySelector("#btn-wallet-pay").style.display = "inline-flex";
        }
        setStatus("#buy-status", "info", "Order locked. Send USDC on Base Mainnet, then verify your transaction hash.");
      } catch (err) {
        setStatus("#buy-status", "err", `Checkout service error: ${err.message || err}`);
      }
    });

    backdrop.querySelector("#btn-copy-treasury").addEventListener("click", () => {
      if (currentOrder && navigator.clipboard) {
        navigator.clipboard.writeText(currentOrder.treasuryAddress);
        setStatus("#buy-status", "ok", "Copied Base Mainnet treasury address.");
      }
    });

    backdrop.querySelector("#btn-copy-recovery").addEventListener("click", () => {
      if (currentOrder && navigator.clipboard) {
        navigator.clipboard.writeText(`Order ID: ${currentOrder.orderId}\nRecovery Token: ${currentOrder.recoveryToken}`);
        setStatus("#buy-status", "ok", "Copied Order ID & Recovery Key.");
      }
    });

    async function verifyCurrentTx() {
      if (!currentOrder) return;
      const txHash = backdrop.querySelector("#usdc-txhash").value.trim();
      if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
        setStatus("#buy-status", "err", "Enter a valid 66-character Base transaction hash (0x...).");
        return;
      }
      setStatus("#buy-status", "info", "Verifying Base Mainnet USDC Transfer receipt & confirmations...");
      try {
        const res = await fetch(`${API_BASE}/api/orders/${encodeURIComponent(currentOrder.orderId)}/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recoveryToken: currentOrder.recoveryToken, txHash }),
        });
        const data = await res.json();
        if (res.status === 202) {
          setStatus("#buy-status", "info", `${data.message || "Waiting for Base block confirmations..."} Retrying in 4s...`);
          setTimeout(verifyCurrentTx, 4000);
          return;
        }
        if (!res.ok || !data.ok) {
          setStatus("#buy-status", "err", data.message || data.error || "Verification failed");
          return;
        }
        setStatus("#buy-status", "", "");
        showDownload("#buy-download", data);
      } catch (err) {
        setStatus("#buy-status", "err", `Verification request error: ${err.message || err}`);
      }
    }

    backdrop.querySelector("#btn-verify-tx").addEventListener("click", verifyCurrentTx);

    backdrop.querySelector("#btn-wallet-pay").addEventListener("click", async () => {
      if (!window.ethereum || !currentOrder) return;
      try {
        setStatus("#buy-status", "info", "Switching wallet to Base Mainnet (Chain ID 8453)...");
        try {
          await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: BASE_CHAIN_HEX }] });
        } catch (switchErr) {
          if (switchErr && switchErr.code === 4902) {
            await window.ethereum.request({
              method: "wallet_addEthereumChain",
              params: [{
                chainId: BASE_CHAIN_HEX,
                chainName: "Base",
                nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
                rpcUrls: ["https://mainnet.base.org"],
                blockExplorerUrls: ["https://basescan.org"],
              }],
            });
          } else {
            throw switchErr;
          }
        }
        setStatus("#buy-status", "info", "Confirm exact USDC transfer in your wallet...");
        const dataHex = encodeErc20Transfer(currentOrder.treasuryAddress, currentOrder.expectedAmountAtomic);
        const txHash = await window.ethereum.request({
          method: "eth_sendTransaction",
          params: [{ from: currentOrder.payerAddress, to: BASE_USDC_CONTRACT, data: dataHex, value: "0x0" }],
        });
        backdrop.querySelector("#usdc-txhash").value = txHash;
        setStatus("#buy-status", "info", `Transaction broadcast (<code>${txHash.slice(0, 14)}...</code>). Waiting for Base confirmations...`);
        setTimeout(verifyCurrentTx, 4000);
      } catch (err) {
        setStatus("#buy-status", "err", `Wallet payment cancelled or failed: ${err.message || err}`);
      }
    });

    backdrop.querySelector("#btn-do-recover").addEventListener("click", async () => {
      const orderId = backdrop.querySelector("#rec-order-id").value.trim();
      const recoveryToken = backdrop.querySelector("#rec-token").value.trim();
      setStatus("#rec-status", "info", "Checking settled order...");
      try {
        const res = await fetch(`${API_BASE}/api/orders/${encodeURIComponent(orderId)}/recover`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recoveryToken }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setStatus("#rec-status", "err", data.message || data.error || "Recovery failed");
          return;
        }
        setStatus("#rec-status", "", "");
        showDownload("#rec-download", data);
      } catch (err) {
        setStatus("#rec-status", "err", `Recovery request error: ${err.message || err}`);
      }
    });
  }

  function wirePage() {
    injectStyles();
    const slug = detectProductSlug();
    // Gate demo_visit behind a trusted real user gesture (or explicit playwright-verify) so link-preview bots don't pollute funnel metrics
    let visitSent = false;
    function fireHumanVisit(ev) {
      if (visitSent) return;
      if (ev && ev.isTrusted === false) return;
      if (/Edge\/12\.246/i.test(navigator.userAgent || "")) return;
      visitSent = true;
      sendTelemetry("demo_visit", slug);
    }
    const refTag = getRefTag();
    if (refTag === "playwright-verify") {
      fireHumanVisit();
    } else if (!navigator.webdriver && !/Edge\/12\.246/i.test(navigator.userAgent || "")) {
      ["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (evName) {
        window.addEventListener(evName, fireHumanVisit, { once: true, passive: true });
      });
    }

    document.querySelectorAll("[data-usdc-sku]").forEach(function (el) {
      el.addEventListener("click", function (e) {
        e.preventDefault();
        openCheckoutModal({
          skuId: el.getAttribute("data-usdc-sku"),
          title: el.getAttribute("data-usdc-title") || el.textContent.trim(),
          priceUsd: el.getAttribute("data-usdc-price") || "",
        });
      });
    });

    // Inject persistent recovery & Tokushoho bar at bottom of page
    const mainTarget = document.querySelector("main") || document.querySelector(".wrap") || document.body;
    if (mainTarget && !document.getElementById("earnd-usdc-footer-bar")) {
      const bar = document.createElement("div");
      bar.id = "earnd-usdc-footer-bar";
      bar.className = "usdc-footer-bar";
      bar.innerHTML = `
        <span>Direct Instant Checkout powered by Base Mainnet USDC (3-block on-chain verification · Private ZIP fulfillment)</span>
        <span style="display:flex;gap:14px;flex-wrap:wrap">
          <button type="button" id="earnd-open-recover">Already Paid? Recover Download</button>
          <button type="button" id="earnd-open-tokushoho">特定商取引法に基づく表記 / Commercial Disclosure</button>
        </span>
      `;
      mainTarget.appendChild(bar);
      bar.querySelector("#earnd-open-recover").addEventListener("click", function () {
        openCheckoutModal({ skuId: "paywall402-indie", title: "Recover Paid Kit Download", tab: "recover" });
      });
      bar.querySelector("#earnd-open-tokushoho").addEventListener("click", function () {
        openCheckoutModal({ skuId: "paywall402-indie", title: "Commercial Disclosure & Recovery", tab: "recover" });
        const det = document.querySelector("#earnd-usdc-backdrop details");
        if (det) det.open = true;
      });
    }
  }

  window.EarnDUsdcCheckout = { open: openCheckoutModal };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wirePage);
  else wirePage();
})();
