# 机工社资源提取

一个 Chrome 浏览器扩展（Manifest V3），用于从机械工业出版社的资源页面（`qr.cmpedu.com/CmpBookResource/show_resource.do`）批量提取「名称 / 资源名称 / 资源大小」，并导出为 HTML 表格。

## 功能

- **按 URL 或 ID 提取**：输入完整 URL（如 `http://qr.cmpedu.com/CmpBookResource/show_resource.do?id=188971`）或纯数字 ID，即可解析页面并提取信息。
- **ID 翻页**：基于当前 ID 一键加减 1 翻到上/下一条资源。
- **自动提取**：以当前 ID 为起点，向上和向下自动遍历，直到「名称」字段发生变化（即不再属于同一本书 / 同一课程），自动收集为一组。
- **本地持久化**：所有结果存储在 `chrome.storage.local`，重新打开扩展不会丢失。
- **表格管理**：在弹窗中按「资源名称」排序展示，可单条删除、双击切换为翻页起点、二次确认后清空。
- **导出 HTML**：导出包含「名称 / 资源名称 / 资源大小 / 页面 URL」四列的独立 HTML 文件，文件名格式为 `机工社资源提取+<名称>+<条数>-<时间戳>.html`。

## 提取规则

针对响应页面中的如下结构提取：

```html
<p class="video_title">Rust实战项目开发</p>
<p>资源名称：3.1.2-JSON序列化和反序列化</p>
<p>资源大小：12.763MB</p>
```

解析得到：

| 字段 | 值 |
| --- | --- |
| 名称 | Rust实战项目开发 |
| 资源名称 | 3.1.2-JSON序列化和反序列化 |
| 资源大小 | 12.763MB |

## 安装

1. 打开 Chrome `chrome://extensions`。
2. 开启右上角「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择本仓库根目录。

## 使用

1. 点击浏览器工具栏上的扩展图标打开弹窗。
2. 在输入框中粘贴完整 URL 或填入数字 ID，点击 **提取**。
3. 使用 **← 上一个 (id-1)** / **下一个 (id+1) →** 翻页继续收集。
4. 想一次性把同一本书 / 同一课程的全部条目抓下来：填好任意一个属于该组的 ID，点击 **自动提取**。
5. 收集完成后点击 **导出 HTML**，浏览器会弹出保存对话框。

## 配置项

`popup.js` 顶部常量可按需调整：

- `AUTO_MAX_STEPS = 500`：自动提取每个方向的最大步数上限。
- `AUTO_DELAY_MS = 250`：自动提取每次请求之间的延迟（毫秒），用于降低对服务端的压力。

## 文件结构

- [manifest.json](manifest.json) — MV3 扩展清单，声明 `storage` / `downloads` 权限与 `qr.cmpedu.com` 主机权限。
- [popup.html](popup.html) — 弹窗 UI。
- [popup.css](popup.css) — 弹窗样式。
- [popup.js](popup.js) — 抓取、解析、翻页、存储与导出逻辑。
- [docs/prd.md](docs/prd.md) — 需求说明与示例响应。

## 权限说明

- `storage`：保存已收集的条目与最后操作的 ID。
- `downloads`：导出 HTML 时发起下载。
- `host_permissions`：仅限 `qr.cmpedu.com`，用于 `fetch` 目标页面。
