# Freemy 策展与增长运营

基线（北京时间 2026-11-02 至 2026-12-01 的完整自然日）：Vercel 445 访客估计、1918 页面浏览、174 个原站点击访客估计和 375 次原站点击；可识别的 t.co 引荐页面浏览 20 次。目标：以每月 1500 访客为阶段目标（不是承诺），同看原站点击访客、来源、分享和回访的变化。访客是 Vercel 估计，事件不可简单相加为去重访客或漏斗，原站点击不等于完成体验。QA 数据不得计入运营指标。

## 每日策展

1. 从 GitHub 最新 main 和正式站目录读取作品、异常库与已核验来源，按作品及体验 URL 去重。Grok 每个自然日只派发一次新的发现任务；明确区分 HTTP 受理与真实交付。
2. 优先寻找安全、非敏感的互动艺术、网页解谜、数学、语言、音乐及体验式创意工具。要求实际公开浏览器体验、真实截图、原作者和 AI 创作依据，中英文描述；开源只在核验许可证和对应源码范围后标记。不能证明或暂时打不开的留待审核。
3. 先验收核心互动和使用限制，再更新策展。`src/curation.mjs` 把符合 AI 展示要求且已测核心互动的作品归为 A；编辑手选的 S 级为更值得推荐的体验，B 为页面渲染过但交互未完成的作品，其他待核验。评级表示当前证据与编辑选择，不保证全部功能或所有设备。
4. 手机测试优先新收录和首页作品，记录真实端或触屏模拟、日期、浏览器、尺寸、操作前后状态和真实截图。在 `data/mobile-verification.json` 按作品唯一 ID 维护当前证据；只有成功核心操作才使用 `tested_supported`，模拟与物理设备严格区分。一次环境失败记 unknown，不误判下架。原站地址变化后必须重测。

## 每周首页与推广

- 每周按北京时间最近 7 个完整自然日核对 Vercel `experience_open` 事件，排除 `qa:`，按 `eventData/work_id` 分组并使用 `visitors` 而非单纯点击量。更新 `data/home-curation.json` 的实际起止日期和选中作品的真实访客数；仅选已确认核心互动且仍可用的安全创意作品，去重。不要把精选子集称为全站榜单。不足量可以少展示，不伪造数据；查询失败保留已标日期的旧快照并报告。编辑精选和近期精品每组最多 4 件，总数不超过 12，保持类型多样性。
- 不自动发布、群发或重复回复。审阅 Grok 的候选草稿，按原作者及作品特点写有价值的个性化内容；检查历史台账、原站状态和用户本轮授权。推广链接直接使用 Freemy 的稳定详情或专题页面，保持创作者署名。没有获得明确发送许可时只准备草稿。
- 标准 UTM 采用固定小集合，示例：`https://freemy.ai/en/collections/ai-web-experiences/?utm_source=x&utm_medium=social&utm_campaign=weekly-picks`。渠道：`x/social`、`reddit/social`、`bluesky/social`、`newsletter/email`、`creator/referral`；活动：`weekly-picks`、`work-spotlight`、`open-source`、`theme-guide`。不要放账号、邮箱、搜索词或任意用户文本。
- Vercel 自定义 `campaign_arrival` 只记录有效固定分类及语言/页面位置；`campaign_experience_open` 统计标签页内 30 分钟的推广分类下的作品原站点击（一般作品点击事件另带作品 ID），不记录个人标识。私有 `/api/insights` 的推广渠道面板按语言和页面统计到达及近期原站点击次数，排除 QA；不能当作独立访客、因果归因或作品完成量。用真实运营报告对比每周访问、原站点击访客、来源和专题/分享使用；如成本异常，保留现有团队 $20 提醒，不自动暂停部署或增加付费资源。

## SEO 和可用性

- 维护 5 个新增主题合集的真实内容、作者和源码记录、双语元信息与社交封面；在现有作品里扩展有质量的关联推荐。新增内容前运行 `npm test`、`npm run lint`、`npm run typecheck`、`npm run build`、`npm run seo:audit`、`npm run share:check`。
- 每三天按 `docs/availability-operations.md` 巡查所有原站（不只首页精选），异常按证据记录，必要时下架但保留原始详情与分享历史；逐步补测尚未有交互/手机证据的作品。
- 每三天按 `docs/community-submissions.md` 独立巡查 GitHub 社区投稿与 PR；核验、去重、收录后在原 Issue 留正式详情链接，避免重复回复或盲目合并。
- Google Search Console 需要站点所有者授权；接通后提交 `https://freemy.ai/sitemap.xml`，每周观测实际索引量、覆盖问题、查询词、CTR 和页面点击。现有 SEO 静态/线上检查只能证明技术信号，不代表已收录、排名或流量。

## 站外访问和回访

- 英文 /feed.xml、中文 /zh/feed.xml 从当前画廊按收录日选取最近 20 件可用且实测核心交互的作品。每次构建刷新，GUID 固定。GitHub README 的首图引用同仓库首页分享图，编辑精选换图时一并更新。
- 在既有固定活动类别下增加 github/referral、friend/referral、rss/feed。用 campaign_arrival 和 campaign_experience_open 按类别看标记链接的到达与 30 分钟内原站点击。可用自定义事件即可，无需开通按 UTM 查询的套餐。
- collection_copy 只在复制成功时计数。newsletter_expand 为展开邮件区域，newsletter_request 仅表示订阅请求收到成功响应，不等于新增或确认订阅。feed_open 为站内点击 RSS 链接，不等于阅读器订阅。四类事件仅有固定 placement，全程排除 qa:，不得携带邮箱、表单内容或任意 URL。运营数据用 Vercel 事件汇总读取。
- 分享给朋友的合集链接使用 friend/referral 和 theme-guide。所有分享都由访客自行选择发送。已发布的主题页在某件作品后续下架时，应同步调整介绍、展示图和 README。

