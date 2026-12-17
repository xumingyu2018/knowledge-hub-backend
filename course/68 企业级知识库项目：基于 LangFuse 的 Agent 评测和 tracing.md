# 68. 企业级知识库项目：基于 LangFuse 的 Agent 评测和 tracing

神光的幸福生活 · [微信原文][source]

这节我们加入 LangFuse 做全链路监测、Agent 评测。

之前接入了 LangSmith：

> [视频 1 · 在微信原文观看][source]

![插图 1](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/68/01.png)

配几个环境变量就可以自动接入 tracing 全链路观测。

可以看到上下文、tool call、耗时、token 消耗等

开发可以用这个调试，但是线上不能用这个，收费的，而且私有部署也很贵

所以我们一般会用 LangFuse

![插图 2](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/68/02.png)

包括 tracing、以及 dataset、experiment 这些，其实功能都差不多。

我们来接入下：

首先是 tracing：

> [视频 2 · 在微信原文观看][source]

LangFuse 需要用 OpenTelemetry 做函数插桩，也就是 span

拿到参数、返回值等数据，然后用 LangFuse 的 span processor 上报

还可以用 startActiveObservation 自主上报一些观测数据

![插图 3](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/68/03.png)

然后跑一下整个流程就可以在 LangFuse 那边看到全流程观测数据了：

> [视频 3 · 在微信原文观看][source]

全流程观测切到了 LangFuse

接下来做一下 Agent 评测：

评测是 Agent 很重要的部分，比如检索出的文档对不对、回答有没有忠实于文档、会不会胡编

这些都有对应的指标，比如召回率、精确率、忠实度等：

![插图 4](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/47/09.png)

这些是 RAG 相关的指标，其余的还有：

-   意图识别是否准确
    
-   应该检索、联网、查图谱的时候，有没有真的这么做
    
-   检索首轮不够时，有没有改写检索词再查一次
    

这些也都要加对应的指标

总之，除了 RAG 那部分指标是通用的，其余的都是根据业务流程来

我们准备一下数据集、评估器，然后跑一下实验：

> [视频 4 · 在微信原文观看][source]

跑实验是用这个 api：

![插图 5](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/68/05.png)

准备下数据集，也就是问题、预期输出这些，这个是根据文档之类的来的

然后写一下评估器，就是各种指标的计算，RAG 相关的比较固定，再加上一些业务相关指标

大部分是公式计算，有的要用大模型来判断，比如 RAG 生成内容后的判断，这叫做 LLM as Judge

之后跑 Agent 的方法也得单独实现，因为这里不需要 SSE

把这些准备好，就可以跑实验了，跑完会自动上报 langfuse 平台

![插图 6](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/68/06.png)

我们跑一下：

> [视频 5 · 在微信原文观看][source]

准备一个数据集，用来跑实验

跑完实验可能拿到一些指标的值

根据这些指标值来优化，优化完继续跑实验，直到指标值达到预期

你看 Agent 简历里很多都加了这些评测、甚至指标的具体值：

![插图 7](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/68/07.png)

这个就是构建了数据集，然后跑了一些指标，比如召回率（Recall@K）、正确率（Precission@K）

![插图 8](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/68/08.png)

这个也是

![插图 9](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/68/09.png)

这个有一些自定义的指标，比如意图识别准确率，用了 LLM as Judge 评测了一些指标

![插图 10](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/68/10.png)

这个也是 RAG 的比较固定的那几个指标

![插图 11](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/68/11.png)

这个有不少业务相关的自定义指标

![插图 12](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/68/12.png)

这个是比较固定的 RAG 指标

![插图 13](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/68/13.png)

这个也是

![插图 14](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/68/14.png)

数据集是要自己准备的

指标的话 RAG 相关的比较固定，其余的都是根据业务来定义

然后你也可以类似上面简历那样，写一些指标到简历上 🤔

> 这节后端代码在 https://gitcode.com/guang-agent/knowledge-hub-backend 的 v19 分支

## 总结

这节我们把 tracing 切到了 LangFuse，并跑了 Agent 评测。

LangFuse 需要用 OpenTelemetry 做函数插桩（span），然后用 span processor 转成 LangFuse 格式上报

除了自动上报的数据，也可以自定义一些观测目标，自己上报数据（用 startActiveObservation  的 api）

Agent 评测的话主要是跑实验，需要准备数据集、评估器，以及单独的跑 Agent 的入口，之后用 LangFuse 的 experiment api 来跑并上报

具体的指标是根据业务来的，但是 RAG 相关的比较固定，比如 reall@k、precession@k 等，再就是用 LLM as Judge 判断的一些指标

跑完实验拿到指标值后，可以针对性优化，直到指标值达到预期

主要是跑实验的过程搭好就可以了，具体的数据集、指标（评估器）可以根据业务来调整。

你可以看到很多 Agent 简历里都写了评测部分，甚至还写了具体的指标值，这是很重要的一块。

[source]: https://mp.weixin.qq.com/s?__biz=MzYzNzI2MTI2Nw%3D%3D&mid=2247488089&idx=1&sn=9196fbb8491420819f35a9cf8e61b0f5
