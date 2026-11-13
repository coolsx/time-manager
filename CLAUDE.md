# 自动关机 - 项目指南

## 概述

Windows 静默开机倒计时关机工具，Electron + Vue 3 + Pinia 架构。

## 核心架构

- `electron/shutdown-service.js` 是关机计划的唯一状态源，所有时长必须经 1–1440 整数分钟校验。
- `electron/main.js` 管理单一主窗口、托盘、开机自启、electron-store 持久化与 IPC。
- `--background` 表示开机自启：窗口不显示、不进任务栏，并立即设置 60 分钟关机。
- 当前关机计划随同系统启动标识持久化；只恢复同一次 Windows 启动中仍未到期的计划。
- `src/stores/timer.js` 只是主进程状态的界面适配层，不直接调用系统命令。
- `src/App.vue` 是薄组合层，界面分为倒计时面板、自定义常用时长弹窗与开机自启设置组件。

## 安全约定

- 只有 `app.isPackaged && process.platform === 'win32'` 时才可执行 `shutdown.exe`；开发模式必须仅模拟。
- 渲染进程只传递数值分钟，主进程校验后使用 `execFile` 固定参数调用，禁止拼接 shell 字符串。
- 关闭窗口只隐藏到托盘，不得顺带取消关机计划。
- `shutdown.exe /s /t <秒数>` 到期时会强制关闭应用；README 必须保留未保存数据可能丢失的明确提示。

## 开发命令

```bash
npm install
npm run build
npm run electron:dev
npm run electron:build
```

Vite 必须忽略 `release/`，否则开发服务器可能监视并锁定打包生成的 DLL，导致 electron-builder 无法替换 `win-unpacked`。

## 界面约定

- 固定快捷时长只有 20、60、120 分钟。
- 选择时长立即重排关机，不设置额外的“是否关机”开关。
- 新增自定义常用时长只保存并选中，不得隐式修改当前关机计划。
- 悬浮球、指定时刻、专注统计已从产品模型中删除，不得在新页面中恢复兼容分支。
