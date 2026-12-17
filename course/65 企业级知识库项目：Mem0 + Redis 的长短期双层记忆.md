# 65. 企业级知识库项目：Mem0 + Redis 的长短期双层记忆

神光的幸福生活 · [微信原文][source]

现在 AI 问答的每一轮对话都是独立的，没有记忆。

实际上 Agent 都会做短期记忆、长期记忆。

短期记忆就是最近会话聊的几轮内容，刚聊了什么。

长期记忆就是用户的一些信息、偏好等跨会话也能记住。

![插图 1](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/65/01.png)

我们用 mem0 + redis 来实现：

**Redis 短期记忆**：

存的是当前会话的「滑动窗口」：

最近约 20 条 user / assistant 原文（默认 TTL 24 小时）。

Key 按 用户 + 会话 隔离，例如

kh:chat:{userId}:{sessionId}:messages

下一轮回答前先从 Redis 取出这几轮对话，拼进 Agent 上下文继续聊；

比如追问「那这个谁负责」时，会用最近几轮改写 query，避免只拿当前这一句去搜知识库。

那如果到了 TTL，过期了咋办？

这时会从 PostgreSQL 取最近 N 条回填 Redis，再给模型用

此外，聊得很长时，窗口外的轮次还会做摘要压缩，避免把整段历史塞进模型。

![插图 2](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/65/02.png)

**Mem0 长期记忆**：

存的是抽出来的事实，不是聊天原文。每轮答完后，先用分类器判断有没有「新事实」、该进哪一层，再 add (抽取要求用简体中文)

-   用户层（user\_id）：换会话还要认得的人——身份、岗位、团队、回答偏好、长期约束。
    
-   会话层（user\_id + run\_id=sessionId）：只活在这一窗的任务、进度、待办。
    
-   不写：寒暄、助手根据文档说出的制度/负责人、网络搜索结果。知识库内容不能当成用户画像。
    

下一轮对话用当前问题去 Mem0 search

命中的句子做成系统消息（【用户长期记忆】/【当前会话记忆】）交给模型。

删会话只清会话层，用户层还在。

![插图 3](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/65/03.png)

总体流程：

-   用 sessionId 加载短期窗口（Redis，miss 则 Postgres）
    
-   并行：按上下文改写后的 query 检索知识库 + Mem0 search
    
-   Agent 看到：画像 / 会话记忆 + 最近几轮 + 本轮资料 + 当前问题
    
-   流式回答；问答应写入 Postgres，并回写 Redis
    
-   异步跑分类器，该写才写 Mem0（add 抽取是异步的，刚写完立刻追问可能暂时搜不到）

![插图 4](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/65/04.png)

我们按照这个方案来实现下后端代码：

> [视频 1 · 在微信原文观看][source]

我们分别看了短期记忆、长期记忆、问题改写的 service 实现，然后再 chat 接口里加入了记忆的读取、写入。

![插图 5](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/65/05.png)

代码流程理清后，我们来测一下：

首先是短期记忆：

> [视频 2 · 在微信原文观看][source]

它能知道最近聊过啥：

![插图 6](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/65/06.png)

会把这个、那个替换成具体的东西，改写 query 后再检索：

![插图 7](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/65/07.png)

聊了一定轮次后会触发摘要：

![插图 8](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/65/08.png)

短期记忆没问题，我们来测一下长期记忆：

> [视频 3 · 在微信原文观看][source]

首先长期记忆的事实应该从用户 query 里抽取，ai 回答的基于检索文档的内容，不需要抽取事实。

比如我们在 AI 问答聊这些：

![插图 9](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/65/09.png)

分类器会把它归为 user 层记忆来抽取：

![插图 10](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/65/10.png)

写入到 mem0：

![插图 11](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/65/11.png)

后续会根据 query 检索 mem0 里的相关长期记忆：

![插图 12](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/65/12.png)

来生成回答：

![插图 13](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/65/13.png)

这就是跨会话的长期记忆

你天天用豆包，为啥他知道你的各种信息、偏好，就是抽取了这些事实作为长期记忆

> 这节前端代码没有改动，可以跑 main 或者 v15 分支代码

> 这节后端代码在 https://gitcode.com/guang-agent/knowledge-hub-backend 的 v16 分支

## 总结

这节我们基于 Redis、PostgreSQL 搭配 Mem0 搭建了 Agent 双层记忆系统

解决了每轮对话相互独立、缺少记忆能力的问题

Redis 存储会话滑动窗口作为短期记忆，过期可从 Postgres 回填，长对话自动摘要压缩

长期记忆依托 Mem0 实现，通过异步分类器从用户提问里抽取事实，区分用户层（跨会话永久保留的个人信息、偏好）和会话层（仅当前任务生效的临时信息）

知识库内容、AI 输出的回答不会被抽取存入记忆

现在的流程：

-   接口先读取短期会话历史，并行完成 query 改写、知识库检索、Mem0 长期记忆检索
    
-   将会话历史、用户长期记忆、检索资料一起送入大模型，流式返回回答
    
-   对话记录持久化存入 Postgres 并同步回写 Redis，异步执行记忆抽取
    

最终实现同会话连续上下文理解，同时支持跨会话记住用户偏好，提升 Agent 问答连贯性。

[source]: https://mp.weixin.qq.com/s?__biz=MzYzNzI2MTI2Nw%3D%3D&mid=2247487883&idx=1&sn=9b512918d1691134542eb51cb20fef3a
