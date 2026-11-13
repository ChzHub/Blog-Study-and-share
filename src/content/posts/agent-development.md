---
title: "AI Agent 开发手册"
description: "Agent、工具、技能及运行时的开发资料。"
pubDate: "2026-11-13"
tags: ["AI", "学习笔记"]
---

## AI Agent 开发完整结构图

 这份版本只关注“实际可以开发、配置、实现、测试、部署”的内容。没有标注的属于核心必需结构， 标注 **（非必须）** 的内容按项目规模、任务复杂度和产品目标决定是否加入。 

  必需  非必须 从上到下：Product → Runtime → Context → Control → Tools → Knowledge → Model → Infra   

### 一、全局开发结构

```text
AI Agent Application
│
├── 01. Product / Interface
│
├── Web UI / Chat UI / CLI / API
│
├── Session / Conversation
│
├── Authentication
│
├── User / Workspace / Tenant
│
├── File Upload （非必须）
│
├── Streaming UI （非必须）
│
├── Artifact / Report UI （非必须）
│
└── Admin Console （非必须）
│
├── 02. Agent Definition
│
├── Agent Config
│
├── System Instructions
│
├── Model Config
│
├── Tool Allowlist
│
├── Output Schema
│
├── Skills （非必须）
│
├── Agent Persona （非必须）
│
└── Agent Registry （非必须）
│
├── 03. Context Engineering
│
├── Context Builder
│
├── Message Assembly
│
├── Context Selection
│
├── History Management
│
├── Tool Schema Injection
│
├── Tool Result Injection
│
├── State Injection
│
├── Skill Injection （非必须）
│
├── RAG Context （非必须）
│
├── Memory Context （非必须）
│
├── File Context （非必须）
│
├── Context Compression （非必须）
│
├── Context Ranking （非必须）
│
└── Prompt Cache （非必须）
│
├── 04. Agent Runtime / Harness
│
├── Runner
│
├── Agent Loop
│
├── State Machine
│
├── Step Lifecycle
│
├── Stop Conditions
│
├── Error Handling
│
├── Timeout
│
├── Retry （非必须）
│
├── Checkpoint （非必须）
│
├── Resume （非必须）
│
├── Long-running Task （非必须）
│
└── Human Approval （非必须）
│
├── 05. Routing
│
├── Intent Routing
│
├── Agent Routing
│
├── Tool Routing
│
├── Skill Routing （非必须）
│
├── Model Routing （非必须）
│
├── Retrieval Routing （非必须）
│
├── Rule Router
│
├── LLM Router （非必须）
│
├── Classifier Router （非必须）
│
└── Fallback / Confidence （非必须）
│
├── 06. Planning / Orchestration
│
├── Planner （非必须）
│
├── Task Decomposition （非必须）
│
├── Workflow （非必须）
│
├── DAG （非必须）
│
├── State Graph （非必须）
│
├── Parallel Execution （非必须）
│
├── Replanning （非必须）
│
├── Reflection （非必须）
│
├── Evaluator-in-loop （非必须）
│
└── Multi-Agent （非必须）
│
├── 07. Skills
│
├── SKILL.md （非必须）
│
├── Skill Metadata （非必须）
│
├── Instructions （非必须）
│
├── SOP / Workflow （非必须）
│
├── Examples （非必须）
│
├── Templates （非必须）
│
├── Scripts （非必须）
│
├── References （非必须）
│
├── Allowed Tools （非必须）
│
├── Input / Output Contract （非必须）
│
├── Progressive Disclosure （非必须）
│
├── Skill Router （非必须）
│
└── Skill Versioning （非必须）
│
├── 08. Tools / Capabilities
│
├── Tool Registry
│
├── Tool Schema
│
├── Tool Executor
│
├── Tool Validation
│
├── Tool Error Mapping
│
├── API Tool
│
├── MCP （非必须）
│
├── Search （非必须）
│
├── Browser （非必须）
│
├── Computer Use （非必须）
│
├── Shell / Code Execution （非必须）
│
├── File Tool （非必须）
│
├── Database Tool （非必须）
│
├── Email / Calendar / SaaS （非必须）
│
└── Custom Enterprise Tool （非必须）
│
├── 09. MCP Layer
│
├── MCP Client （非必须）
│
├── MCP Server （非必须）
│
├── Tool Discovery （非必须）
│
├── Resources （非必须）
│
├── Prompts （非必须）
│
├── Transport （非必须）
│
├── Auth （非必须）
│
├── Permission （非必须）
│
└── Server Registry （非必须）
│
├── 10. Memory
│
├── Short-term Memory （非必须）
│
├── Long-term Memory （非必须）
│
├── Episodic Memory （非必须）
│
├── Semantic Memory （非必须）
│
├── User Preference Memory （非必须）
│
├── Memory Extraction （非必须）
│
├── Memory Retrieval （非必须）
│
├── Memory Consolidation （非必须）
│
└── Forget / Update Policy （非必须）
│
├── 11. RAG / Knowledge
│
├── Ingestion （非必须）
│
├── Parsing （非必须）
│
├── Cleaning （非必须）
│
├── Chunking （非必须）
│
├── Metadata （非必须）
│
├── Embedding （非必须）
│
├── Vector Search （非必须）
│
├── BM25 / Full-text （非必须）
│
├── Hybrid Search （非必须）
│
├── Reranking （非必须）
│
├── Query Rewrite （非必须）
│
├── Metadata Filtering （非必须）
│
├── Multi-hop Retrieval （非必须）
│
├── Agentic RAG （非必须）
│
├── Knowledge Graph （非必须）
│
└── Graph RAG （非必须）
│
├── 12. State / Storage
│
├── Conversation State
│
├── Task State
│
├── Step State
│
├── Tool Result State
│
├── Persistent Database
│
├── Checkpoint Store （非必须）
│
├── Cache / Redis （非必须）
│
├── Object Storage （非必须）
│
└── Event Store （非必须）
│
├── 13. Guardrails / Security
│
├── Input Validation
│
├── Output Validation
│
├── Tool Permission
│
├── Secret Management
│
├── AuthN / AuthZ
│
├── Rate Limit （非必须）
│
├── Policy Engine （非必须）
│
├── PII Redaction （非必须）
│
├── Prompt Injection Defense （非必须）
│
├── Sandbox （非必须）
│
└── Human Approval （非必须）
│
├── 14. Evaluation
│
├── Unit Tests
│
├── Integration Tests
│
├── Agent Evals （非必须）
│
├── Golden Dataset （非必须）
│
├── Tool Selection Eval （非必须）
│
├── Retrieval Eval （非必须）
│
├── LLM-as-Judge （非必须）
│
├── Regression Eval （非必须）
│
├── Cost / Latency Eval （非必须）
│
└── Human Review （非必须）
│
├── 15. Observability
│
├── Application Logging
│
├── Error Logging
│
├── Trace （非必须）
│
├── Metrics （非必须）
│
├── Token / Cost Tracking （非必须）
│
├── Tool Call Tracking （非必须）
│
├── Prompt / Context Snapshot （非必须）
│
├── Replay （非必须）
│
└── Dashboard （非必须）
│
├── 16. Model Layer
│
├── Model API
│
├── Structured Output
│
├── Tool Calling
│
├── Streaming （非必须）
│
├── Model Routing （非必须）
│
├── Embedding Model （非必须）
│
├── Reranker Model （非必须）
│
├── Local Model （非必须）
│
└── Fine-tuned Model （非必须）
│
├── 17. Infrastructure / Deployment
│
├── Backend Service
│
├── Environment Variables
│
├── Secrets
│
├── Database
│
├── Deployment
│
├── Docker （非必须）
│
├── Reverse Proxy （非必须）
│
├── Queue / Worker （非必须）
│
├── Scheduler （非必须）
│
├── Kubernetes （非必须）
│
├── CI/CD （非必须）
│
├── Autoscaling （非必须）
│
└── Multi-region （非必须）
│
├── 18. Multimodal / Voice （非必须）
│
├── Image Understanding （非必须）
│
├── Speech-to-Text (ASR) （非必须）
│
├── Text-to-Speech (TTS) （非必须）
│
├── Video Understanding （非必须）
│
└── Multimodal Context Fusion （非必须）
│
├── 19. Interoperability (A2A) （非必须）
│
├── Agent Card / Capability Descriptor（非必须）
│
├── A2A Client / Server （非必须）
│
├── Task Handoff Protocol （非必须）
│
├── Cross-Agent Auth （非必须）
│
└── Agent Discovery / Directory （非必须）
│
├── 20. Cost / Budget Governance （非必须）
│
├── Usage Metering （非必须）
│
├── Budget Cap / Circuit Breaker （非必须）
│
├── Tenant Usage Isolation （非必须）
│
└── Cost Alerts （非必须）
│
└── 21. Compliance / Content Safety （非必须）
├── Content Moderation Classifier （非必须）
├── Audit Trail （非必须）
├── Data Retention Policy （非必须）
├── Encryption in Transit / at Rest （非必须）
└── Regulatory Mapping (GDPR 等) （非必须）  
```

