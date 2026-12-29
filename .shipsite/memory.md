# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-17 · 换装引擎在站点服务端跑（浏览器内无可行开源模型），免费首试免登录不设付费墙；付费只在结果出现后强推（P23/P28），Pro 首月 $2.49 为主入口价。 — why: PRD 与调研结论（ev_026/ev_027：IDM-VTON、OOTDiffusion 均为 GPU 流水线，无浏览器路径）；站长明确等待期付费墙弱、出结果后强。 (from run_ef24816a-cde-design)
- 2026-12-15 · Header sign-in is live: <AccountArea /> renders after the Try-the-tool CTA in SiteChrome's SiteHeader, and lib/site-config.json freeFirstLaunch.deferred no longer lists google_sign_in. — why: Owner asked for a homepage sign-in button (orq_rrqrdjz1iy); Google sign-in is now connected on the Worker (GOOGLE_CLIENT_ID/SECRET bound, /api/auth/config answers {"enabled":true,"methods":["google"],"salesOpen":true}), so the earlier 2026-12-15 deferral no lo (from run_80f975af-a68)
- 2026-12-10 · 方向「Red dye fitting room」：染红底 #C9365F、白卡、Instrument Serif 标题；唯一签名是两个上传位之间及结果前后对比上的锯齿缝线。首屏工具卡约 430px 高：左两上传位＋主按钮，右结果区，桌面整屏闭环；手机首屏上半部就是「Your photo」上传位。 — why: 首页渲染实测：上传位 300px 高、结果在下方，手机首个操作落到 511px；且渲染已用完，后续修正只能写进文档由工程师执行。 (from run_fcd333cb-4d1)

