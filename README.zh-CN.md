# MonkeyMoa Film

**在浏览器里剪辑，素材留在本机 — [film.monkeymoa.com](https://film.monkeymoa.com)**

[English](README.md)

MonkeyMoa Film 是一款本地优先的浏览器视频剪辑器。在桌面或手机浏览器中打开即可导入素材、在多轨时间线上剪接、添加文字、音频和特效，并把 MP4 或 WebM 直接导出到本机。无需账号、无需上传、无需安装。

## 开始剪辑

1. 打开 [film.monkeymoa.com](https://film.monkeymoa.com)。
2. 选择 **Vertical / Horizontal / Square** 画幅并点击 **Start creating**；也可以浏览模板、新建空白项目，或打开电脑里保存的项目。
3. 拖入或点击 **Import** 导入素材。素材只在浏览器内读取和处理。
4. 使用时间线、预览、属性检查器、特效、文字、调色和音频工具剪辑。
5. 点击 **Export** 导出 **MP4**（H.264/H.265）或 **WebM**（VP8/VP9/AV1）。

## 保存与再次打开

- **自动保存：** 编辑时项目会保存在本机浏览器的 IndexedDB 中，欢迎页的 **Recent projects** 可以重新打开。
- **保存到电脑：** **File → Save project…**（Ctrl/Cmd+S）将项目写成 `.oreel` 文件；打开时也接受 `.openreel` 文件。
- **从电脑打开：** **File → Open project…**，或欢迎页的 **Open project from PC**。
- **便携备份：** 顶部 **Backup** / **File → Project backup** 会把项目和素材打包为 `.oreelpack`，方便换电脑。

浏览器存储属于当前浏览器配置文件；清除站点数据可能会删除自动保存和素材，请为重要项目保留 `.oreel` 文件和备份。

手机浏览器会使用触屏优先的手机工作区：项目首页、竖向预览、双指缩放时间线、底部工具栏、完整工具面板，以及字幕与导出底部面板。点击顶部的项目名称打开 **项目菜单**，其中有 **Save project**、**Open project…**、**Project backups**、重命名和新建项目。手机竖屏与横屏均可使用。

## 隐私优先

- **没有账号。** 此版本没有登录、注册或云端工作区。
- **不向服务器上传素材。** 导入、预览、处理与导出都在浏览器中进行，导出的文件由你选择保存位置。
- **没有分析统计。** 上游的 PostHog 初始化已移除，`useAnalytics` 为空操作，也不会读取任何分析密钥。
- **在线功能已关闭。** `apps/web/src/config/features.ts` 中的 `ONLINE_FEATURES_ENABLED = false` 隐藏了 AI 聊天/自带密钥设置、AI 生成、协作房间、云模板/账户设置以及应用商店/桌面版下载提示。上游代码仍保留以兼容，但浏览器界面中没有入口。

部分可选的本地辅助功能（例如本机自动字幕、语音增强）首次使用时会下载模型文件，音频/视频仍在本机浏览器中处理。

## 开发

```bash
pnpm install
pnpm dev
pnpm --filter @openreel/web typecheck
pnpm build
pnpm --filter @openreel/web preview
```

内部包名（`@openreel/*`）、协议 ID、存储键以及 `.oreel` / `.openreel` 项目扩展名保持不变，以保持兼容。完整的关闭项列表见 [LOCAL-FIRST.md](LOCAL-FIRST.md)。

## 署名与许可

**Built on OpenReel Video (MIT) — https://github.com/augani/openreel-video**

MonkeyMoa Film 是 [OpenReel Video](https://github.com/augani/openreel-video) 2.0.1 的独立分支，遵循 MIT 许可证。与 OpenReel Video 项目及其贡献者没有关联，也不受其认可。

上游版权声明：Copyright (c) 2024-2026 Augustus Otu and Contributors，完整 MIT 文本见 [LICENSE](LICENSE)。更多说明和第三方声明见 [NOTICE](NOTICE)。
