# 60. 企业级知识库项目：RAG 混合检索、引用溯源

神光的幸福生活 · [微信原文][source]

我们实现了图谱检索、全文检索，还剩下 RAG 链路的检索，这节实现下：

![插图 1](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/60/01.png)

ES 本身就支持分词后建立倒排索引，实现全文检索

然后又有 dense\_vector 类型实现向量检索：

![插图 2](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/60/02.png)

所以只用 ES 就可以实现向量 + 关键词的混合检索。

![插图 3](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/60/03.png)

百万级文档检索用不着上 Milvus，上千万、上亿再换专门向量数据库就行

检索执行流程：

1.  **双路召回**：一路通过 BM25 做关键词全文召回，一路通过 knn 做向量语义召回；
    
2.  **RRF 粗融合**：使用 RRF（倒数排名融合）对两路召回结果做排名融合，输出融合后的 Top‑K 候选文档集合；
    
3.  **精排重排**：送入 reranker 重排模型做精细化打分重排，过滤噪声，进一步提升文档相关性；
    
4.  **大模型生成**：将重排后的高相关文档作为上下文，交给大模型生成最终回答。

![插图 4](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/60/04.png)

knn 是 K‑Nearest Neighbors，K 近邻，也就是找距离当前向量最近的 K 个向量，就是检索语义最相近的向量的意思。

![插图 5](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/60/05.png)

然后我们按照这个思路来写下代码：

创建 AI 模块，加两个接口：

![插图 6](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/60/06.jpg)

rag/search 是做 RAG 的检索：

混合检索（向量 + 关键词） → RRF 粗融合 → rerank 重排 → top-k 文档这条链路的，返回的是命中的文档

ai/chat 则是在上面的基础上，用 LLM 生成回答

![插图 7](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/60/07.jpg)

首先把 query 向量化、然后走混合检索（向量 + 关键词），用 RRF 粗融合后、用 Reranker 模型重排，取最相关的 top-k

然后是 /ai/chat

![插图 8](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/60/08.png)

/ai/chat 是在检索到上面的检索流程基础上，构建上下文

提示词 + 检索到的文档，让大模型生成回答

最后同步返回生成的内容

这里没做 SSE，只是跑通流程

后面会单独做 /stream 版的接口

我们来看下具体的代码细节：

> [视频 1 · 在微信原文观看][source]

RAG 流程写完，我们来测一下：

> [视频 2 · 在微信原文观看][source]

这样，RAG 混合检索的功能就完成了。

检索、溯源都没啥问题：

![插图 9](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/60/09.jpg)

后面加上 SSE 的协议，再实现前端部分，就可以实现这样的引用效果：

![插图 10](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/60/10.png)

> 这节代码在 https://gitcode.com/guang-agent/knowledge-hub-backend 的 v11 分支

## 总结

这节我们实现了 RAG 检索链路

ElasticSearch 本身会对文档用分词器来分词，建立倒排索引，可以实现关键词检索

然后还提供了 dense\_vector 类型建立向量索引，实现语义检索

这样只用 ElasticSearch 就可以实现混合检索（关键词 + 向量）

我们之前完成了文档写入 kh\_chunk 的链路

这节实现了混合检索 → RRF 粗融合 → rerank 重排 → AI 生成回答的流程，并且能够溯源。

这样我们的文档从发布后的三条链路处理，到三个场景的检索就全部完成了。

[source]: https://mp.weixin.qq.com/s?__biz=MzYzNzI2MTI2Nw%3D%3D&mid=2247487584&idx=1&sn=aea857b055fc2b3a37a699f525272151