### 二、最小可运行 Agent，真正必需的开发内容

 必需 

#### Agent Definition

- Agent 名称 / ID

- System Instructions

- Model

- Tool Allowlist

- Output Format

 必需 

#### Context Builder

- 拼装 messages

- 加入当前 state

- 加入 tool schema

- 加入 tool results

- 控制 context 长度

 必需 

#### Agent Loop

- 调用模型

- 识别 action

- 执行 tool

- 回填 observation

- 继续 / 停止

 必需 

#### State

- task_id

- messages

- step

- status

- intermediate_results

 必需 

#### Routing

- intent

- target

- parameters

- fallback

- route rules

 必需 

#### Tool Runtime

- registry

- schema

- argument validation

- executor

- error handling

### 三、Agent Definition，可以开发什么

 必需 

#### Agent Config

Agent 的静态配置。

- name / id

- description

- model

- temperature / reasoning

- max_steps

 必需 

#### Instructions

定义任务边界、决策原则、输出要求。

- role

- goal

- constraints

- tool policy

- output contract

 非必须 

#### Agent Registry（非必须）

集中注册多个 Agent，供 Router / Orchestrator 发现和调用。

agents/ ├── base.py ├── registry.py （非必须） ├── configs/ │ ├── research.yaml │ ├── coding.yaml │ └── enterprise.yaml └── prompts/ ├── system.md └── output_rules.md  