## Freemy 灵感磁带

每周在生产环境按 `eventData/placement` 汇总 `tape_action`，排除 `qa:`。按语言查看事件次数和可用的访客估计。无需保存或比对任何人的礼物链接。

- `nav`、`banner`、`pick` 分别代表导航、首页邀请和详情页选曲。对照制作页访问和 `make-now`、`make-daily` 判断入口和制作流程是否有用。
- `copy`、`poster`、`share` 代表复制成功、生成海报和系统分享返回。分享是否带来访问，要另看 `receive`（礼物链接打开）和 `track-1` 至 `track-3`（拆开作品）。外站点击单独统计 `experience_open` 的 `zh:mixtape:mixtape` 和 `en:mixtape:mixtape`。
- `return` 只统计每天模式在同一浏览器首次播放日之后重开链接，`reply` 统计点击回送。事件可重复，制作者自测也可能打开链接，不能直接推算新增用户或精确留存率。
- `cover-yes` 和 `cover-no` 是分享操作后自愿反馈的票数。分开列出总样本和两类票数，不能据此推断销售收入。当前没有付费入口。

作品在 `assets/tape-core.mjs` 的 `trackIds` 中按位置编码，只能追加，不可重排或复用。下架由构建时的可用性条件过滤，旧链接打开时自动替换缺失作品。插画调整后用 `node scripts/generate-mixtape-art.mjs` 更新封面。按现有浏览器测试方式在本机 4177 端口提供 dist 后运行 `node tests/mixtape-browser.mjs`。

## Freemy Originals

首周单列英文 `/originals/`、中文 `/zh/originals/` 及日历、挑战、盲盒、邮局入口，查看各自的访问和来源。按 `eventData/placement` 汇总 `original_action`，剔除带 `qa:` 前缀的数据。记录真实样本量，未查到的数据标明缺失。不同页面和不同事件的访客估计不能直接求和。

| 页面 | 观察的操作 | 解释 |
| --- | --- | --- |
| daily | reveal、past、revisit、return、gift | 翻开今天、补看、再次点击已盖章日期、以前在本机手动翻过且今天首翻、选中作品做卡。自动恢复画面不计翻开 |
| duel | begin、complete、receive、compare、rematch | 开始、完成、打开挑战或结果、查看双方比分、选择新题。链接可改分，适合朋友间娱乐 |
| capsule | draw、redraw、receive、mix | 初次抽取、换一组、打开他人分享的组合、带入磁带 |
| cards | make、receive、unseal、reply、poster、print-yes、print-no | 封卡、打开链接、拆封、回赠入口、导出、两种实体印刷意向。票数只说明回答者的偏好 |

各入口的 copy 和 share 分别统计复制成功和系统分享返回。单独查看礼物链接打开和 `experience_open` 中形如 `zh:cards:cards` 的原站点击。不要将复制、回赠入口或链接打开当成已送达、已完成回赠或新访客。禁止采集留言、卡片或邀请链接、分数、日期和访客标识。

日历和盲盒共用磁带的有效作品。核对每日选择和每种时间、心情组合，下架优先，必要时补充同类已核验作品。贺卡的印刷日期不影响开封。各类插画修改后运行 `node scripts/generate-originals-art.mjs`，在本机服务上运行 `node tests/originals-browser.mjs` 检查两端交互。

## 导览与 Freemy Studio

按北京时间完整 14 天与前一等长周期比较。只看生产环境，事件排除 `eventData/placement` 以 `qa:` 开头的记录。访客按目标事件整体查询去重，不能把各入口访客相加。按来源域名单列搜索与 AI 引荐，空来源保留为未知。引荐量无法说明搜索曝光、排名或回答引用次数。

- 观察点过原站的访客占全站访客的比例，结合绝对人数判断。按作品看 `experience_open` 的 `detail-image`（海报）与 `detail`（主按钮），检查原有点击是否只是换了入口。
- 分开统计 `interactive-paper`、`browser-design-tools` 的中英文访问量和 `collection_open`。从 `related_click` 中分出 `comparison`（导览表格），避免与旧相似作品入口混算。
- 定制服务事件仅用 `语言:页面类型:位置` 区分来源与方向。按下表依次排查访问、样例吸引力和询价意向。事件互相独立，不推断同一人的连续行为。

| 事件 | 位置 | 含义 |
| --- | --- | --- |
| studio_open | footer、work、guide | 选择进入定制服务区 |
| studio_sample | demo、gift、collection | 打开挑战、贺卡、磁带样例 |
| studio_inquiry | demo、gift、collection | 点击某一方向的邮件询价 |

询价按钮调用本机邮件应用。以收到的带有 [Freemy Studio] 主题的有效来信为线索，另记人工报价、签约、实收与交付成本。直接联系的来信也需核对，按项目去重。不要将来信、预算或邮箱写入分析事件或公开仓库。报价前先核实需求范围和交付条件，付费项目不影响免费投稿、收录或排序。
