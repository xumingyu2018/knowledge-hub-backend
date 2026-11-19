# v3 相对 v2 的增量代码解析（RAG 异步管线）

本文档分析 `v3` 分支相对 `v2` 分支新增的代码，重点是「文档发布 → 异步 RAG 向量化 → Elasticsearch」这条链路。

**空行统计**：29 个文件变更，新增 1445 行、删除 293 行（其中 293 行删除主要是 v2 里的旧文档文件）。

---

## 1. 一句话概括

v2 的能力是「上传文件 → 解析成 Markdown → 存库（Postgres 元数据 + Mongo 正文）」。
v3 在此基础上**加了一条「发布后异步知识管线」**：

```
PUT /documents/:id/publish
   │  ① Postgres 置为 Published
   │  ② 投递 RabbitMQ（rag.reindex.exchange / rag.reindex.by_ids）
   ▼
RabbitMQ（kh.rag.reindex.queue）
   │  ③ 消费者取出消息
   ▼
PipelineOrchestrator
   │  ④ 加载 Postgres 元数据 + Mongo 正文
   │  ⑤ ChunkingService   Markdown 感知分块
   │  ⑥ EmbeddingService  DashScope/OpenAI 兼容接口批量向量化
   │  ⑦ VectorIndexService 写入 ES kh_chunk（dense_vector, cosine）
   ▼
Elasticsearch 8.17 + IK 分词
```

设计上有一条关键原则：**发布状态以数据库为准，向量化是「最终一致」的副作用**。管线任何一环失败都只打日志，不会回滚文档的已发布状态。

---

## 2. 文件清单

| 类型 | 文件 | 说明 |
| --- | --- | --- |
| 新增 | `src/mq/mq.constants.ts` | 交换机 / 队列 / 路由键常量 |
| 新增 | `src/mq/rabbitmq.service.ts` | RabbitMQ 连接、拓扑声明、发布、消费封装 |
| 新增 | `src/mq/mq.module.ts` | `@Global()` MQ 模块 |
| 新增 | `src/mq/messages/pipeline.messages.ts` | `ReindexMessage` 消息体类型 |
| 新增 | `src/mq/document-pipeline.publisher.ts` | 发布后投递 RAG 重建消息 |
| 新增 | `src/mq/document-pipeline.consumer.ts` | 消费消息 → 调编排器 |
| 新增 | `src/pipeline/pipeline.module.ts` | 管线模块 |
| 新增 | `src/pipeline/types/pipeline.types.ts` | `DocumentChunk` / `PipelineDocument` |
| 新增 | `src/pipeline/pipeline.orchestrator.ts` | 管线编排：加载文档 → 分块 → 向量 → 落库 |
| 新增 | `src/pipeline/chunking.service.ts` | LangChain Markdown 分块 |
| 新增 | `src/pipeline/embedding.service.ts` | LangChain OpenAIEmbeddings 封装 |
| 新增 | `src/pipeline/vector-index.service.ts` | Elasticsearch 索引与 bulk 写入 |
| 新增 | `elasticsearch/Dockerfile` | ES + IK 中文分词镜像 |
| 新增 | `curl3.md` | 发布接口与 ES 查询的 curl 示例 |
| 修改 | `src/document/document.controller.ts` | 新增 `PUT :id/publish` |
| 修改 | `src/document/document.service.ts` | 新增 `publish()` 方法 |
| 修改 | `src/app.module.ts` | 注册 `PipelineModule`、`MqModule` |
| 修改 | `package.json` | 新增 6 个依赖 |
| 修改 | `docker-compose.yml` | 新增 RabbitMQ / ES / Kibana |
| 修改 | `.env.example` | 新增 MQ / RAG / Embedding / ES 配置 |
| 修改 | `test/app.e2e-spec.ts` | 仅改 import 路径（无功能变化） |

---

## 3. 依赖与基础设施

### 3.1 新增 npm 依赖（package.json）