### 四、SKILLS，可以开发什么

 非必须 

#### SKILL.md（非必须）

一个技能的主入口，定义某类任务怎么完成。

- 用途 / Scope

- 触发条件

- 执行步骤

- 工具使用规则

- 输入输出规范

 非必须 

#### Skill Metadata（非必须）

- name

- description

- version

- tags

- dependencies

 非必须 

#### Skill Instructions（非必须）

- SOP

- decision rules

- failure handling

- quality criteria

- completion criteria

 非必须 

#### Examples（非必须）

提供输入、过程、输出样例，稳定 Agent 行为。

 非必须 

#### Templates（非必须）

报告、JSON、Markdown、代码、SQL、邮件等固定产出模板。

 非必须 

#### References（非必须）

政策、产品目录、业务规则、评分规则等技能专用参考资料。

 非必须 

#### Scripts（非必须）

技能直接调用的 Python / JS / Shell 脚本。

 非必须 

#### Skill Router（非必须）

根据任务选择一个或多个 Skill。

 非必须 

#### Progressive Disclosure（非必须）

先加载技能描述，需要时才继续加载详细说明、引用或脚本。

skills/ └── university-opportunity/ ├── SKILL.md ├── metadata.yaml （非必须） ├── references/ （非必须） │ ├── scoring-rules.md │ ├── education-policy.md │ └── product-catalog.md ├── templates/ （非必须） │ ├── report.md │ └── output-schema.json ├── examples/ （非必须） │ ├── input.md │ └── expected-output.md └── scripts/ （非必须） ├── normalize.py └── score.py  

### 五、Context Engineering，可以开发什么

 | 模块 | 开发内容 | 是否必需  

 | Context Builder | 统一构造模型输入，控制顺序、优先级和长度 | 必需 

 | Message Builder | system / user / assistant / tool 消息组装 | 必需 

 | History Manager | 保留、截断、摘要会话历史 | 必需 

 | State Injector | 加入当前 task、plan、step、intermediate results | 必需 

 | Tool Schema Injector | 给模型提供当前可用工具定义 | 必需 

 | Skill Loader | 按需加载 SKILL.md / references / examples | 非必须 

 | RAG Context | 注入外部检索结果 | 非必须 

 | Memory Context | 注入长期记忆 | 非必须 

 | Context Ranking | 按相关性、时效性、可信度排序 | 非必须 

 | Compression | 摘要、裁剪、去重、结构化压缩 | 非必须 

 | Budget Manager | 分配 token budget 给 prompt、RAG、history、tools | 非必须 

 | Prompt Cache | 缓存重复前缀和稳定上下文 | 非必须    

### 六、Routing，可以开发什么

```text
Router
│
├── Inputs
│
├── user_input
│
├── current_state
│
├── available_agents
│
├── available_tools
│
├── available_skills （非必须）
│
└── current_plan （非必须）
│
├── Route Types
│
├── intent_route
│
├── agent_route
│
├── tool_route
│
├── skill_route （非必须）
│
├── model_route （非必须）
│
└── retrieval_route （非必须）
│
├── Decision Logic
│
├── rules
│
├── pattern / keyword
│
├── metadata
│
├── LLM classifier （非必须）
│
├── ML classifier （非必须）
│
└── hybrid （非必须）
│
└── Output
├── target
├── target_type
├── intent
├── parameters
├── confidence （非必须）
├── reason （非必须）
└── fallback 
```

