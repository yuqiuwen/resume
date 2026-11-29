# 简历工坊 · Resume Studio

一个纯前端的简历生成器：在线编辑、实时预览、一键导出。所有数据只保存在你自己的浏览器里，不会上传到任何服务器。

在线地址：<https://yuqiuwen.github.io/resume/>

## 功能

- **编辑**：个人简介、工作经历、项目经验、教育背景、奖项证书、技能等板块，支持增删改、复制、拖拽排序、显示/隐藏
- **头像**：上传后可完整显示或拖动裁剪，自动处理 EXIF 方向
- **样式**：4 套模板（素净 / 杂志 / 色带 / 时间轴）、强调色、密度、顶部对齐（居左 / 居中 / 居右）、中英文字体分别配置
- **预览**：单页 / 双页视图、缩放（支持触控板捏合）、自动分页
- **导出**：PDF、PNG 长图 / 按页图片、HTML、JSON 备份
- **本地保存**：编辑内容自动存入浏览器 localStorage，刷新不丢失

## 技术栈

React 19 + TypeScript + Vite 6 + Tailwind CSS 4，无后端。

## 本地开发

需要 Node.js 20+ 和 pnpm 10。

```bash
pnpm install
pnpm dev
```

访问 <http://localhost:5180/resume/>（开发端口固定为 5180）。

其他命令：

```bash
pnpm run build      # 构建，产物在 dist/
pnpm run typecheck  # 类型检查
pnpm run preview    # 预览构建产物
```

## 部署

`push` 到 `main` 分支后，GitHub Actions 会自动构建并部署到 GitHub Pages（见 `.github/workflows/deploy.yml`）。

站点路径为 `/resume/`，配置在 `vite.config.ts` 的 `base` 字段；如果部署到其它路径，只需改这一处。

## 数据说明

数据存储在浏览器 localStorage（key 为 `resume-studio:v1`），与浏览器和域名绑定。换设备或清理浏览器数据会丢失，建议定期用「导出 JSON」备份，换设备时再导入。

项目内置的是虚构示例数据，不包含任何真实个人信息。