| 包 | 用途 |
| --- | --- |
| `amqp-connection-manager` ^5.0.0 | 带自动重连的 AMQP 连接/通道封装 |
| `amqplib` ^2.0.1 | AMQP 底层协议库（类型来自 `@types/amqplib`） |
| `@langchain/textsplitters` ^1.0.1 | `RecursiveCharacterTextSplitter` 分块 |
| `@langchain/openai` ^1.5.6 | `OpenAIEmbeddings`（OpenAI 兼容接口） |
| `@langchain/core` ^1.2.5 | LangChain 基础类型 |
| `@elastic/elasticsearch` ^8.17.0 | ES 官方客户端 |

### 3.2 docker-compose 新增服务

- **rabbitmq**：`rabbitmq:3.13-management`，端口 5672（AMQP）/ 15672（管理台），带 `rabbitmq-diagnostics ping` 健康检查。
- **es**：从 `./elasticsearch` 本地 Dockerfile 构建，单节点、关闭 xpack 安全、`-Xms512m -Xmx512m`，端口 9200。
- **kibana**：8.17.0，必须与 ES 版本一致，端口 5601。

`elasticsearch/Dockerfile` 只有 6 行：以官方 `elasticsearch:8.17.0` 为基础，安装 **IK 中文分词**插件（版本必须与 ES 严格一致）。

### 3.3 新增环境变量（.env.example）

```ini
# RabbitMQ
RABBITMQ_ENABLED=true
RABBITMQ_URL=amqp://guest:guest@localhost:5672

# 分块（单位是 token，代码内按 1 token ≈ 2 字符换算）
RAG_CHUNK_SIZE=512
RAG_CHUNK_OVERLAP=64

# Embedding（OpenAI 兼容协议，默认指向阿里云 DashScope）
EMBEDDING_DIMENSION=1024
EMBEDDING_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
EMBEDDING_MODEL=text-embedding-v3
EMBEDDING_BATCH_SIZE=10
OPENAI_API_KEY=sk-xxx

# Elasticsearch
ELASTICSEARCH_ENABLED=true
ELASTICSEARCH_NODE=http://localhost:9200
```

---

## 4. 触发入口：发布接口

### 4.1 Controller

`src/document/document.controller.ts` 新增：

```ts
@Put(':id/publish')
publish(@Param('id') id: string) {
  return this.documentService.publish(id);
}
```

`PUT /documents/:id/publish`，没有 body，无审核环节。

### 4.2 Service.publish()

`src/document/document.service.ts`：

```ts
async publish(id: string) {
  const doc = await this.em.findOne(DocumentEntity, {
    where: { id, deleted: false },
  });
  if (!doc) throw new NotFoundException(`Document ${id} not found`);

  // 仅草稿 / 已发布可发布（已发布再次发布会重建索引）
  if (doc.status !== DocumentStatus.Draft &&
      doc.status !== DocumentStatus.Published) {
    throw new BadRequestException('当前文档状态不允许发布');
  }

  doc.status = DocumentStatus.Published;
  doc.publishTime = new Date();
  const saved = await this.em.save(doc);

  // 读 Mongo 正文（仅用于返回值，不影响管线）
  const contentDoc = await this.contentModel
    .findOne({ _id: doc.contentId, deleted: false }).lean();
  const content = contentDoc?.content ?? null;

  // MQ 失败不影响发布成功
  try {
    await this.pipelinePublisher.afterPublish(saved);
  } catch (error) {
    this.logger.warn(`发布后管线投递失败（不影响发布）：...`);
  }

  return { ...saved, content: content ?? '' };
}
```

要点：

1. **状态机校验**：只允许 `Draft` 或 `Published` 的文档发布。`Published` 可以再次调用，语义是「重建索引」（幂等重跑）。
2. **先写库，再投消息**：保证「数据库已发布」优先于「MQ 投递成功」。
3. **投递失败不回滚**：`try/catch` 只记 warn 日志。代价是可能出现「已发布但没被向量化」的文档，属于可接受的不一致。
4. **构造注入**：`DocumentService` 构造函数多了一个 `DocumentPipelinePublisher`。
5. 已发布文档的正文与 v2 一致，存在 Mongo（`contentId` 关联），不重复写入。

---

## 5. MQ 层（src/mq）

### 5.1 拓扑常量 `mq.constants.ts`