{ "target_type": "skill", "target": "university-opportunity", "intent": "opportunity_analysis", "parameters": { "school": "Example University" }, "confidence": 0.94, "fallback": "general-agent" }  

### 七、Agent Runtime / Loop，可以开发什么

 必需 

#### Runner

Agent 运行入口，初始化 state、context、tools、model。

 必需 

#### Loop Controller

- step++

- continue / stop

- max_steps

- final detection

 必需 

#### Lifecycle

- before_run

- before_model

- before_tool

- after_tool

- after_run

 必需 

#### Error Controller

- tool_error

- model_error

- validation_error

- timeout

 非必须 

#### Checkpoint / Resume（非必须）

保存任务进度，中断后恢复。

 非必须 

#### Long-running Runtime（非必须）

支持耗时任务、等待外部事件、跨小时或跨天运行。

### 八、Planning / Orchestration，可以开发什么

 | 模块 | 开发内容 | 是否必需  

 | Planner | 把目标拆成 task / step / dependency | 非必须 

 | Plan Schema | step_id、goal、tool、dependencies、status | 非必须 

 | Replanner | 失败或证据不足时重新生成计划 | 非必须 

 | Workflow Engine | 按固定业务流程执行节点 | 非必须 

 | State Graph | 节点、边、条件跳转 | 非必须 

 | DAG | 表达依赖与并行步骤 | 非必须 

 | Parallel Executor | 并行 Tool / Agent 执行 | 非必须 

 | Reflection | 让模型检查当前结果是否有问题 | 非必须 

 | Evaluator-in-loop | 每轮判断是否满足完成条件 | 非必须 

 | Multi-Agent Coordinator | 协调多个 Agent 分工、handoff、共享状态 | 非必须    

### 九、Tool System，可以开发什么

 必需 

#### Tool Registry

注册、发现、查询当前 Agent 可用工具。

 必需 

#### Tool Schema

- name

- description

- input schema

- output schema

 必需 

#### Tool Executor

- argument parse

- validation

- execute

- normalize result

 必需 

#### Error Mapping

统一工具失败、权限失败、超时、资源不存在等错误。

 非必须 

#### Permission Layer（非必须）

read / write / delete / external-send 等权限控制。

 非必须 

#### Tool Result Compression（非必须）

避免大结果直接塞满 Context。

tools/ ├── registry.py ├── schemas.py ├── executor.py ├── validators.py ├── errors.py ├── permissions.py （非必须） ├── search.py （非必须） ├── browser.py （非必须） ├── computer.py （非必须） ├── shell.py （非必须） ├── files.py （非必须） └── database.py （非必须）  

### 十、MCP，可以开发什么

 非必须 

#### MCP Server（非必须）

- Tools

- Resources

- Prompts

- Auth

- Error Handling

 非必须 

#### MCP Client（非必须）

- connect

- discover

- invoke

- normalize

- reconnect

 非必须 

#### MCP Registry（非必须）

管理多个 MCP Server、能力和连接状态。

 非必须 

#### MCP Permission（非必须）

按用户、Agent、Server、Tool 控制访问。

 非必须 

#### Transport（非必须）

stdio、HTTP、streaming 等连接方式。

 非必须 

#### MCP Observability（非必须）

记录 server、tool、latency、error、调用链。

### 十一、Browser / Computer Use，可以开发什么

 Browser Automation（非必须） 

#### Browser Use

- Browser Session

- Page Navigation

- DOM / Accessibility Tree

- Selector / Locator

- Form Fill

- Click / Scroll

- Download / Upload

- Cookie / Session

- Anti-bot / Retry

 Computer Use（非必须） 

#### GUI Control

- Screenshot / Vision

- Window Detection

- Window Focus

- Mouse

- Keyboard

- Coordinates / UI Elements

- Wait / Observe

- Safety Confirmation

- Recovery from UI Change

### 十二、Memory，可以开发什么

```text
Memory Pipeline （全部非必须）
│
├── Capture
│
├── conversation extraction
│
├── event extraction
│
└── user preference extraction
│
├── Normalize
│
├── dedup
│
├── entity normalization
│
└── timestamp / source
│
├── Store
│
├── relational DB
│
├── vector store
│
└── key-value store
│
├── Retrieve
│
├── semantic search
│
├── recency
│
├── importance
│
└── user / task filter
│
├── Consolidate
│
├── merge
│
├── summarize
│
└── conflict resolution
│
└── Forget / Update
├── TTL
├── explicit deletion
└── stale-memory replacement  
```

### 十三、RAG / Enterprise Knowledge，可以开发什么

