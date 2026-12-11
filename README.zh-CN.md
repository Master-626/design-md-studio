# design-md-studio

**给界面一个清晰的设计主张。** 在浏览器里编辑 `DESIGN.md`，实时预览示例落地页，并用可解释的本地规则检查常见的模板化设计模式。

| 常见的模板化起点 | 更有主张的设计方向 |
| --- | --- |
| ![紫蓝渐变与重复卡片的原创演示页面](docs/before.png) | ![采用 Warm Paper 预设的原创示例页面](docs/after.png) |

纯静态 · 无需 API key · 无后端 · MIT 开源 · **AI 辅助开发**

[English](README.md) · [规则说明](docs/checker-rules.md) · [架构和数据格式](docs/architecture.md)

## 快速运行

推荐 Node.js 24，最低版本为 22.12.0。

```sh
npm ci
npm run dev
```

打开 **http://127.0.0.1:5173/design-md-studio/**。若端口被占用，以终端输出的地址为准。

```sh
npm run build
npm run preview
```

生产预览地址为 **http://127.0.0.1:4173/design-md-studio/**。构建产物位于 `dist/`；需要通过 HTTP 服务访问，不支持直接双击 HTML 文件运行。

## 功能

- **双向编辑**：可视化修改颜色、字体与字号比例、间距、圆角、阴影、动效，共 24 个 token；也可以直接编辑 YAML frontmatter 和 Markdown 设计说明。无效源码会保留，预览继续显示最近一次有效设计。
- **完整预览**：原创示例页面包含首屏、功能、价格和页脚，可切换桌面与移动尺寸。示例产品与价格均为虚构。
- **四种原创预设**：Swiss Editorial、Brutalist Mono、Warm Paper、Industrial Grid，全部可继续编辑。
- **本地设计检查**：粘贴或导入 HTML/CSS，九项确定性规则给出 0–100 分、证据和一行修改建议。内置模板化示例为 100 分，另一份简洁示例为 0 分。
- **导出**：`DESIGN.md`、CSS 自定义属性、Tailwind v3/v4 兼容片段、包含完整设计快照的编码代理规则，以及供脚本读取的 `design.json`。
- **工作区**：设计草稿在浏览器允许时保存到 `localStorage`，支持当前会话内撤销/重做、导入、下载和重置。

![设计编辑器和实时预览](docs/studio.png)

## 分数与隐私

分数只表示若干常见设计模式是否同时出现，不能证明作品由 AI 生成，也不是审美、原创性或无障碍质量的认证。检查器不渲染用户 HTML，不执行脚本，不抓取网站，不读取外链样式或计算最终 CSS。应用预览只使用自身模板和经过验证的设计 token。应用预设不会自动改写粘贴的任意网页。

生产应用加载静态资源后在本地工作，无账号、API 调用、代理、分析统计、遥测或远程字体。设计检查输入与撤销历史仅保存在内存中。上传前请确认材料由你拥有或已经获得使用许可。重置会清除保存的草稿；重要内容请主动下载。

`DESIGN.md` 最多 120,000 字符，其中 YAML 最多 16,000 字符、Markdown 说明最多 100,000 字符。检查器输入最多 250 KiB UTF-8 数据。可视化编辑与导出会规范化 YAML 格式，Markdown 说明内容保持不变。本版不包含可选的截图生成设计、模型重写与 API 提供商功能，也不安装离线缓存 service worker。

## 验证与截图

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run screenshots
```

`lint` 是严格 TypeScript 类型检查。Linux 上可以用 `npx playwright install --with-deps chromium` 安装浏览器及系统依赖。浏览器测试自动启动生产预览服务器；截图脚本重新生成 `docs/` 中的 PNG。

CI 在 Linux 和 Windows 的 Node.js 24 上执行类型检查、单元测试与构建，在 Linux 上执行浏览器测试。Pages 部署流程会在每次推送到 `main` 时运行，也可在 **Actions** 中手动触发；PR 不会发布站点。后续创建 `Master-626/design-md-studio` 仓库并推送代码后，需要先在 Pages 设置里把来源选为 GitHub Actions。默认路径为 `/design-md-studio/`。

代码、规则、预设与文案为本项目原创，采用 [MIT 许可证](LICENSE)。