```ts
export const RAG_REINDEX_EXCHANGE = 'rag.reindex.exchange'; // topic 交换机
export const RAG_REINDEX_QUEUE    = 'kh.rag.reindex.queue'; // 队列（kh. 前缀防冲突）
export const RAG_RK_BY_IDS        = 'rag.reindex.by_ids';   // 路由键
```

注意：路由键是 `rag.reindex.by_ids`（点号），而交换机是 topic 类型，所以未来可以扩展出 `rag.reindex.by_category` 等模式。

### 5.2 消息体 `pipeline.messages.ts`

```ts
export type ReindexType = 'BY_DOC_IDS';

export interface ReindexMessage {
  taskId: string;        // UUID，用于日志追踪
  type: ReindexType;     // 目前只有 BY_DOC_IDS
  documentIds?: string[];
}
```

`ReindexMessage` 直接用于路由：`BY_DOC_IDS` → 按文档 ID 重建；消费侧未识别的 `type` 只 warn 后忽略（向前兼容）。

### 5.3 `RabbitMqService`（核心）

职责是把 AMQP 的模板代码收敛到一个服务里。

**（1）构造时只读开关，不在构造函数里连网**

```ts
this.enabled = this.config.get('RABBITMQ_ENABLED', 'true') !== 'false';
```

**（2）`onModuleInit` 建连**

- `amqp.connect([url])` 得到 `AmqpConnectionManager`，自带断线重连；
- 绑定 `connect` / `disconnect` / `connectFailed` 三类事件日志；
- `redactAmqpUrl()` 把 URL 里的密码替换为 `***`，避免日志泄漏凭据。

**（3）channel 的 setup 回调**

```ts
this.channel = this.connection.createChannel({
  json: true,   // payload 自动 JSON.stringify
  setup: async (ch: ConfirmChannel) => {
    await this.assertTopology(ch);   // 声明交换机 / 队列 / 绑定
    await this.bindConsumers(ch);    // 注册已登记的处理函数
  },
});
```

`setup` 由 amqp-connection-manager 在**每次（重）连接成功时**重新执行，因此断线重连后拓扑与消费者会自动恢复。

**（4）带超时的就绪等待**

```ts
await Promise.race([
  this.channel.waitForConnect(),
  new Promise((_, reject) => setTimeout(
    () => reject(new Error(`RabbitMQ 连接超时（${timeoutMs}ms）：...`)),
    timeoutMs)),  // RABBITMQ_CONNECT_TIMEOUT_MS，默认 15000
]);
```

超时会打印排障提示（服务未启动 / 5672 被占用 / 账号密码错误），然后关闭连接并**抛出异常**——也就是说 MQ 是启动强依赖：连不上则应用启动失败。这是与 `RABBITMQ_ENABLED=false` 的明确区别（禁用则不连、不报错）。

**（5）handler 注册表**

```ts
private readonly handlers = new Map<string, MessageHandler>();

registerHandler(queue: string, handler: MessageHandler) {
  this.handlers.set(queue, handler);
}
```

消费者通过 `registerHandler(queue, fn)` 登记，`bindConsumers` 在连接就绪后统一 `ch.consume(...)`。

**（6）发布**

```ts
async publish(exchange, routingKey, payload): Promise<boolean> {
  if (!this.enabled || !this.channel) { warn; return false; }
  try {
    await this.channel.publish(exchange, routingKey, payload, {
      contentType: 'application/json',
      persistent: true,   // 消息持久化，重启不丢
    });
    return true;
  } catch (e) { warn; return false; }
}
```

返回 `boolean` 而非抛错——调用方（发布接口）不需要为 MQ 故障中断主流程。

**（7）消费确认策略**

```ts
ch.consume(queue, async (msg) => {
  try {
    await handler(msg);
    ch.ack(msg);                         // 成功：确认
  } catch (error) {
    logger.error(`消费失败 queue=${queue}: ...`);
    ch.nack(msg, false, false);          // 失败：不重新入队、不批量
  }
});
```

`nack(msg, false, false)` 表示**丢弃且不重回队列**，没有死信队列，也没有重试。同样体现了「尽力而为、不阻塞」的取舍：消费失败只会导致这篇文档暂时没有向量，重新发布即可重建。

