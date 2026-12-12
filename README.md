# Freemy

[**Explore Freemy**](https://freemy.ai/?utm_source=github&utm_medium=referral&utm_campaign=weekly-picks) · [中文画廊](https://freemy.ai/zh/?utm_source=github&utm_medium=referral&utm_campaign=weekly-picks) · [Submit a creation / 投稿](https://github.com/freemyai/website/issues/new?title=Creation%20submission%3A%20&body=Creation%20name%3A%20%0AExperience%20URL%3A%20%0ACreator%3A%20%0AHow%20AI%20was%20involved%3A%20%0ASources%3A%20) · [RSS (EN)](https://freemy.ai/feed.xml) · [中文 RSS](https://freemy.ai/zh/feed.xml)

[![Editor selections on Freemy](assets/og/home.jpg)](https://freemy.ai/?utm_source=github&utm_medium=referral&utm_campaign=weekly-picks)

**Try one line, three ways.** Draw a melody, wipe the mist off a cold glass, then make a smiling sun blink in a flipbook. [Open the three browser experiments](https://freemy.ai/en/collections/one-line/?utm_source=github&utm_medium=referral&utm_campaign=theme-guide) · [一条线，三种玩法](https://freemy.ai/collections/one-line/?utm_source=github&utm_medium=referral&utm_campaign=theme-guide)

[Browse open-source works](https://freemy.ai/en/explore/?open_source=1&utm_source=github&utm_medium=referral&utm_campaign=open-source) to find the original repositories, authors and license notes. Have a creation to share? Include a public demo and a first-hand account of how AI helped in your issue.

Freemy 是一个双语 AI 创意作品画廊。访客可以先看真实作品画面，再直接前往创作者的原站体验。根路径显示英文，中文首页为 `/zh/`；英文内容路径仍以 `/en/` 开头，英文首页别名 `/en/` 在部署时重定向至根路径。

## 本地运行与验证

需要 Node.js 20 或更新版本。二维码生成器作为固定版本的本地素材随网站发布，不请求外部二维码服务；Playwright Core 用于浏览器验收，HTML/XML 解析器用于构建产物审计。

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run share:check
npm run build
npm run share:audit
npm run seo:audit
python -m http.server 4177 --directory dist
npm run test:browser
```

浏览 `http://localhost:4177`。`typecheck` 为兼容旧命令而保留，实际执行的是内容数据校验，并非 TypeScript 类型检查。浏览器验收使用本机 Edge；可用 `FREEMY_BROWSER_PATH` 指定其他 Chromium 可执行文件。截图默认保存到仓库旁的 `freemy-preview-checks/seo` 目录，可通过 `FREEMY_QA_DIR` 改位置。静态审计报告保存在 `reports/seo/`；部署后可用 `npm run seo:live -- --base https://freemy.ai --limit 20 --concurrency 2` 抽查公开页面。

Windows PowerShell 若通过 `npm.ps1` 丢失传给脚本的选项，请改用 `npm.cmd run seo:live -- --base https://freemy.ai --limit 20 --concurrency 2`，或直接运行 `node scripts/check-seo-live.mjs` 并传入相同选项。

## 内容与媒体

- `data/gallery.json`：首页 AI 作品及双语内容、作者、作品入口、AI 创作来源、真实预览和检查记录。
- `data/works.json`、`data/legacy-locales.json`、`data/references.json`：保留的早期作品、翻译与其他参考。AI 创作方式未确认的作品放在“灵感参考”，不作为 AI 首页精选。
- `data/types.json` 和 `data/taxonomy.json`：前台作品类型和保留的学科主题。`data/collections.json` 定义合集。
- `data/candidates/` 及外部 Grok 结果不会自动进入构建。编辑时核对作品、来源和画面，再将可展示内容加入 `gallery.json`。把 `verification.availability` 设为 `unavailable` 会使作品退出首页画廊。
- `assets/media/` 保存从实际作品界面捕获的预览与一段可按需播放的短片。记录中的 `media.provenance` 保存原站、捕获日期和方式；图片尺寸变体会被明确复制到构建产物。
- 作品的登录、价格、语言、设备兼容性和交互检查分开记录；没有确认时保持未知。AI 工具或创作者信息应有可追溯来源。

截图脚本只处理代码中列出的公开网址，使用独立浏览器上下文，不作为生产环境的任意网址抓取服务。运行 `node scripts/capture-previews.mjs` 后，可用安装了 Pillow 的 Python 运行 `python scripts/prepare-media.py` 生成图片变体；发布前检查画面是否完成加载。

Grok 已核验的截图可从本机 outbox 放到 `assets/media/<slug>.jpg`；使用 `python scripts/prepare-media.py <slug>` 可以只生成该作品的变体，避免重写其他预览。记录捕获方、日期与作品来源，并在发布前检查截图与作品是否一致。

Quantum Eraser、Ocean Currents、SVT 3D、BEE-X9 和 The Last Hexagon 的截图会自动补齐至 16:10，避免展示时裁掉两侧内容；Ocean Currents 的原始截图还会去掉边缘留白。更换截图时，应重新核对画面及记录的尺寸。

## Community submissions / 社区投稿

Made or discovered an interactive AI creation? [Submit a creation](https://freemy.ai/en/submit/) via GitHub, or [view public submissions](https://github.com/freemyai/website/issues). We review the queue every three days and credit creators when eligible works are featured. Include the original experience URL, creator, short description, AI involvement, and source or license information if available. Please do not post private information.

欢迎自荐或推荐有趣的 AI 网页作品：[提交作品](https://freemy.ai/submit/) 或 [查看社区投稿](https://github.com/freemyai/website/issues)。每三天核查，真实体验和来源核验通过后署名收录。维护流程见 `docs/community-submissions.md`。投稿入口打开本仓库的公开 GitHub Issue；网站本身不保存投稿数据。`vercel.json` 将 `dist` 配置为 Vercel 构建输出。

页面接入 Vercel Web Analytics 与 Speed Insights；访问和性能数据由 Vercel 收集，相关说明见网站隐私页。

每个已发布作品的分享别名记录在 `data/share-aliases.json`，不能因标题或原站变化而改名或重复分配。新作品收录后需补充登记，并运行 `npm run share:sync`；构建只检查规则，不会在 Vercel 读取配置后悄悄改写路由。`npm run share:export` 会在仅本地的 `reports/share/` 生成双语分享清单，不放入公开网站。联系邮箱统一由 `src/site-config.mjs` 提供。上线检查与回滚边界见 `docs/share/`。

分享图从已核验预览离线生成：安装 Python 和 Pillow 后运行 `node scripts/generate-og.mjs`。网站构建使用仓库中已有的图片，不依赖 Pillow；新作品暂时没有专属分享图时，会使用该作品自己的预览。语言路由、统计配置及站长平台交接分别见 `docs/seo/`。