## Open issues
- 2026-12-24 · QA keeps finding: commerce:named-plan-cta:checkout:/pricing/ — a checkout link has a missing, unapproved or conflicting plan. Match the control, tier and billing period to the approved contract. Do not default to another — why: it blocked 6 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 6×] (from run_fecef421-0d5-infra-qa)
- 2026-12-15 · QA keeps finding: site-outcome:checkout-manage-missing: the site sells a subscription and its pricing page offers no way to manage or cancel it, on the page or in its menus (a control marked data-shipsite-billing-portal  — why: it blocked 4 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 4×] (from run_69e19666-8de-infra-qa)
- 2026-12-15 · Do not add a header sign-in button (orq_rrqrdjz1iy) while the site is in free-first launch: lib/site-config.json has publicSalesAllowed:false and freeFirstLaunch.deferred includes google_sign_in, so the build check and Q — why: Owner asked for a homepage sign-in button, but the launch rule (no sign-in control before sign-in is connected) outranks it; a repair never turns sign-in on. (from run_095f82f0-f4a)
- 2026-12-15 · Payments: provider is Waffo (not Stripe). backend/pay.mjs (147 lines) is still written for Stripe (PAYMENT_SECRET_KEY, api.stripe.com) so /api/pay/status answers keysBound:false and /api/pay/checkout answers 503 payment_ — why: QA blocked twice on checkout 503 and webhook 503; next run must rewrite pay.mjs against the Waffo SDK (GraphQL introspection works: query __type for CheckoutResource etc.) instead of rediscovering the provider. (from run_7996a7af-59d)
- 2026-12-15 · QA keeps finding: commerce:google-sign-in: the Google sign-in control is on the page but never visible to a visitor — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 3×] (from run_19bde6fb-0fd-infra-qa)
- 2026-12-15 · QA keeps finding: semantic:backend:visitor-link:/api/pay/checkout?plan=pro:the link "Buy Pro — $7 a month" to /api/pay/checkout?plan=pro on /pricing/ answers HTTP 503 application/json {"error":"payment_not_connected"}: t — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_e8a59b62-f62-infra-qa)
- 2026-12-15 · QA keeps finding: site-outcome:payment-webhook: POST /api/pay/webhook answered 503 to a order.completed event with a wrong signature: that is the route failing, not a refusal (the provider would retry it). Check the sign — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_e8a59b62-f62-infra-qa)
- 2026-12-15 · QA keeps finding: commerce:site-payment-redirect: the site's checkout session (GET /api/pay/checkout) did not reach Waffo's hosted checkout (at /api/pay/checkout, HTTP 503): {"error":"payment_not_connected","message":"Pa — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_e8a59b62-f62-infra-qa)
- 2026-12-15 · Cloudflare zone aiclothswap.org added 2026-XX pending; nameservers aleena.ns.cloudflare.com and alex.ns.cloudflare.com must be set at the registrar by the owner; no Workers route/DNS/Email Routing/NEXT_PUBLIC_SITE_URL ch — why: Task run found no existing zone and created it (id fea5f87599d7c014f68fa7a81824d848); instruction forbids any other domain setup until the zone is active. (from run_088279ee-279)
- 2026-12-10 · 站点事实表把付费额度写成「20 cloud songs」「5 cloud songs」，是模板残留；冻结文案与设计都写作 cloud swaps（Pro $7/月 20 次、年付 $70、一次性包 $3.99 五次），数字不变，站长需把事实表用词改正。 — why: 事实表与冻结文案的用词不一致，构建检查按事实表逐页核对时会误判。 (from run_4437ca63-d49)
- 2026-12-10 · 首页渲染（run 本轮）量到并已写进文档、待工程师执行：手机上「Remove」链接触发横向滚动、主按钮落到 984px、结果在 1481px；桌面 Remove 被缝线盖住、对比缝线手柄被裁 4px、上传位缺拖拽经过态、对比滑块缺可见数值。 — why: render_draft 的 measured_broken 实测；本设计只有一次渲染，修正只能由工程师按 variant_defaults.tool 和 visual_recipe 执行，构建检查复测。 (from run_4437ca63-d49)
- 2026-12-10 · 首页渲染实测（2026-12-10）：手机端页眉链接溢出、未就绪主按钮对比不足、缺错误态。设计文档已改为手机菜单抽屉、上传位上下叠放、白底描边的未就绪按钮和上传位/结果区的错误态；工程师按文档执行并让构建检查复测。 — why: render_draft 的 measured_broken 在 390 宽下报横向滚动、首个操作在 494px、主按钮 2.8:1；本设计只有一次渲染，修正只能写进文档。 (from run_9ce1cf85-0eb)
- 2026-12-10 · PRD 承诺句 265 字符超过工具 jtbd 上限 240：逐字复制会报 tool-spec-promise-overlong，改写又报 promise-uncovered。设计阶段无法消除，需站长在 lib/site-config.json 把承诺句和 jtbd 同时改为同一句 ≤240 字符。 — why: 连续两轮设计（run_5aed0ac9-780）check_design 都只剩这一项，工具输入与验收本身有效。 (from run_fcd333cb-4d1)
- 2026-12-10 · The home tool spec is caught between two gate rules: the PRD promise sentence is 265 characters and must be copied verbatim as the tool's jtbd, but a jtbd is capped at 240. A shorter wording fails as a rewording. The des — why: check_design returned tool-spec-promise-overlong and tool-spec-promise-uncovered for the same field in this run. (from run_5aed0ac9-780-design)

## Lessons
- 2026-12-29 · 本站内容盒一律用色阶分层（surface 一档），不用 1px 描边盒；上传区虚线描边作为表单可供性唯一保留。渲染曾测出 [design-tell:outlined-box]（4 个 1px 描边盒）判原创性阻断。 — why: render_draft measured_broken 实测；工程师须沿用色阶分层而非描边。 (from run_de1b0d5c-f41-design)
- 2026-12-29 · 契约校验器要求 --text 在 background 与 surface 两种底面上都 ≥4.5:1：染红底 #C9365F 配深字方案因此改为浅胭粉地 #FBEDEF + 白工作台 + 染红 #8F1D3E 强调。 — why: 本站设计阶段 check_design 实测返回后调整色彩才通过。 (from run_de1b0d5c-f41-design)
- 2026-12-17 · 缝线签名 SVG（锯齿 seam）必须写 fill="none" stroke="#F7CE5B" stroke-width="3"，漏写 fill 会渲染成黑色实心三角带；工具卡与面板一律靠色阶分层，静止元素禁止 box-shadow，拖放区用 2px 虚线边、有文件时改实线。 — why: 首页渲染实测 [design-tell:shadow] 与 1px 描边框告警；锯齿第一次渲染时默认 fill 把签名画成了黑块。 (from run_ef24816a-cde-design)
- 2026-12-15 · taste-hairline on this site is fixed at the root in app/globals.css (~lines 219–241): `.acw-tool details` and `.acw-faq details` drop the kit's 1px rules (separation by space/tone only); live production and preview both  — why: QA's ver_581ba924-f4a re-check counted 9 hairlines (details.ss-tool-more + bare details) that frame.css 323–332 draws; the globals.css overrides predate the finding and beat the kit's :where() specificity — do not re-investigate or re-fix. (from run_3ec2a6c1-bea)
- 2026-12-15 · Waffo API notes: .d.ts at node_modules/@waffo/pancake-ts/dist/index.d.ts documents OnetimeProductsResource/SubscriptionProductsResource (multi-currency prices), CheckoutResource (anonymous + authenticated sessions; USD i — why: Cost turn 5 several read rounds; the SDK surface is the fastest path for the pay.mjs rewrite. (from run_7996a7af-59d)
- 2026-12-15 · 首屏白卡工具台必须是一张有边界的卡：两个上传位、缝线、主按钮、结果区全部在卡缘内，桌面两列 grid（左 340px 上传列）实测才会不散卡；页眉品牌 nowrap、手机一个菜单按钮，否则 390 横向溢出（实测 474px）。 — why: 2026-12 设计渲染实测：上传位与结果区溢出白卡散成两张卡，页眉品牌换行成三行、手机横向滚动 474px；修正已写进 design_system.first_screen_brief 与 Components 段。 (from run_6059ad4d-444-design)