**（8）销毁**：`onModuleDestroy` 依次关闭 channel 与 connection。

### 5.4 生产者 `DocumentPipelinePublisher`

```ts
async afterPublish(document: DocumentEntity) {
  await this.triggerRagReindex(document.id);
}

private async triggerRagReindex(documentId: string) {
  const message: ReindexMessage = {
    taskId: randomUUID(),
    type: 'BY_DOC_IDS',
    documentIds: [documentId],
  };
  const ok = await this.rabbit.publish(RAG_REINDEX_EXCHANGE, RAG_RK_BY_IDS, message);
  this.logger.log(`RAG 重建索引${ok ? '已投递' : '投递失败'}：...`);
}
```

只是消息工厂 + 一次 publish，不关心结果。`taskId` 用于在生产者与消费者日志之间串联同一次任务。

### 5.5 消费者 `DocumentPipelineConsumer`

```ts
constructor(rabbit: RabbitMqService, orchestrator: PipelineOrchestrator) {
  this.rabbit.registerHandler(RAG_REINDEX_QUEUE, (msg) => this.handleRag(msg));
}

private async handleRag(msg: ConsumeMessage) {
  const body = this.parseJson<ReindexMessage>(msg);
  await this.orchestrator.handleRagReindex(body.type, body.documentIds);
}
```

**注册时机很关键**：在**构造函数**里调用 `registerHandler`，而不是 `onModuleInit`。因为 Nest 的模块初始化顺序会先实例化 provider，再逐个调用 `onModuleInit`。`RabbitMqService` 的 `bindConsumers` 发生在它的 `onModuleInit` 中，此时 handler 必须已经登记，否则消息不会被消费。

### 5.6 模块装配 `mq.module.ts`

```ts
@Global()
@Module({
  imports: [PipelineModule],
  providers: [RabbitMqService, DocumentPipelinePublisher, DocumentPipelineConsumer],
  exports: [RabbitMqService, DocumentPipelinePublisher],
})
export class MqModule {}
```

标 `@Global()`，这样 `DocumentModule` 不用显式 import 就能注入 `DocumentPipelinePublisher`。Pipeline 通过 import 引入，消费者才能注入编排器。

---

## 6. 管线层（src/pipeline）

### 6.1 类型 `types/pipeline.types.ts`

- **`DocumentChunk`**：分块结果，同时是 ES 文档的来源。关键字段：
  - `chunkId`：SHA-256(`documentId:index`) 前 64 个 hex 字符，作为 ES 的 `_id`，保证重建时**覆盖而非重复**；
  - `content`：实际送去嵌入的文本（通常带章节标题前缀）；
  - `heading` / `chunkIndex` / `totalChunks`：检索展示与定位；
  - 元数据 `categoryId` / `authorId` / `teamId` / `docStatus` / `publishTime`：供未来做「按团队 / 作者 / 状态」过滤检索；
  - `embedding`：分块阶段为空，向量化后填充。
- **`PipelineDocument`**：Postgres 实体 + Mongo 正文的合并快照，管线内部统一 DTO。

### 6.2 编排器 `pipeline.orchestrator.ts`

```ts
async handleRagReindex(type, documentIds?) {
  if (type !== 'BY_DOC_IDS' || !documentIds?.length) {
    this.logger.warn(`忽略未支持的 RAG 消息：type=${type}`);
    return;
  }
  const docs = await this.loadDocumentsByIds(documentIds);
  for (const doc of docs) {
    try { await this.reindexOne(doc); }
    catch (e) { this.logger.error(`RAG 索引失败：documentId=${doc.id}, ...`); }
  }
}
```

**单篇 `reindexOne()` 的流水线**：

```ts
if (!doc.content?.trim()) { warn; return; }       // 空正文跳过

await this.vectorIndexService.deleteByDocId(doc.id);  // ① 先删旧块

const chunks = await this.chunkingService.chunk({...});  // ② 分块
if (!chunks.length) return;

const embeddings = await this.embeddingService.embedBatch(  // ③ 批量向量化
  chunks.map(c => c.content),
);
chunks.forEach((c, i) => { c.embedding = embeddings[i]; }); // ④ 回填

await this.vectorIndexService.indexChunks(chunks);            // ⑤ bulk 写 ES
```