Data Sources （RAG 整体非必须） │ ├── Files ├── Websites ├── Database ├── API └── Enterprise Systems ↓ Ingestion ↓ Parser ↓ Cleaner ↓ Chunker ↓ Metadata Extractor ↓ Indexer ├── Embedding → Vector DB ├── Text → BM25 / Full-text └── Entity / Relation → Graph DB （非必须） ↓ Query Pipeline ├── Query Rewrite （非必须） ├── Intent Detection （非必须） ├── Metadata Filter （非必须） ├── Retrieval Routing （非必须） └── Multi-query （非必须） ↓ Retriever ├── Vector ├── Keyword ├── Hybrid ├── SQL （非必须） └── Graph （非必须） ↓ Reranker （非必须） ↓ Evidence / Citation Builder ↓ Context Builder ↓ Agent / LLM  

### 十四、Knowledge Graph，可以开发什么

 非必须 

#### Entity Extraction（非必须）

识别人、学校、企业、专业、政策、项目、产品等实体。

 非必须 

#### Relation Extraction（非必须）

抽取“学校-新增-专业”“企业-中标-项目”等关系。

 非必须 

#### Entity Resolution（非必须）

解决同名、别名、重复实体。

 非必须 

#### Graph Storage（非必须）

Neo4j、图表结构或 relational graph model。

 非必须 

#### Graph Traversal（非必须）

一跳、多跳、路径、邻居、相似关系查询。

 非必须 

#### Graph RAG（非必须）

把图查询结果作为 Agent Context。

### 十五、State / Storage，可以开发什么

 | State | 典型字段 | 是否必需  

 | Conversation State | conversation_id, messages, user_id | 必需 

 | Task State | task_id, goal, status, result | 必需 

 | Loop State | step, max_steps, last_action, last_error | 必需 

 | Tool State | tool_calls, arguments, results | 必需 

 | Plan State | steps, dependency, progress | 非必须 

 | Checkpoint | serialized state snapshot | 非必须 

 | Event State | event_type, timestamp, payload | 非必须    

### 十六、Guardrails / Security，可以开发什么

 必需 

#### Input Validation

校验用户输入、参数、文件类型、数据格式。

 必需 

#### Tool Permission

防止 Agent 随意执行高风险动作。

 必需 

#### Secret Management

API Key、数据库密码、OAuth Token 不进入 Prompt 和日志。

 非必须 

#### Prompt Injection Defense（非必须）

区分系统指令、用户内容、网页内容、外部文档。

 非必须 

#### Policy Engine（非必须）

根据用户、组织、资源和动作执行策略判断。

 非必须 

#### Sandbox（非必须）

隔离 Shell、代码执行、文件系统和 GUI 操作。

 非必须 

#### Human Approval（非必须）

付款、删除、发送邮件、生产环境写入等操作先人工确认。

 非必须 

#### PII / Data Redaction（非必须）

敏感数据脱敏、最小化、访问记录。

 非必须 

#### Rate Limit（非必须）

防止滥用、失控 Loop 和过量模型调用。

### 十七、Evaluation，可以开发什么

```text
Evaluation （除基础测试外均非必须）
│
├── Unit Tests
├── Integration Tests
│
├── Golden Dataset （非必须）
│
├── input
│
├── expected behavior
│
└── expected output
│
├── Router Eval （非必须）
├── Tool Selection Eval （非必须）
├── Skill Selection Eval （非必须）
├── Retrieval Eval （非必须）
│
├── Recall@K
│
├── Precision@K
│
└── relevance
├── Answer Eval （非必须）
│
├── correctness
│
├── completeness
│
├── citation
│
└── hallucination
├── Agent Task Success （非必须）
├── LLM-as-Judge （非必须）
├── Human Review （非必须）
├── Cost Eval （非必须）
├── Latency Eval （非必须）
└── Regression Test （非必须）  
```

### 十八、Observability，可以开发什么

 必需 

#### Logs

错误、请求、tool call、runtime 状态。

 非必须 

#### Trace（非必须）

记录一次任务从 Router → Model → Tool → Eval 的完整链路。

 非必须 

#### Metrics（非必须）

- success rate

- error rate

- latency

- token

- cost

 非必须 

#### Prompt / Context Snapshot（非必须）

定位“模型为什么这样回答”。

 非必须 

#### Replay（非必须）

重放历史 Agent 执行用于 Debug 和 Eval。

 非必须 

#### Dashboard（非必须）

可视化调用次数、失败率、工具表现和成本。

