# 时间管理 - 项目指南

## 概述

Windows 桌面倒计时应用，Electron + Vue 3 + Pinia 架构。薄荷绿配色风格（Mint Pop）。

## 关键架构

- **双窗口**：主窗口（看板 `App.vue`）+ 悬浮球（`MiniApp.vue`），独立 HTML 入口，通过 IPC 同步计时器状态
- **主进程** `electron/main.js`：管理窗口生命周期、系统托盘、IPC 路由、`switchToMini()`/`switchToMain()` 切换逻辑
- **预加载** `electron/preload.js`：contextBridge 暴露 `window.electronAPI`，所有 IPC 通信经此桥接
- **状态管理** `src/stores/timer.js`：Pinia store 管理计时器全部状态，每 200ms tick 同步到悬浮球
- **Vite 多入口**：`vite.config.js` 配置 `index.html` + `mini.html` 双入口构建

## 开发命令

```bash
npm run electron:dev    # 开发模式（Vite + Electron 并行启动）
npm run electron:build  # 打包安装程序（输出到 release/）
node scripts/generate-icon.js  # 重新生成应用图标
```

## 设计规范

- 主色 accent: `#06B6A4`，环渐变: `#12C9A6` → `#FFC93C`，强调色: `#FF4D8D`
- 字体：Fredoka（数字/标题）+ Nunito（正文/标签），通过 Google Fonts CDN 加载
- 主窗口 340px 宽，圆角 28px；悬浮球 72px 圆形
- 图标统一：薄荷绿圆角方块 + 白色五角星，`createAppIcon(size)` 程序化生成

## 注意事项

- Windows 10 下 `transparent: true` 必须配合 `hasShadow: false` 才能正常显示圆角透明窗口
- 悬浮球使用 JS mousedown/mousemove 实现拖拽（非 `-webkit-app-region: drag`），以同时支持单击展开和拖拽移动
- `requestSingleInstanceLock()` 防止重复启动，第二实例自动聚焦已有窗口
- `lastTimerState` 缓存最新计时状态，确保悬浮球窗口首次加载时获得正确数据
- 主窗口隐藏后计时器仍在运行（webContents 不暂停），专注时长持续累计
- 统计数据存储在 `localStorage`，按日期区分今日/累计
