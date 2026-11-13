---
title: "AI Agent 知识结构"
description: "AI Agent 从模型、上下文到运行时的知识梳理。"
pubDate: "2026-11-13"
tags: ["AI", "学习笔记"]
---

AI Agent 技术概念

从模型底层到 Agent 系统的结构参考
 目录 ▾    

 AI Agent 技术体系 · 可视化教程 

## 从 Token 到 Codex

把 Tokenizer、Embedding、Transformer、Context Engineering、Agent Runtime、Agent Loop、Planning、Skill、Tool、MCP、Host、Codex 放回正确的位置，看清层级、包含关系与协作关系。

 [总览](#overview)[模型底层](#model)[Context](#context)[Agent](#agent) [Runtime](#runtime)[MCP](#mcp)[Skill & Tool](#skill)[RAG](#rag)[关键关系](#relations)     

### 01. AI Agent 技术全景图

**① Application / Product**

ChatGPTCodexClaude CodeCursor自研 AI Application 

↓ 

**② Agent System / Harness**

PlanningReasoningAgent LoopRuntimeStateMemoryRoutingReflectionGuardrailsOrchestration 

↓ 

**③ Skill / Workflow**

InstructionsSOPWorkflowTemplatesExamplesScripts 

**④ Tool / Integration**

BrowserSearchFilesDBShellAPIComputer UseMCP  

↓ 

**⑤ Context / Knowledge**

System PromptUser PromptHistorySkillTool SchemaTool ResultRAGMemoryContext Engineering 

↓ 

**⑥ Model / Inference**

LLMTokenizerTokenToken IDEmbeddingTransformerAttentionInferenceLogitsSampling   

**关键：**这些概念不是全部都能按上下级硬排。Agent、Host、Codex 是不同分类维度，MCP 是协议，Loop 是运行机制，Runtime 是承载环境，Skill 是工作方法，Tool 是能力。  

### 02. 模型底层

**文本**“我喜欢 AI” 

**Tokenizer**切分文本 

**Token / ID**离散单位 

**Embedding**转成向量 

**Transformer**处理关系 

**Next Token**Logits + Sampling  

Tokenizer

#### 文本切分器

把文本切成 Token，再映射为 Token ID。

Embedding

#### ID → 向量

模型真正处理的是高维向量。

Transformer

#### 模型架构

Attention、MLP、Normalization 等模块构成核心网络。

**Embedding 有两种常见语境：**LLM 内部的 Token Embedding，以及 RAG 用的 Semantic Embedding。两者相关，但用途不同。  

### 03. Context 与 Context Engineering

#### Context 里可能有什么？

System PromptUser PromptHistoryTool DefinitionsTool ResultsSkillRAG DocumentsMemory 

#### Context Engineering

决定模型这一次到底应该看到什么，而不只是“Prompt 怎么写”。

```text
哪些信息放进去？
放多少？
什么时候加载？
哪些压缩？
哪些删除？
哪些检索？
```

**Prompt Engineering**
优化“怎么说”

⊂

**Context Engineering**
优化“模型看到什么”  

### 04. Agent 是什么？

```text
Agent
≈ Model
+ Instructions
+ Context / State
+ Tools
+ Runtime / Harness
+ Agent Loop
+ Policies
```

#### Planning

把目标拆成步骤。

#### Agent Loop

模型、工具、结果之间循环。

#### State

保存任务当前进度。

#### Guardrails

限制哪些操作能执行。

#### Routing

决定交给哪个 Agent / Tool。

#### Reflection

检查结果是否正确，要不要重试。

#### Orchestration

多个 Agent 如何协作。

### 05. Agent Runtime / Harness

#### Model Client

调用 GPT / Claude / Gemini。

#### Agent Loop

决定是否继续下一轮。

#### Context Manager

构造和维护 Context。

#### Tool Registry

记录 Agent 可用 Tool。

#### Tool Dispatcher

路由到对应 Tool。

#### Tool Executor

真正执行 Tool。

#### State Manager

维护任务状态。

#### Permission

审批危险操作。

#### Sandbox

隔离 Shell / Code / Files。

#### Retry / Timeout

失败恢复与超时控制。

#### Logging

记录执行过程。

#### Tracing

追踪性能和错误。

**Loop 管流程，Runtime 跑流程，Executor 真正执行工具，LLM 决定下一步通常想做什么。** 

**LLM**要求 Tool Call 

**Loop**判断继续 

**Permission**检查权限 

**Dispatcher**找到 Tool 

**Executor**执行 Tool 

**Result**回到 Context   

### 06. Agent / Host / Codex / MCP Server

#### Agent

一种系统架构或角色，负责自主完成目标。

#### MCP Host

MCP 协议里的角色，管理 Client、连接、权限与上下文。

#### Codex

一个具体 Coding Agent 产品，可拥有 Agent Runtime，并连接 MCP Server。

```text
MCP Host
│
├─ MCP Client A ───── MCP Server A
│                       ├─ Tools
│                       ├─ Resources
│                       └─ Prompts
│
└─ MCP Client B ───── MCP Server B
                        ├─ Tools
                        ├─ Resources
                        └─ Prompts
```

 | 概念 | 是什么 | 关注点  

 | **Agent** | 架构 / 系统角色 | 怎么自主完成目标 

 | **Host** | MCP 协议角色 | 怎么管理 MCP Client / Server 

 | **MCP Server** | 能力提供方 | 暴露 Tools / Resources / Prompts 

 | **Codex** | 具体产品 | 整合模型、Runtime、Tools 等    

### 07. Skill、Tool、Tool Calling

Skill

#### 怎么干

SOP、Workflow、Instructions、Examples、Templates、Scripts。

Tool

#### 能干什么

搜索、文件、DB、Shell、Browser、API、Computer Use。

Tool Calling

#### 怎么表达“我要调用”

模型输出结构化的 Tool Name + Arguments。

**Skill**
规定流程

→ 指导 / 组合 →

**Tools**
执行动作 

不要简单写成 **Skill > Tools**。更准确是：Skill 指导、组合、约束 Tool 的使用。 

```text
Skill
├─ Metadata
│  ├─ Name
│  └─ Description
├─ Instructions
├─ SOP / Workflow
├─ Tool Usage Guidance
├─ Examples
├─ Templates
├─ Resources
└─ Scripts
```

### 08. RAG 与 Embedding

**Documents**原始资料 

**Chunking**切块 

**Embedding**语义向量 

**Vector DB**存储 

**Retriever**召回 / 排序 

**Context**注入给 LLM  

#### Hybrid Search

向量检索 + BM25 / Keyword Search。

#### Reranker

对召回结果进行二次排序。

#### Metadata Filter

按时间、来源、学校等过滤。

RAG 的核心不是“让模型重新训练”，而是**把当前问题需要的知识动态送进 Context**。  

### 09. 最重要的包含 / 关系

**Transformer**

⊂

**LLM** 

**Token Embedding**

⊂

**LLM** 

**Prompt Engineering**

⊂

**Context Engineering** 

**Agent Loop**

⊂

**Agent Runtime / Harness** 

**Planning / Memory / Routing**

属于

**Agent System** 

**MCP Server**

暴露

**Tools / Resources / Prompts** 

**Skill**

指导 / 组合

**Tools**  

#### Tool

能力本身。

#### Tool Calling

模型表达“我要调用 Tool”的机制。

#### Tool Executor

真正执行 Tool 的程序。

### 10. 一张图记住整套系统

```text
用户
 ↓
AI Application
 ↓
Agent Runtime / Harness
 ├─ Planning
 ├─ Agent Loop
 ├─ Context Manager
 ├─ State / Memory
 ├─ Guardrails
 ├─ Skill Loader
 ├─ Tool Registry
 └─ MCP Client
       ↓
     MCP Server
       ├─ Tools
       ├─ Resources
       └─ Prompts

Runtime 构造 Context
 ↓
System Prompt
+ User Prompt
+ History
+ Skill
+ Tool Definitions
+ RAG
+ Memory
+ Tool Results
 ↓
LLM
 ↓
直接回答 or 请求 Tool Call
 ↓
Agent Loop
 ↓
继续，直到任务完成
```

### 11. 小白自测

 Agent Loop 会不会控制 Tool？

会参与“何时调用、是否继续”的流程控制，但真正执行 Tool 的通常是 Dispatcher / Executor。 MCP Server 就是 Tool 吗？

不是。MCP Server 可以暴露多个 Tools，也可以提供 Resources、Prompts。 Codex 和 Agent 是同义词吗？

不是。Agent 是一类系统架构，Codex 是一个具体 Agent 产品。 Skill 包含 Tool 吗？

不建议这样理解。Skill 更像 SOP，它指导、组合、约束 Tool 的使用。