设计细节：

- **先删后写**：避免重复发布时旧块残留。删与写在 ES 侧不是原子操作，中途失败可能短暂出现「只有旧块」或「空块」，但对检索是安全的（最坏是查不到，而非查到脏数据）。
- **逐篇隔离**：每篇 `try/catch`，一篇失败不影响同批其他文档。
- **`toIsoDate()`**：ES `date` 字段只接受 ISO-8601，`Date#toString()` 会被拒绝，所以统一转换；非法日期返回 `null`。
- **`loadDocumentsByIds()`**：逐个 ID 查 Postgres（`deleted: false`），再按 `contentId` 查 Mongo 正文，`toPipelineDoc()` 合并成 `PipelineDocument`。
- 编排器不碰 RabbitMQ，只做「加载 → 调服务」的编排，职责边界清晰。

### 6.3 分块 `chunking.service.ts`

基于 LangChain `RecursiveCharacterTextSplitter`，并做了三处定制：

**（1）token ≈ 字符换算**

```ts
const CHARS_PER_TOKEN = 2.0;   // 中英混合保守估计
chunkSize    = RAG_CHUNK_SIZE    * 2;  // 512 → 1024 字符
chunkOverlap = RAG_CHUNK_OVERLAP * 2;  // 64  → 128 字符
```

**（2）分隔符补 H1**

```ts
separators: [
  '\n# ',   // LangChain 内置 markdown 分隔符没有一级标题，补上
  ...RecursiveCharacterTextSplitter.getSeparatorsForLanguage('markdown'),
]
```

`keepSeparator: true` 保留分隔符，避免标题文本被吃掉。

> 注释里写「目标 token 数」，但 LangChain 的 `chunkSize` 实际是**字符数**，所以代码里先乘 2 换算。用 `text-embedding-v3` 时中文约 1 token/字，512 token 对应的 1024 字符对中文来说很宽松，基本不会触发截断。

**（3）标题上下文继承**

```ts
let currentHeading: string | null = null;

for (const text of texts) {
  const headingInChunk = this.extractHeading(trimmed);  // /^(#{1,6})\s+(.+)$/m
  if (headingInChunk) currentHeading = headingInChunk;

  // 同章节后续块通常没有标题行：前缀补上，检索命中时带上下文
  let chunkContent = trimmed;
  if (currentHeading && !HEADING_LINE.test(trimmed)) {
    chunkContent = `${currentHeading}\n\n${trimmed}`;
  }
  ...
}
```

一个问题：`currentHeading` 记录的是块内**第一个**标题，若一个块里横跨多个标题（如 `# A` 后面紧跟 `## B`），`currentHeading` 只会被设为 `A`，块内 `B` 的内容在下一块的前缀中仍会标为 `A`。属于可接受的近似。

**（4）稳定 chunkId**

```ts
chunkId: createHash('sha256')
  .update(`${documentId}:${chunks.length}`)   // 用「当前已产出块数」作为 index
  .digest('hex')
  .slice(0, 64)
```

`chunks.length` 即 `chunkIndex`（push 前求值），因此 chunkId = sha256(documentId:index)。只要正文与分块参数不变，重建产生的 ID 完全一致，ES 写入即「覆盖同 ID」。

**（5）元数据回填**：先切出全部块，再把 `totalChunks` 统一回填。

### 6.4 向量化 `embedding.service.ts`

```ts
this.embeddings = new OpenAIEmbeddings({
  apiKey,                  // EMBEDDING_API_KEY || DASHSCOPE_API_KEY || OPENAI_API_KEY
  model,                   // 默认 text-embedding-v3
  dimensions: this.dimension,  // 默认 1024，必须与 ES dense_vector.dims 一致
  batchSize,               // 默认 10，硬上限 10
  stripNewLines: false,    // Markdown 保留换行
  configuration: { baseURL: baseUrl },  // 默认 DashScope 的 OpenAI 兼容端点
});
```

要点：

