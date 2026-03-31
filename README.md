# GLM Code

> AI 编程助手 CLI，基于 GLM 大模型（智谱AI）驱动。
> 通过协议适配层，复用 Claude Code CLI 的编辑器体验，后端使用 GLM API。

## 快速开始

### 1. 安装前置

- Node.js >= 18
- 已安装 [Claude Code CLI](https://docs.anthropic.com/en/docs/claude-code)（`npm install -g @anthropic-ai/claude-code`）
- GLM API Key（[智谱开放平台](https://open.bigmodel.cn/)）

### 2. 配置环境变量

```bash
export GLM_API_KEY="your-glm-api-key"
# 可选：自定义端点（默认为智谱AI官方API）
export GLM_BASE_URL="https://open.bigmodel.cn/api/paas/v4"
# 可选：模型名（默认 glm-5.1）
export GLM_MODEL="glm-5.1"
```

### 3. 启动

```bash
./run-glm.sh
```

或手动启动：

```bash
# 终端1：启动代理
node glm-proxy.mjs

# 终端2：启动 CLI
ANTHROPIC_BASE_URL=http://localhost:8976 \
ANTHROPIC_API_KEY=sk-placeholder \
DISABLE_PROMPT_CACHING=1 \
CLAUDE_CODE_DISABLE_THINKING=1 \
claude
```

## 工作原理

```
┌──────────────┐     Anthropic 格式      ┌──────────────┐     OpenAI 格式      ┌──────────┐
│  Claude Code │  ──────────────────►  │  glm-proxy   │  ─────────────────►  │  GLM API │
│  CLI (原装)  │  ◄──────────────────  │  (适配层)    │  ◄─────────────────  │          │
└──────────────┘     SSE 流式事件       └──────────────┘     SSE 流式事件       └──────────┘
```

`glm-proxy.mjs` 是一个本地 HTTP 代理，完成以下协议转换：

| 方向 | 转换内容 |
|------|---------|
| 请求 | Anthropic Messages API → OpenAI Chat Completions |
| 响应 | OpenAI 格式 → Anthropic 格式 |
| 流式 | OpenAI SSE chunks → Anthropic SSE 事件流 |
| 工具 | Anthropic tool_use/tool_result → OpenAI function calling |
| 错误 | OpenAI 错误格式 → Anthropic 错误格式 |

### 不支持的特性

以下 Anthropic 特有功能在 GLM 上不可用，代理会自动剥离：

- Prompt caching（`cache_control`）
- Thinking/推理块
- 服务端工具（advisor）
- 结构化输出（`output_config`）
- Beta headers
- 快速模式（speed）

## 文件说明

| 文件 | 说明 |
|------|------|
| `glm-proxy.mjs` | 协议适配代理（核心，约730行） |
| `run-glm.sh` | 一键启动脚本 |
| `restored-src/` | Claude Code 还原源码（仅供研究参考） |
| `package/` | Claude Code 原始 npm 包 |

## 环境变量

| 变量 | 必需 | 说明 | 默认值 |
|------|------|------|--------|
| `GLM_API_KEY` | 是 | GLM API 密钥 | - |
| `GLM_BASE_URL` | 否 | API 端点地址 | `https://open.bigmodel.cn/api/paas/v4` |
| `GLM_MODEL` | 否 | 模型名称 | `glm-5.1` |
| `PROXY_PORT` | 否 | 代理监听端口 | `8976` |

## 许可

- `glm-proxy.mjs`、`run-glm.sh`：MIT 许可
- `restored-src/`、`package/`：Anthropic 原始代码，仅供研究参考
