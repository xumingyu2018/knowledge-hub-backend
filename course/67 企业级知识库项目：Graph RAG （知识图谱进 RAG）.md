# 67. 企业级知识库项目：Graph RAG （知识图谱进 RAG）

神光的幸福生活 · [微信原文][source]

前面实现了知识库的 Agentic RAG，大模型自主决策怎么检索。

先做意图识别，按意图挂载不同 tool 并创建 Agent

进入 Agent Loop 后：

知识库轮次会调 retrieve\_knowledge：一次检索加一次切题评估

不够切题就由 Agent 调 rewrite\_query，再用新词再检索一次，最多两次

网络搜索不是每轮都上，只在意图允许时才挂 web\_search。

![插图 1](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/67/01.png)

这节我们把图谱检索也加入 Agent Loop

查知识库的意图（kb / kb\_then\_web ）会同时挂上 retrieve\_graph

![插图 2](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/67/02.png)

看下后端代码：

> [视频 1 · 在微信原文观看][source]

其实就是加一个图谱检索的 tool

![插图 3](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/67/03.png)

意图识别需要图谱检索的时候，根据 graphQueries 去拼 cypher 语句来检索：

![插图 4](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/67/04.png)

cypher 语句就是根据关键词去检索实体，然后再根据实体检索相关的关系、文档。

这样 Agent Loop 里需要检索的时候，就会做知识库混合检索 + 图谱检索。

再看下前端代码的改动：

![插图 5](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/67/05.png)

前端的 useChat 会自动识别出 part  类型

我们会根据 part.type 区分，或者如果是 tool part 的话，根据 tool name 区分

识别出对应的部分，渲染对应组件就可以了

这里要渲染一个 echarts 的力导图

> [视频 2 · 在微信原文观看][source]

然后我们整体测一下：

> [视频 3 · 在微信原文观看][source]

现在意图识别需要检索知识库、图谱的时候，会并行检索：

![插图 6](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/67/06.png)

![插图 7](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/67/07.png)

![插图 8](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/67/08.png)

基于两个 tool 的结果来生成回答。

这样，我们就在 Agentic RAG 的 Agent Loop 里加上了图谱检索。

这种基于知识图谱的 RAG 也叫做 Graph RAG。

> 这节前端代码在 https://gitcode.com/guang-agent/knowledge-hub-frontend 的 v18 分支

> 这节后端代码在 https://gitcode.com/guang-agent/knowledge-hub-backend 的 v18 分支

## 总结

我们把图谱检索封装成了 tool，加入了 Agentic RAG 的 Agent Loop

意图识别出需要知识库检索、图谱检索的时候，会并行 tool call

同时执行两个 tool，拿到结果返回给大模型

图谱检索我们会用大模型拆出的短词，拼接 cypher 语句，先检索知识实体节点，然后拿到关系、文档这些一并返回。

我们在 LangSmith 里观测了详细的过程。

至此，我们的 Agentic RAG 升级为 Agentic Graph RAG，同时支持混合文本检索与知识图谱检索。

[source]: https://mp.weixin.qq.com/s?__biz=MzYzNzI2MTI2Nw%3D%3D&mid=2247487969&idx=1&sn=ef935de3daeb18960cf628bf1c3bd00b