### 十九、Model Layer，可以开发 / 配置什么

 | 内容 | 开发内容 | 是否必需  

 | Model Client | 统一封装 provider API | 必需 

 | Structured Output | Pydantic / JSON Schema 等输出约束 | 必需 

 | Tool Calling | 工具声明、解析 tool call | 必需 

 | Streaming | 增量 token / event 返回 | 非必须 

 | Model Router | 按任务复杂度、成本、延迟选择模型 | 非必须 

 | Embedding Model | 给 RAG / Memory 做向量化 | 非必须 

 | Reranker | 重新排序检索结果 | 非必须 

 | Local Model | 本地推理、隐私或低成本场景 | 非必须 

 | Fine-tuning | 专用风格、格式、任务适配 | 非必须    

### 二十、Application / Frontend，可以开发什么

 必需 

#### API

- /chat

- /tasks

- /agents

- /tools

- /health

 非必须 

#### Chat UI（非必须）

消息流、streaming、tool call 卡片、引用、文件。

 非必须 

#### Agent Dashboard（非必须）

任务、Agent、状态、步骤、工具调用、成本、Trace。

 非必须 

#### Skill Manager（非必须）

查看、启停、上传、编辑、版本化 SKILL。

 非必须 

#### Knowledge Manager（非必须）

上传文档、重建索引、查看 chunk、证据和图谱。

 非必须 

#### Admin Console（非必须）

用户、权限、模型、MCP Server、Tool、Token 和成本配置。

### 二十一、Infrastructure / Deployment，可以开发什么

```text
Infrastructure
│
├── Backend
│
├── Python / FastAPI
│
└── TypeScript / Node.js
│
├── Database
│
├── PostgreSQL
│
├── MySQL （非必须）
│
└── SQLite （非必须）
│
├── Cache
│
└── Redis （非必须）
│
├── Vector DB
│
├── pgvector （非必须）
│
├── Qdrant （非必须）
│
└── others （非必须）
│
├── Graph DB
│
└── Neo4j （非必须）
│
├── Object Storage
│
└── S3-compatible （非必须）
│
├── Async
│
├── Queue （非必须）
│
├── Worker （非必须）
│
└── Scheduler （非必须）
│
├── Runtime
│
├── Docker （非必须）
│
├── VM / Linux
│
└── Kubernetes （非必须）
│
├── Gateway
│
├── Nginx （非必须）
│
└── API Gateway （非必须）
│
├── CI/CD （非必须）
└── Monitoring （非必须）  
```

### 二十二、推荐技术栈

 | 层 | 推荐技术 | 备注  

 | Backend | Python + FastAPI + Pydantic | 适合 Agent / AI / MCP 

 | Async | asyncio | Tool、Model、MCP 并发基础 

 | DB | PostgreSQL | 用户、任务、状态、业务数据 

 | Vector | pgvector / Qdrant（非必须） | RAG / Memory 

 | Cache | Redis（非必须） | session、lock、queue、cache 

 | Frontend | React / Next.js（非必须） | Chat / Dashboard 

 | MCP | 官方 / 主流 MCP SDK（非必须） | 工具协议层 

 | Browser | Playwright（非必须） | DOM 自动化 

 | Graph | Neo4j（非必须） | Knowledge Graph 

 | Deploy | Linux + Docker（Docker 非必须） | 部署 Agent 服务 

 | Trace | OpenTelemetry / Agent tracing（非必须） | 执行链路 

 | Speech | Whisper / 主流 ASR·TTS API（非必须） | 语音输入输出 

 | Interop | MCP + A2A（非必须） | 工具协议 + Agent 协议    

### 二十三、最完整项目目录