- **没有 key 直接启动失败**：构造函数里 `throw new Error('未配置 ... API Key')`。这与 RabbitMQ/ES 的「可禁用、失败只 warn」策略不同，说明向量化没有降级方案。
- **批次钳制**：DashScope `text-embedding-v3` 单次最多 10 条，超过会 400 `InvalidParameter`，所以 `Math.min(configuredBatch, 10)`，且超过时打 warn。
- `embedBatch()` 直接调 `embedDocuments(texts)`，LangChain 内部按 `batchSize` 自动切片。
- `embed()` 是单条便捷封装。

### 6.5 ES 写入 `vector-index.service.ts`

索引名 `kh_chunk`，`onModuleInit` 时：

```ts
this.es = new Client({ node });
const health = await this.es.cluster.health();
await this.createIndexIfNotExists();
// 失败 → warn + this.es = null（后续所有写入静默跳过）
```

**与 MQ 不同的容错策略**：ES 不可用不会阻止应用启动，只把 `es` 置空。

**索引 mapping 关键字段**：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `chunk_id` | keyword | |
| `document_id` | keyword | 雪花 ID 按字符串存，避免 JS long 精度丢失 |
| `document_title` | text + keyword 子字段 | 全文检索 + 精确聚合 |
| `content` | text | 正文（IK 分词生效） |
| `heading` | keyword | |
| `chunk_index` / `total_chunks` / `doc_status` | integer | |
| `category_id` / `author_id` / `team_id` | keyword | 过滤条件 |
| `publish_time` / `indexed_at` | date | |
| `embedding` | `dense_vector(dims=EMBEDDING_DIMENSION, index=true, similarity=cosine)` | kNN 检索 |

settings：1 分片、0 副本、`refresh_interval: 5s`（开发环境的取舍）。

**删除：`deleteByDocId()`**

```ts
await this.es.deleteByQuery({
  index: CHUNK_INDEX,
  query: { term: { document_id: documentId } },
  refresh: true,
});
// 索引不存在（index_not_found）静默返回；其他错误只记日志
```

**写入：`indexChunks()`**

```ts
const operations = chunks.flatMap(chunk => [
  { index: { _index: CHUNK_INDEX, _id: chunk.chunkId } },
  this.buildDocMap(chunk),
]);

const response = await this.es.bulk({ refresh: true, operations });

if (response.errors) { /* 收集失败明细 */ throw new Error(...); }
```

- 用 bulk 批量写，`_id = chunkId` 实现覆盖；
- `buildDocMap()` 过滤空值（`?? null`），只有 `embedding.length > 0` 时才写入 embedding 字段；
- 部分失败会抛错，由编排器按「单篇失败只记日志」处理；
- `refresh: true` 让写入立即可搜（生产环境可改为延迟刷新以提升吞吐）。

---

## 7. 模块装配与启动顺序

`app.module.ts` 新增 `PipelineModule`、`MqModule`，顺序在 `StorageModule` 之前：

```
ConfigModule (global)
PipelineModule   → MongooseModule.forFeature(DocumentContent) + 4 个 service
MqModule (global) → imports PipelineModule：RabbitMqService / Publisher / Consumer
StorageModule
TypeOrmModule...
```

关键时序（Nest 先实例化全部 provider，再按模块顺序调 `onModuleInit`）：

```
① DocumentPipelineConsumer 构造   → registerHandler(QUEUE, fn)
② RabbitMqService.onModuleInit    → connect → setup → assertTopology → bindConsumers（消费已登记的 handler）
③ VectorIndexService.onModuleInit → 连 ES、建索引
④ EmbeddingService 构造           → 校验 API Key
```

①②的顺序由「Consumer 依赖 RabbitMqService、但注册发生在构造期」共同保证。

---

## 8. 数据流示例

以 `curl3.md` 中的示例为例：

```bash
curl -s -X PUT "http://localhost:3000/documents/${DOC_ID}/publish"
```

1. `publish()` 查 Postgres，校验状态，写 `status=1`、`publishTime=now`。
2. Publisher 投递 `{ taskId, type: "BY_DOC_IDS", documentIds: [DOC_ID] }` 到 `rag.reindex.exchange`，rk=`rag.reindex.by_ids`。
3. Consumer 收到消息，记日志 `[RAG] type=... taskId=...`，调 `handleRagReindex`。
4. Orchestrator 加载文档 → `deleteByDocId` 清旧块 → 分块 → 批量嵌入 → `indexChunks`。
5. ES 中可查询：

