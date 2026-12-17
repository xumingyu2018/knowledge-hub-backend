# 66. 企业级知识库项目：Agentic RAG 大模型自主检索

神光的幸福生活 · [微信原文][source]

这节我们实现下 Agentic RAG

普通 RAG 是「用户提问 → 检索文档 → 把文档 + 问题丢给 LLM 生成答案」，是单向固定流程。

Agentic RAG 的核心差异：**让大模型自己决策什么时候检索、检索什么、要不要多次检索、是否改写查询、判断拿到的资料够不够回答问题，资料不足时继续搜集信息**，不再是固定一次检索的流水线。

整体架构分成这几个核心模块：

1.  **意图路由（Planner）**
    
      
    进 Agent 之前先判断本轮要干什么，并给出一条建议检索词。意图只有五类：闲聊、个人偏好、知识库、联网、知识库不足再联网。
    
    闲聊和偏好不挂检索工具；内部制度只挂知识库；公开时效只挂联网；两者都可能时两套都挂。
    
    这样 Agent 不是面对「永远可以搜一切」，而是本轮被允许的工具集合。识别失败时默认按知识库处理，避免内部问题漏检。
    
2.  **混合检索（Retriever）**  
    只查当前用户可见文档（公开、所在团队、自己写的）。
    
    关键词 BM25 + 向量召回，RRF 融合后再 rerank，分数低于阈值的丢掉。
    
    这一层解决「找得到」，不负责「是不是在回答这个问题」。
    
3.  **切题评估（Grader）**  
    有命中再判断资料和问题是不是同一主题。
    
    空结果直接不足；有条数但和问题不沾边（问加班餐补、命中差旅报销）判不切题，不能当制度依据。
    
4.  **查询改写（Rewriter）**  
    评估不足后，根据原问题、上次检索词和为何不够，换一种问法再查。
    
    要不要改写、改完用什么词再搜，都由模型自主决定。
    
5.  **Agent 循环（Orchestrator）**  
    真正的决策在这里。本轮最多三次工具角色：
    
    工具本身只做一步，要不要再查、用什么新词、要不要上网，由模型看评估结果决定。
    
    流程是这样的：
    
    retrieve\_knowledge
    
    → 切题：直接作答，句末标 \[n\]
    
    → 不足：rewrite\_query → 再 retrieve\_knowledge（知识库最多两次）
    
    → 仍不足且允许联网：web\_search
    
    → 纯知识库仍没有：明确说库里没有，禁止用记忆编制度
    

-   retrieve\_knowledge：检索一次并评估
    
-   rewrite\_query：按评估改写
    
-   web\_search：网络搜索公开信息
    

7.  **生成与引用**
    
    只有评估切题的资料会进上下文。回答里依据哪条就标 `[1]`、`[2]`，前端只展示真正引用过的来源。
    

一次提问的完整路径是：

建/续会话 → 加载短期记忆 → 意图路由 → 按意图挂工具 → 拉长期记忆 → Agent 循环 → 流式作答 → 把引用过的资料和对话写入会话与记忆。

![插图 1](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/66/01.png)

前端画出来就是这样的过程：

意图 → 知识库 → 评估 → 改写 → 再检索 → 联网 → 思考 → 正文。

上面就是 Agentic RAG 的实现思路。

大模型自主决策是否检索、检索什么、评估够不够、不够就改写再查、仍不够再联网。

![插图 2](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/66/02.png)

大概理清了思路，我们来写下代码：

先看下后端代码：

![插图 3](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/66/03.png)

意图识别、切题评估、改写查询都要用 structured ouput 约束输出的格式。

![插图 4](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/66/04.png)

意图识别返回 intent 意图、以及 query 

意图分为这几种：

![插图 5](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/66/05.png)

也就是这些：

![插图 6](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/66/06.png)

然后切题评估返回 relevant （布尔值）是否切题，以及 reason 不切题原因

之后给到查询改写，基于上次不切题的原因和上次的 query，原始问题，重写一个新的 query

看下代码：

> [视频 1 · 在微信原文观看][source]

主要是意图识别、Agent Loop 这些是新加的。

然后在前端对接一下：

> [视频 2 · 在微信原文观看][source]

代码理清了，我们来整体测一下效果：

> [视频 3 · 在微信原文观看][source]

能够识别出不同的意图，并且用 Agent Loop 来自主决策检索过程：

![插图 7](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/66/07.png)

![插图 8](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/66/08.png)

![插图 9](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/66/09.png)

![插图 10](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/66/10.png)

这样我们 Agentic RAG 就完成了。

> 这节前端代码在 https://gitcode.com/guang-agent/knowledge-hub-frontend 的 v17 分支

> 这节后端代码在 https://gitcode.com/guang-agent/knowledge-hub-backend 的 v17 分支

## 总结

这节我们实现了 Agentic RAG 的流程。

Agentic RAG 是让大模型自主决策怎么检索、query 是什么、要不要重新检索

先做意图识别，然后把混合检索 + 切题评估、重新检索、网络搜索封装成 tool，在 Agent Loop 里让大模型自主调用

前端根据不同的事件、以及不同的 tool 渲染不同卡片就可以了

Agentic RAG 解决了传统 RAG 固定单次检索的局限性，用自主决策循环（Agent Loop）解决复杂问题下检索不到、检索不准的痛点，让知识库问答具备自适应搜集信息的能力。

[source]: https://mp.weixin.qq.com/s?__biz=MzYzNzI2MTI2Nw%3D%3D&mid=2247487932&idx=1&sn=9d1efa856c25ecc1b5ece1442cd2497f
