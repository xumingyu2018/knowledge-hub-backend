# 48. 真实Agent 简历参考库(知识库 RAG专场)

神光的幸福生活 · [微信原文][source]

陆陆续续很多同学转型到了 Agent 全栈岗，在 里分享过学员经验。

我问过他们，大部分都是包装的和公司业务结合的 RAG 相关的项目。

所以 RAG 是重中之重，再单独加一节知识库简历专场，大家可以参考来写自己的简历。

再就是上节更了 RAG 相关的面试题，大家可以结合这些简历再看下。

这些简历里很多东西都是上节面试题里问的。

简历、面试题相互印证。

## 第一份

![插图 1](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/01.png)

![插图 2](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/02.png)

这是金融领域的知识库，用于投研人员根据内部文档来做投资的判断。

文档解析用的 MinerU，这是一个主流的文档解析方案，能够把 pdf、ppt 等解析成 markdown 格式。

分块是根据章节拆分，然后内部再根据长度做递归拆分，合并到 chunk 大小

图片的处理比较有意思：用多模态大模型生成图片描述，源文件上传 MinIO

转成 !\[图片描述\](图片地址)这种格式，放到解析好的 markdown 里

这样图片就也可以通过语义检索了。

具体的检索是向量 + 关键词混合检索。

做了意图识别、查询改写、支持多跳检索、失败重试

这些都是 Agentic RAG，也就是让大模型决定怎么检索、要不要重新检索。

通过保存元数据实现引用溯源，一般都这样做，就是存文档分块信息的时候，加上文件、页码、版本等元数据，这样可以引用溯源。

![插图 3](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/03.png)

## 第二份

![插图 4](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/04.png)

![插图 5](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/05.png)

这是企业内部的知识库

文档解析也是用的 MinerU，因为它能处理公式、扫描的图片等复杂内容

文件的二进制开始有一部分字节可以判断格式，通过这个可以区分不同文件类型，做不同处理

用的父子分块策略，就是上节面试题讲到的：

子块用于精确向量匹配，然后拿到父块的完整内容，用来给大模型生成回答。

这个自定义了一套 AGUI 协议，前面我们学过 Vercel AI SDK 的那个 Data Stream Protocol

其实一般用那个就行，更全更完善，支持 vue、react 等各种前端框架接入，不用自己解析协议

意图识别，然后输出结构化 JSON，这个一般都是 LLM + Few Shot（少量案例）来做，加上 CoT（思维链，就是让它输出思考过程）能提升复杂逻辑的推理效果

![插图 6](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/06.png)

## 第三份

![插图 7](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/07.png)

这是一个食品公司内部的知识库

用了混合检索、HyDE 假设文档检索、MCP 联网搜索 3 路并发

混合检索就是基于 query，走向量 + 关键词的检索，匹配出一些 chunk

HyDE 假设文档是基于 LLM 根据 query 生成一份假想回答文档，根据这个去做向量化，去匹配出一些 chunk

然后这两路做 RRF 粗融合，取前面的 top-k 的 chunk

网络搜索也会拿到一些信息

这些一起走 rerank 重排序，留下最相关的信息

之后用这些来给大模型生成回答

![插图 8](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/08.png)

用户提问接入后，基于 LangGraph 同时启动 3 个任务并行执行，无需串行等待，大幅降低问答整体响应延迟：

1.  使用原始用户 Query，执行向量+关键词混合检索，召回本地食品知识库文档切片
    
2.  调用 LLM 生成 HyDE 假设文档，通过假想文档向量检索本地知识库，补充原始 Query 漏召回的内容
    
3.  通过 MCP 调用联网搜索，获取本地知识库缺失的行业实时信息与新规资料
    

三路全部返回结果后：

先将混合检索与 HyDE 两路本地检索的结果合并，做 RRF 粗融合、去重

选出的结合和网络搜索的结果一起走 rerank 重排，选出最相关的一批文档

交给 LLM 生成最终答案。

其实也没啥，就是加了一个假设文档的检索角度，召回文档的更多

![插图 9](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/09.png)

其他的就是也用了 MinerU 解析文档，然后图片也是用大模型生成图片描述来检索

![插图 10](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/10.png)

自定义了 6 种 SSE 事件，这个其实和上面一样，用 Vercel AI SDK 的 Data Stream Protocol 更好更全

## 第四份

![插图 11](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/11.png)

![插图 12](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/12.png)

这是工业产品领域的知识库，主要是工程师、售前售后等查资料用