```
GET /_cat/indices?v
GET /kh_chunk/_search
{ "size": 100, "query": { "match_all": {} } }
```

---

## 9. 设计取向与取舍

| 决策 | 好处 | 代价 |
| --- | --- | --- |
| 发布走 MQ 异步，而非同步处理 | 发布接口快；向量化可重试 / 可批量 | 发布后短时间内检索不到 |
| MQ 投递失败不回滚发布 | 主流程不被从属系统拖垮 | 需人工 / 定时兜底重建 |
| RabbitMQ 连接失败则启动失败（除非禁用） | 早暴露配置问题 | 本地开发必须起 MQ |
| ES 不可用则静默跳过 | 应用照常启动 | 可能「发布成功但无向量」且只有 warn |
| `nack(msg, false, false)` 不重试 | 避免毒消息死循环 | 临时故障丢任务 |
| chunkId 稳定哈希 + `_id` 覆盖写 | 重建幂等，不产生重复块 | 正文变化时旧块要按 document_id 删 |
| 先删后写 | 避免脏块残留 | 非原子，期间检索可能空窗 |
| Embedding key 缺失直接抛错 | 配置缺失不会被悄悄忽略 | 无法「只做解析不做向量化」地启动 |
| 标题前缀注入块内容 | 提升检索语义 | 块内容与实际来源不完全一致 |

---

## 10. 已知问题 / 可改进点

1. **`currentHeading` 粒度**：一个块内出现多个标题时只取第一个，后续块的标题前缀可能标错一级标题。
2. **`RAG_CHUNK_SIZE` 语义**：注释写 token，代码按 2 字符/token 换算；对纯英文会高估字符数（英文约 4 字符/token），块可能偏小。可改用 `@langchain/textsplitters` 的 token 分词器获得精确控制。
3. **消费无重试、无死信队列**：ES 或 Embedding 临时故障会导致该文档静默缺块。可加重试队列 / DLX，或定时扫描「已发布但无 chunk」的文档补偿。
4. **`indexChunks` 部分失败直接抛错**：已写入的部分块不会回滚，下次重建依赖「先删后写」纠正。
5. **`refresh: true`**：每次 bulk 立即刷新，写入多时影响性能；生产可去掉或改为定时刷新。
6. **`deleteByQuery` 与写入之间无锁**：并发发布同一文档时，两次重建可能交错，最终结果不确定（内容一致时因 chunkId 相同而无害）。
7. **`EmbeddingService` 无超时 / 重试**：网络抖动时整批失败，只由编排器记日志。
8. **消息无去重**：`taskId` 仅用于日志，未做消费幂等键（靠 chunkId 覆盖写间接幂等，删除阶段不幂等）。
9. **`es` 索引 mapping 无 `ik_max_word` 显式配置**：`content` 用的是默认 `standard` 分析器，虽然 Dockerfile 装了 IK，但 mapping 未指定 `analyzer: ik_max_word`，**中文分词实际上没有生效**——这是个值得优先修复的点。
10. **`delete` 文档（软删除）时不会触发向量删除**：v3 只在发布时清理，删除草稿/文档后 ES 里可能残留块。

---

## 11. 快速验证清单

1. `docker compose up -d rabbitmq es kibana rustfs postgres mongodb`
2. 配置 `.env`（`RABBITMQ_*`、`EMBEDDING_*` + 有效 `OPENAI_API_KEY`、`ELASTICSEARCH_*`）
3. `npm run start:dev`
4. 上传并发布：
   ```bash
   curl -s -X POST http://localhost:3000/documents/upload/parse -F 'file=@./test-files/申论总结课.pptx'
   curl -s -X PUT http://localhost:3000/documents/<id>/publish
   ```
5. 看日志顺序：`文档发布成功` → `RAG 重建索引已投递` → `[RAG] type=BY_DOC_IDS ...` → `RAG 索引完成：chunks=N` → `ES 批量索引成功`
6. 验证 ES：`GET http://localhost:9200/kh_chunk/_search?size=1`