```text
agent-platform/
│
├── app/
│
├── main.py
│
├── api/
│
├── auth/
│
├── config/
│
└── dependencies/
│
├── agents/
│
├── base.py
│
├── registry.py （非必须）
│
├── configs/
│
└── prompts/
│
├── runtime/
│
├── runner.py
│
├── loop.py
│
├── lifecycle.py
│
├── state_machine.py
│
├── stop_conditions.py
│
├── timeout.py
│
├── retry.py （非必须）
│
├── checkpoint.py （非必须）
│
└── resume.py （非必须）
│
├── context/
│
├── builder.py
│
├── messages.py
│
├── history.py
│
├── state_injector.py
│
├── tool_injector.py
│
├── skill_loader.py （非必须）
│
├── rag_context.py （非必须）
│
├── memory_context.py （非必须）
│
├── ranking.py （非必须）
│
├── compression.py （非必须）
│
└── budget.py （非必须）
│
├── routing/
│
├── router.py
│
├── rules.py
│
├── schemas.py
│
├── agent_router.py
│
├── tool_router.py
│
├── skill_router.py （非必须）
│
├── model_router.py （非必须）
│
└── retrieval_router.py （非必须）
│
├── planning/ （非必须）
│
├── planner.py
│
├── plan_schema.py
│
├── replanner.py
│
├── workflow.py
│
├── graph.py
│
└── evaluator.py
│
├── skills/ （非必须）
│
├── registry.py
│
├── loader.py
│
└── example-skill/
│
├── SKILL.md
│
├── metadata.yaml
│
├── references/
│
├── examples/
│
├── templates/
│
└── scripts/
│
├── tools/
│
├── registry.py
│
├── schemas.py
│
├── executor.py
│
├── validation.py
│
├── errors.py
│
├── permissions.py （非必须）
│
├── search.py （非必须）
│
├── browser.py （非必须）
│
├── computer.py （非必须）
│
├── shell.py （非必须）
│
├── files.py （非必须）
│
└── database.py （非必须）
│
├── mcp/ （非必须）
│
├── client.py
│
├── server.py
│
├── registry.py
│
├── auth.py
│
└── transport.py
│
├── memory/ （非必须）
│
├── extractor.py
│
├── store.py
│
├── retriever.py
│
├── consolidate.py
│
└── policy.py
│
├── rag/ （非必须）
│
├── ingestion/
│
├── parsers/
│
├── cleaning/
│
├── chunking/
│
├── metadata/
│
├── embedding/
│
├── indexing/
│
├── retrieval/
│
├── reranking/
│
├── citations/
│
└── pipeline.py
│
├── graph/ （非必须）
│
├── entity_extraction.py
│
├── relation_extraction.py
│
├── entity_resolution.py
│
├── graph_store.py
│
└── graph_rag.py
│
├── multimodal/ （非必须）
│
├── vision.py
│
├── asr.py
│
├── tts.py
│
└── fusion.py
│
├── interop/ （非必须）
│
├── a2a_client.py
│
├── a2a_server.py
│
├── agent_card.py
│
└── protocol_adapter.py
│
├── billing/ （非必须）
│
├── metering.py
│
├── budget.py
│
└── alerts.py
│
├── compliance/ （非必须）
│
├── audit_log.py
│
├── retention_policy.py
│
└── moderation.py
│
├── storage/
│
├── db.py
│
├── models.py
│
├── repositories.py
│
├── redis.py （非必须）
│
├── vector_store.py （非必须）
│
└── object_store.py （非必须）
│
├── guardrails/
│
├── input_validation.py
│
├── output_validation.py
│
├── permissions.py
│
├── secrets.py
│
├── policy.py （非必须）
│
├── injection.py （非必须）
│
└── approval.py （非必须）
│
├── evals/ （非必须）
│
├── datasets/
│
├── router_eval.py
│
├── tool_eval.py
│
├── rag_eval.py
│
├── answer_eval.py
│
└── regression.py
│
├── observability/
│
├── logging.py
│
├── tracing.py （非必须）
│
├── metrics.py （非必须）
│
└── replay.py （非必须）
│
├── frontend/ （非必须）
│
├── chat/
│
├── dashboard/
│
├── skills/
│
├── knowledge/
│
└── admin/
│
├── tests/
│
├── unit/
│
├── integration/
│
└── e2e/ （非必须）
│
├── scripts/
├── migrations/
├── Dockerfile （非必须）
├── docker-compose.yml （非必须）
├── .env
├── pyproject.toml
└── README.md  
```

### 二十四、从最小版到完整平台

 V1 

#### 最小 Agent

LLM + Instructions + Context + State + Routing + Loop + Tool Registry + Tool Executor

 V2 

#### 可复用 Agent

V1 + Skills（非必须）+ Structured Outputs + Better Error Handling + Persistent State

 V3 

#### 知识型 Agent

V2 + RAG（非必须）+ Memory（非必须）+ Retrieval Routing（非必须）

 V4 

#### 执行型 Agent

V3 + MCP（非必须）+ Browser（非必须）+ Computer Use（非必须）+ Human Approval（非必须）

 V5 

#### 工作流 Agent

V4 + Planner（非必须）+ Workflow（非必须）+ State Graph（非必须）+ Evaluator（非必须）

 V6 

#### 生产级 Agent Platform

V5 + Eval（非必须）+ Tracing（非必须）+ Queue（非必须）+ Sandbox（非必须）+ Multi-Agent（非必须）+ Admin Console（非必须）+ Multimodal / A2A / Cost Governance / Compliance（非必须）