也是用 MinerU 解析文档，图片也是用大模型转为图片描述，原文件传 MinIO

代词的指代消解、查询重写，这些都是必备的

这个也是三路并行召回：

混合检索、HyDE 假设文档检索、MCP 调用 WebSearch 网络搜索

然后走 RRF 加权融合、以及 rerank 重排

你会发现不同公司做知识库的方案都差不多，看的多了就熟悉了

简历怎么写、入职以后怎么做，都可以参考

![插图 13](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/13.png)

## 第五份

![插图 14](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/14.png)

这是用于企业内部 QA 的 Graph RAG 项目

用到了 向量 + 知识图谱 的混合检索

做了结构化溯源，这个其实就是 chunk 在存储的时候额外存一下文件路径、章节、权限、版本等元数据

这个还写了评测部分，具体指标就是上节简历里讲的那些

![插图 15](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/47/09.png)

这里需要构建一个评测集用来跑那些指标

![插图 16](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/16.png)

## 第六份

![插图 17](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/17.png)

![插图 18](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/18.png)

这也是企业内部文档的知识库

用的 MinerU 解析文档，图片用大模型识别后转成图片描述来检索

也是三路并行检索：向量、HyDE 假设文档检索、网络搜索

然后 RRF 粗融合、rerank 重排

这种三路融合见过很多次了，算是常用方案

其实 HyDE 假设文档检索，只是让召回的文档更多一些，然后让 Reranker 重排模型来选真正相关的，

和前面只用向量 + 关键词的混合检索差别不大

## 第七份

![插图 19](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/19.png)

![插图 20](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/20.png)

这是喜之郎内部的一个员工知识库

先用大模型做了意图识别，走三个分支：

1.  ES 混合检索（向量 + 关键词），ES 本身也支持向量、支持全文检索，只用它就可以做到混合检索
    
2.  MySQL 结构化查询，生成 sql 语句
    
3.  Neo4j 知识图谱检索，生成 cypher 语句
    

当然，这三条分支分别是用于不同场景的

-   混合检索用于报销政策类文档查询
    
-   Text2SQL 用于业务数据查询，比如假期剩余天数
    
-   Text2Cypher 用于组织架构关系查询
    

文档处理方式和之前一样，MinerU 解析，图片用大模型生成描述来检索

文档用父子分块策略

意图识别、query 改写、query 路由、混合检索、Rerank 重排 这些都是常规方案

然后也做了评测的问题集，用来自动化跑指标，并且也会有人工抽检打分

![插图 21](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/48/21.png)

类似喜之郎这种非互联网公司，也有 Agent 岗位

其实前面的食品公司、制造业等都需要 Agent 开发，不只是互联网公司

这几十份简历里也很多都不是互联网公司的 Agent 项目

甚至我们三线城市，比如潍坊、乌鲁木齐等，也有好多 Agent 开发岗位

所以大家如果转 Agent 全栈开发，可以试试非互联网公司，目前好几个同学入职了机器人、制造业等公司

## 总结

知识库是 Agent 简历中常见项目，也是面试的重中之重，我们集中看了一些 RAG 相关简历

看的多了你会发现一些共性：

文档解析基本都是用 MinerU，然后图片用大模型转成图片描述来参与检索，源文件上传 MinIO

很多会用到父子分块策略，子分块用于向量精确检索，然后关联的父分块用来给到大模型生成回答

引用溯源这个必做，就是保存文档信息的时候同时保存元数据，比如文件路径、页码、版本等

和前端的 SSE 交互协议很多都是自己定义了一些事件类型，但这种比较麻烦也不全，完全可以直接用 Vercel AI SDK 的 Data Stream Protocol

意图识别都是 LLM + Few Shot + CoT 思维链的方式来做

很多简历用到了 HyDE 假设文档检索，这个就是基于 query 让大模型生成一个符合文档格式的回答用来检索

和混合检索、网络检索的结果一起 rerank 重排，选出最相关的文档来生成回答

这个就是召回的角度多了一个而已，和只用混合检索差别不大

评测部分要准备一个评测数据集，具体的评测指标就是上节讲的那些

其余的比如 Query 改写、混合检索、RRF 粗融合等都是必备的

简历看的多了，你对 RAG 知识库项目怎么写简历，到了公司怎么做类似项目的方案设计就比较清楚了，都差不多的。

[source]: https://mp.weixin.qq.com/s?__biz=MzYzNzI2MTI2Nw%3D%3D&mid=2247487408&idx=1&sn=db9f6b9100c0fee39a41b29889946ff6
