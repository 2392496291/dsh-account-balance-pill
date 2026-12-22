window.__ModuleLoader__.load({
	id: "dsh-account-balance-pill",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		const react = require("react");

		const REFRESH_MS = 10_000;
		const REQUEST_TIMEOUT_MS = 8_000;
		const ROUTE = "api/account-balance-pill.balance";
		const SESSION_COST_ROUTE = "api/account-balance-pill.session-cost";
		const API_URL = "https://platform.deepseek.com/usage";
		const STYLE_ID = "dsh-account-balance-pill-style";
		const STYLE = ".dsh-account-balance-pill{text-decoration:none;cursor:pointer}.dsh-account-balance-pill>span{transition:background-color .12s ease,color .12s ease}.dsh-account-balance-pill:hover>span,.dsh-account-balance-pill:focus-visible>span{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}";

		const OUTER_STYLE = {
			minWidth: 0,
			flexShrink: 0,
			display: "inline-flex",
			fontSize: "calc(var(--dsh-content-font-size-secondary, 13px) - 1px)",
			lineHeight: "calc(20px + var(--dsh-content-font-delta-secondary, 0px))"
		};
		const PILL_STYLE = {
			boxSizing: "border-box",
			borderRadius: "var(--dsw-radius-sm)",
			maxWidth: "100%",
			color: "var(--dsw-alias-label-tertiary)",
			fontVariantNumeric: "tabular-nums",
			lineHeight: "inherit",
			whiteSpace: "nowrap",
			display: "inline-flex",
			alignItems: "center",
			gap: "6px",
			padding: "1px 8px"
		};
		const LABEL_STYLE = {
			minWidth: 0,
			overflow: "hidden",
			textOverflow: "ellipsis"
		};

		function money(value, currency, locale) {
			const symbol = currency === "CNY" ? "¥" : currency === "USD" ? "$" : "";
			if (value === 0) return symbol + "0.00";
			if (Math.abs(value) < 0.01) return (value < 0 ? "-" : "<") + symbol + "0.01";
			const grouped = Math.abs(value).toLocaleString(locale || "zh-CN", {
				minimumFractionDigits: 2,
				maximumFractionDigits: 2
			});
			return (value < 0 ? "-" : "") + symbol + grouped;
		}

		function amountOf(value) {
			const number = Number(value);
			return Number.isFinite(number) ? number : 0;
		}

		function compactTokens(value) {
			const number = Number.isFinite(value) && value > 0 ? value : 0;
			const scaled = (candidate) => (candidate >= 100 ? String(Math.round(candidate)) : String(Math.round(candidate * 10) / 10));
			if (number < 1e3) return String(Math.round(number));
			if (number < 1e6) return `${scaled(number / 1e3)}K`;
			if (number < 1e9) return `${scaled(number / 1e6)}M`;
			return `${scaled(number / 1e9)}B`;
		}

		function fullTokens(value) {
			const number = Number.isFinite(value) && value > 0 ? value : 0;
			return Math.round(number).toLocaleString();
		}

		function formatCost(value, currency) {
			const code = String(currency || "").toUpperCase();
			const symbol = code === "CNY" ? "¥" : code === "USD" ? "$" : `${code} `;
			if (typeof value !== "number" || !Number.isFinite(value)) return `${symbol}--`;
			if (value === 0) return `${symbol}0.00`;
			const magnitude = Math.abs(value);
			const text = magnitude >= 1
				? magnitude.toFixed(2)
				: magnitude.toFixed(4).replace(/(\.\d{2})0+$/, "$1");
			const [integer, fraction] = text.split(".");
			const grouped = Number(integer).toLocaleString();
			return `${value < 0 ? "-" : ""}${symbol}${fraction === undefined ? grouped : `${grouped}.${fraction}`}`;
		}

		function formatCostTotals(totals) {
			if (!Array.isArray(totals)) return "";
			return totals
				.map((entry) => {
					if (!entry || typeof entry !== "object") return null;
					const cost = Number(entry.cost);
					if (!Number.isFinite(cost)) return null;
					return formatCost(cost, entry.currency);
				})
				.filter((text) => text !== null)
				.join(" + ");
		}

		function fill(template, params) {
			return String(template).replace(/\{(\w+)\}/g, (match, name) =>
				params && Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
			);
		}

		function formatClock(timestamp) {
			if (!Number.isFinite(timestamp)) return "";
			try {
				return new Date(timestamp).toLocaleTimeString();
			} catch {
				return "";
			}
		}

		function strings(active) {
			const chinese = String(active || "").toLowerCase().startsWith("zh");
			return {
				locale: active || "zh-CN",
				balance: chinese ? "余额" : "Balance",
				toppedUp: chinese ? "充值余额" : "Topped-up",
				bonus: chinese ? "赠金余额" : "Granted",
				refresh: chinese ? "每 10 秒刷新" : "Refreshes every 10s",
				stale: chinese ? "余额暂时无法刷新" : "Balance refresh failed",
				openApi: chinese ? "点击打开 DeepSeek 开放平台用量信息" : "Open DeepSeek API usage",
				session: chinese ? "本会话" : "Session",
				costTitle: chinese ? "本会话费用估算" : "Session cost estimate",
				costEstimate: chinese ? "估算值，按官方价目表计算；实际以账单为准" : "Estimate from list prices; actual billing may differ",
				costTokens: chinese ? "总 token" : "Total tokens",
				costInput: chinese ? "未命中输入" : "Uncached input",
				costCacheRead: chinese ? "缓存命中" : "Cache read",
				costOutput: chinese ? "输出" : "Output",
				costPeak: chinese ? "高峰" : "Peak",
				costOffpeak: chinese ? "空闲" : "Off-peak",
				costNoPriced: chinese ? "本会话没有可估算价格的 DSH 内置模型" : "No priced built-in DSH model in this session",
				costNoModel: chinese ? "只估算 DSH 内置模型；你在配置中自定义的模型不计费" : "Only built-in DSH models are priced; models you added in your profile are not",
				costStale: chinese ? "费用暂时无法刷新" : "Cost refresh failed",
				costUnpriced: chinese ? "已跳过 {count} 个自定义模型" : "Skipped {count} custom model(s)",
				costUnpricedTokens: chinese ? "其中 {tokens} token 计入总数，但不计入费用" : "{tokens} unpriced tokens are counted in the total but not in cost",
				costRatesDeepSeek: chinese ? "DeepSeek 官方路由按人民币峰谷分时价估算" : "DeepSeek routes use CNY peak/off-peak list prices",
				costRatesUsd: chinese ? "内置第三方提供商按美元价估算" : "Built-in third-party providers use USD list prices",
				updatedAt: chinese ? "更新于 {time}" : "Updated {time}",
				costRefresh: chinese ? "每 10 秒自动刷新" : "Refreshes every 10s"
			};
		}

		function sessionIdOf(props) {
			if (props && typeof props.sessionId === "string" && props.sessionId !== "") return props.sessionId;
			const session = props && props.session;
			if (session && typeof session === "object") {
				if (typeof session.sessionId === "string" && session.sessionId !== "") return session.sessionId;
				if (typeof session.id === "string" && session.id !== "") return session.id;
			}
			return null;
		}

		function createBalancePill(ctx) {
			return react.memo(function BalancePill() {
				const [data, setData] = react.useState(null);
				const [failed, setFailed] = react.useState(false);
				const copy = strings(ctx.locale.getSnapshot().active);

				react.useEffect(() => {
					let cancelled = false;
					let timer = null;
					let inFlight = false;

					const read = async () => {
						if (inFlight) return;
						if (document.visibilityState === "hidden") return;
						inFlight = true;
						const controller = new AbortController();
						const abort = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
						try {
							const response = await fetch(ROUTE, {
								method: "GET",
								cache: "no-store",
								signal: controller.signal
							});
							if (!response.ok) throw new Error(`balance HTTP ${response.status}`);
							const result = await response.json();
							if (cancelled) return;
							if (result?.ok) {
								setData(result.value ?? null);
								setFailed(false);
							} else {
								setFailed(true);
							}
						} catch {
							if (!cancelled) setFailed(true);
						} finally {
							clearTimeout(abort);
							inFlight = false;
						}
					};

					read();
					timer = setInterval(read, REFRESH_MS);
					const onVisibility = () => {
						if (document.visibilityState === "visible") read();
					};
					document.addEventListener("visibilitychange", onVisibility);
					window.addEventListener("focus", read);
					return () => {
						cancelled = true;
						clearInterval(timer);
						document.removeEventListener("visibilitychange", onVisibility);
						window.removeEventListener("focus", read);
					};
				}, []);

				const rows = Array.isArray(data?.balanceInfos)
					? data.balanceInfos.filter((row) => row && typeof row.currency === "string" && row.currency.length > 0)
					: [];
				if (rows.length === 0) return null;

				const amount = rows
					.map((row) => money(amountOf(row.totalBalance), row.currency, copy.locale))
					.join(" · ");
				const breakdown = rows
					.map((row) => {
						const parts = [`${copy.toppedUp} ${money(amountOf(row.toppedUpBalance), row.currency, copy.locale)}`];
						if (amountOf(row.grantedBalance) > 0) {
							parts.push(`${copy.bonus} ${money(amountOf(row.grantedBalance), row.currency, copy.locale)}`);
						}
						return parts.join(" · ");
					})
					.join(" | ");
				const title = `${breakdown} · ${copy.refresh}${failed ? ` · ${copy.stale}` : ""} · ${copy.openApi}`;

				return react.createElement(
					"a",
					{
						className: "dsh-account-balance-pill",
						"data-composer-stat": "balance",
						href: API_URL,
						target: "_blank",
						rel: "noopener noreferrer",
						title,
						"aria-label": `${copy.balance} ${amount} — ${copy.openApi}`,
						style: {
							...OUTER_STYLE,
							color: "inherit",
							textDecoration: "none",
							cursor: "pointer"
						}
					},
					react.createElement(
						"span",
						{ style: PILL_STYLE },
						react.createElement(
							"svg",
							{
								width: 14,
								height: 14,
								viewBox: "0 0 24 24",
								fill: "none",
								stroke: "currentColor",
								strokeWidth: 1.7,
								strokeLinecap: "round",
								strokeLinejoin: "round",
								"aria-hidden": true,
								style: { flex: "none" }
							},
							react.createElement("path", { d: "M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z" }),
							react.createElement("path", { d: "M4 9h16" }),
							react.createElement("circle", { cx: 16.5, cy: 13, r: 0.7, fill: "currentColor", stroke: "none" })
						),
						react.createElement("span", { style: LABEL_STYLE }, `${copy.balance} ${amount}`),
						react.createElement(
							"svg",
							{
								width: 11,
								height: 11,
								viewBox: "0 0 24 24",
								fill: "none",
								stroke: "currentColor",
								strokeWidth: 1.8,
								strokeLinecap: "round",
								strokeLinejoin: "round",
								"aria-hidden": true,
								style: { flex: "none", opacity: 0.7 }
							},
							react.createElement("path", { d: "M14 5h5v5" }),
							react.createElement("path", { d: "M19 5l-8 8" }),
							react.createElement("path", { d: "M18 13v5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h5" })
						)
					)
				);
			});
		}

		function createSessionCostPill(ctx) {
			return react.memo(function SessionCostPill(props) {
				const sessionId = sessionIdOf(props);
				const [data, setData] = react.useState(null);
				const [failed, setFailed] = react.useState(false);
				const copy = strings(ctx.locale.getSnapshot().active);

				react.useEffect(() => {
					setData(null);
					setFailed(false);
					if (sessionId === null) return undefined;
					let cancelled = false;
					let timer = null;
					let inFlight = false;

					const read = async () => {
						if (inFlight) return;
						if (document.visibilityState === "hidden") return;
						inFlight = true;
						const controller = new AbortController();
						const abort = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
						try {
							const response = await fetch(
								`${SESSION_COST_ROUTE}?session=${encodeURIComponent(sessionId)}`,
								{
									method: "GET",
									headers: { accept: "application/json" },
									cache: "no-store",
									signal: controller.signal
								}
							);
							if (cancelled) return;
							if (response.status === 404) {
								setData(null);
								setFailed(false);
								return;
							}
							if (!response.ok) throw new Error(`session cost HTTP ${response.status}`);
							const payload = await response.json();
							if (cancelled) return;
							if (payload?.ok) {
								setData(payload);
								setFailed(false);
							} else {
								setFailed(true);
							}
						} catch {
							if (!cancelled) setFailed(true);
						} finally {
							clearTimeout(abort);
							inFlight = false;
						}
					};

					read();
					timer = setInterval(read, REFRESH_MS);
					const onVisibility = () => {
						if (document.visibilityState === "visible") read();
					};
					document.addEventListener("visibilitychange", onVisibility);
					window.addEventListener("focus", read);
					return () => {
						cancelled = true;
						clearInterval(timer);
						document.removeEventListener("visibilitychange", onVisibility);
						window.removeEventListener("focus", read);
					};
				}, [sessionId]);

				const tokens = data && data.tokens && typeof data.tokens === "object" ? data.tokens : null;
				const total = tokens ? amountOf(tokens.tokens) : 0;
				if (!data || total <= 0) return null;

				const totals = Array.isArray(data.totals) ? data.totals : [];
				const rows = Array.isArray(data.rows) ? data.rows : [];
				const unpriced = Array.isArray(data.unpriced) ? data.unpriced : [];
				const costText = formatCostTotals(totals);
				const label = costText === "" ? `${copy.session} ${compactTokens(total)} tok` : `${copy.session} ${costText}`;

				const titleParts = [];
				if (costText !== "") {
					titleParts.push(`${copy.costTitle}: ${costText}`);
				} else {
					titleParts.push(`${copy.costTitle}: ${copy.costNoPriced}`);
				}
				titleParts.push(copy.costEstimate);
				titleParts.push(
					`${copy.costTokens}: ${fullTokens(total)} (${copy.costInput}: ${fullTokens(amountOf(tokens.inputTokens))} · ${copy.costCacheRead}: ${fullTokens(amountOf(tokens.cacheReadTokens))} · ${copy.costOutput}: ${fullTokens(amountOf(tokens.outputTokens))})`
				);
				for (const row of rows) {
					const parts = [
						`${row.provider}/${row.model} · ${formatCost(Number(row.cost), row.currency)} · ${fullTokens(amountOf(row.tokens))} tok`
					];
					if (amountOf(row.peakTokens) > 0) {
						parts.push(`${copy.costPeak} ${fullTokens(amountOf(row.peakTokens))} tok · ${formatCost(Number(row.peakCost), row.currency)}`);
					}
					if (amountOf(row.offpeakTokens) > 0) {
						parts.push(`${copy.costOffpeak} ${fullTokens(amountOf(row.offpeakTokens))} tok · ${formatCost(Number(row.offpeakCost), row.currency)}`);
					}
					titleParts.push(parts.join(" · "));
				}
				const currencies = new Set(totals.map((entry) => String(entry.currency || "").toUpperCase()));
				if (currencies.has("CNY")) titleParts.push(copy.costRatesDeepSeek);
				if ([...currencies].some((currency) => currency !== "CNY")) titleParts.push(copy.costRatesUsd);
				titleParts.push(copy.costNoModel);
				if (unpriced.length > 0) titleParts.push(fill(copy.costUnpriced, { count: unpriced.length }));
				if (amountOf(data.unpricedTokens) > 0) {
					titleParts.push(fill(copy.costUnpricedTokens, { tokens: fullTokens(amountOf(data.unpricedTokens)) }));
				}
				if (data.updatedAt) titleParts.push(fill(copy.updatedAt, { time: formatClock(data.updatedAt) }));
				titleParts.push(copy.costRefresh);
				if (failed) titleParts.push(copy.costStale);
				const title = titleParts.join("\n");

				return react.createElement(
					"span",
					{
						className: "dsh-account-balance-cost",
						"data-composer-stat": "session-cost",
						title,
						style: OUTER_STYLE
					},
					react.createElement(
						"span",
						{ style: PILL_STYLE },
						react.createElement(
							"svg",
							{
								width: 14,
								height: 14,
								viewBox: "0 0 24 24",
								fill: "none",
								stroke: "currentColor",
								strokeWidth: 1.7,
								strokeLinecap: "round",
								strokeLinejoin: "round",
								"aria-hidden": true,
								style: { flex: "none" }
							},
							react.createElement("circle", { cx: 12, cy: 12, r: 9 }),
							react.createElement("path", { d: "M8.5 8.5 12 12l3.5-3.5M12 12v6M9 14h6M9 16.5h6" })
						),
						react.createElement("span", { style: LABEL_STYLE }, label)
					)
				);
			});
		}

		const inject = ["slots", "locale"];

		function apply(ctx) {
			ctx.effect(() => {
				let style = document.getElementById(STYLE_ID);
				const created = style === null;
				if (style === null) {
					style = document.createElement("style");
					style.id = STYLE_ID;
					style.textContent = STYLE;
					document.head.appendChild(style);
				}
				return () => {
					if (created) style.remove();
				};
			}, "account-balance-pill: styles");

			const BalancePill = createBalancePill(ctx);
			const SessionCostPill = createSessionCostPill(ctx);
			ctx.slots.inject("conversation.composer.dock", () =>
				ctx.slots.register(
					{
						name: "conversation.composer.dock",
						id: "balance",
						order: -10
					},
					BalancePill
				)
			);
			ctx.slots.inject("conversation.composer.dock", () =>
				ctx.slots.register(
					{
						name: "conversation.composer.dock",
						id: "session-cost",
						order: -9
					},
					SessionCostPill
				)
			);
		}

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