### 二十五、最重要的概念边界

 | 概念 | 真正负责什么  

 | Agent Definition | 这个 Agent 是谁、能做什么、用什么模型和工具 

 | Context Engineering | 这一轮到底给模型看什么 

 | Routing | 当前任务或步骤交给谁 

 | Planning | 复杂目标应该拆成哪些步骤 

 | Orchestration | 这些步骤以什么顺序、条件和并发方式执行 

 | Agent Loop | 执行一轮后是否继续、重试、换方向或结束 

 | State | Agent 当前执行到了哪里 

 | Skill | 某类任务具体应该按什么 SOP 做 

 | Tool | Agent 实际能执行什么动作 

 | MCP | 外部工具和资源如何标准化接入 Agent 

 | RAG | 如何从外部知识源取证据给模型 

 | Memory | 哪些信息要跨步骤或跨会话保留 

 | Guardrails | Agent 哪些动作允许、哪些动作拒绝 

 | Evaluation | Agent 的行为和结果到底好不好 

 | Observability | Agent 运行时实际发生了什么 

 | Multimodal | 非文本输入（图像 / 语音 / 视频）如何转化为可用上下文 

 | Interoperability（A2A） | Agent 之间如何互相发现、鉴权和转交任务 

 | Cost Governance | 用量、预算和成本如何被度量与控制 

 | Compliance | 数据和行为是否满足审计、留存与法规要求    

### 二十六、推荐开发顺序

1. Agent Definition

→ 

2. LLM Client

→ 

3. Context Builder

→ 

4. State

→ 

5. Tool System

→ 

6. Agent Loop

→ 

7. Routing

→ 

8. Skills（非必须）

→ 

9. RAG / Memory（非必须）

→ 

10. MCP（非必须）

→ 

11. Planning / Workflow（非必须）

→ 

12. Eval / Trace / Sandbox（非必须）

→ 

13. Multimodal / A2A / Cost / Compliance（非必须）   

### 二十七、多模态与语音，可以开发什么

 视觉输入（非必须） 

#### Image / Video Understanding（非必须）

- Image Input Parsing

- Vision Model Call

- OCR（截图 / 扫描件 / 表格）

- Frame Sampling（视频抽帧）

- Video Transcript Alignment

 语音（非必须） 

#### Speech I/O（非必须）

- Speech-to-Text（ASR）

- Voice Activity Detection（VAD）

- Streaming Transcript

- Text-to-Speech（TTS）

- Voice Selection / Cloning

 融合（非必须） 

#### Multimodal Context Fusion（非必须）

把图像 / 音频 / 视频抽取出的文本、embedding 或 token 与常规文本一起交给 Context Builder，并控制多模态输入占用的 token 预算。

### 二十八、Agent 互操作协议（A2A / 跨系统协作），可以开发什么

 | 模块 | 开发内容 | 是否必需  

 | Agent Card | 描述本 Agent 的能力、输入输出、鉴权方式，供外部发现 | 非必须 

 | A2A Server | 对外暴露标准化任务接口，接收其他 Agent 发起的任务 | 非必须 

 | A2A Client | 发现并调用外部 Agent，传递任务和上下文 | 非必须 

 | Task Handoff | 任务在多个 Agent 之间转交、拆分与结果合并 | 非必须 

 | Cross-Agent Auth | 跨组织 / 跨系统 Agent 调用的身份与权限校验 | 非必须 

 | Agent Discovery | Agent 目录 / 注册中心，按能力检索可用 Agent | 非必须 

 | Protocol Adapter | MCP（工具协议）与 A2A（Agent 协议）之间的转换层 | 非必须    

### 二十九、成本与预算治理，可以开发什么

 非必须 

#### Usage Metering（非必须）

按用户、租户、Agent、工具统计 token 与调用次数。

 非必须 

#### Budget Cap / Circuit Breaker（非必须）

单任务、单用户、单租户超出预算后自动降级或中止。

 非必须 

#### Cost-aware Model Routing（非必须）

根据任务复杂度在低成本模型和高成本模型之间切换（与 Model Routing 联动）。

 非必须 

#### Tenant Usage Isolation（非必须）

多租户用量、配额和账单相互隔离。

 非必须 

#### Cost Alerts（非必须）

异常增长、超预算、单任务成本过高时告警。

### 三十、合规与内容安全，可以开发什么

 非必须 

#### Content Moderation Classifier（非必须）

对用户输入和模型输出做违规 / 有害内容检测，独立于 Prompt Injection Defense。

 非必须 

#### Audit Trail（非必须）

记录谁在何时用哪个 Agent / 工具对什么数据做了什么操作，供审计追溯。

 非必须 

#### Data Retention Policy（非必须）

对话、日志、Memory 的保留期限与用户删除请求（Right to be Forgotten）处理。

 非必须 

#### Encryption in Transit / at Rest（非必须）

API 通信、数据库、向量库、对象存储的加密策略。

 非必须 

#### Regulatory Mapping（非必须）

按业务所在地映射 GDPR / CCPA / 行业合规要求到具体的数据与访问控制项。

AI Agent Development Architecture · Complete Developable Components · Required vs Optional
