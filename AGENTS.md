# AGENTS.md

## Project Overview

这是一个高性能、响应式摄影画廊网站，用于展示个人摄影作品。性能优先，零运行时 JavaScript，图片自动优化为现代格式。

## 技术栈

- Framework: Astro（静态生成）
- Styling: Tailwind CSS
- Image Optimization: Astro Image 组件 + sharp
- Transitions: View Transitions API（Astro 内置）
- Content Management: Astro Content Collections
- Deployment: Vercel / Netlify
- Package manager: pnpm

## 常用命令

- 安装依赖：`pnpm install`
- 启动开发环境：`pnpm dev`
- 构建：`pnpm build`
- 预览构建产物：`pnpm preview`
- 添加内容集合图片后类型生成：`pnpm astro sync`

## 开发规则

- 新增图片后必须同步更新 Content Collection 条目，确保 `width` 和 `height` 信息准确，防止 CLS。
- 不要随意新增 JavaScript 运行时依赖，除非确实无法用纯 CSS 或 Astro 内置功能实现，新增前必须说明原因。
- 所有图片必须通过 Astro 的 `<Image />` 组件或封装组件输出，不得直接使用 `<img>` 标签（除 fallback 外）。
- 修改布局或样式后，必须在手机（375px）、平板（768px）、桌面（1280px）三个断点下检查瀑布流列数和间距是否正常。
- 不要修改 `src/content/gallery` 下的 `schema` 字段名称，除非明确要求。
- 大型重构（如更换布局方式、迁移到其他框架）必须先给方案，再执行。
- 不要自动提交 Git，除非我明确说“提交”。

## 审查规则

- 重点检查：图片是否均带有正确的 `srcset` 和 `sizes` 属性，是否提供 WebP 格式，是否设置 `loading="lazy"` 和 `decoding="async"`。
- 确保无布局偏移：所有图片容器必须预留宽高比（width/height 属性或 aspect-ratio）。
- 检查首页是否有合理的 `<link rel="preload">` 用于首屏关键图片，且携带 `imagesrcset` 和 `imagesizes`。
- 确认部署配置中包含静态资源长缓存策略（图片 `max-age` 一年，`immutable`）。
- 检查 `sitemap.xml` 是否自动生成并包含所有图片详情页。
- PR 描述必须包含：主要改动点、Lightroom 或 DevTools 性能评分对比、多设备截图、回滚风险。