# 63. 企业级知识库项目：SSE 流式 UI 组件渲染

神光的幸福生活 · [微信原文][source]

各种 Agent 产品的 AI 问答基本都是流式的，而且思考过程、工具调用都会有对应组件展示。

比如豆包的：

> [视频 1 · 在微信原文观看][source]

实现这种 UI 效果需要一套 SSE 的协议，比如之前用过的这个：

![插图 1](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/01.png)

Vercel AI SDK 的 Data Stream Protocol 协议

改名了，现在叫 **UI Message Stream Protocol**

Agent 部分还是 LangChain、LangGraph 来做，但是输出的流式内容要用 Vercel AI SDK 转成这种协议

前端用 Vercel AI SDK 的 useChat 来解析、渲染对应的组件：

![插图 2](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/02.png)

我们来看下后端代码的改动：

> [视频 2 · 在微信原文观看][source]

添加一个流式版本的 AI 接口：

![插图 3](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/03.png)

具体的实现是 langchain 负责 Agent 部分：

![插图 4](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/04.png)

对接 Vercel AI SDK 的 UI Message Stream Protocol 实现 SSE 协议的流式返回：

![插图 5](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/05.jpg)

createUIMessageStream 是创建这个 UI Message Stream Protocol 的流

pipeUIMessageStreamToResponse 是把它通过 SSE 的格式写出去

具体的写啥内容出去是在 execute 里定义的：

![插图 6](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/06.png)

![插图 7](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/07.jpg)

就是创建 session，根据 question 检索知识库，拿到相关文档

把这个过程流式写出去

然后开始调用 Agent 来回答：

![插图 8](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/08.png)

这里就是调用 agent 会返回 stream

我们过滤出内容、思考过程（messages）还有工具调用（tools）的部分消息

但这个是 langchain 格式的

用 toUIMessageStream 转成 Vercel AI SDK 格式的协议就好了

最终就是这种效果：

![插图 9](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/09.png)

![插图 10](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/10.png)

先拿到我们自定义输出的一些事件

然后调用 Agent 的思考过程、之后是流式的内容

这样，前端就可以做对应的展示了。

类似豆包这种：

![插图 11](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/11.png)

各种 Agent 的流式 UI 都一样，原理都是这个。

我们这里还改了其他一些东西：

> [视频 3 · 在微信原文观看][source]

然后来看下前端部分：

> [视频 4 · 在微信原文观看][source]

主要是用 @ai-sdk/react 的 useChat 对接后端流式接口，解析出其中的 messages

![插图 12](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/12.png)

然后根据 parts 来渲染组件：

![插图 13](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/13.png)

组件里通过 part.type 或者 isToolUIPart 这些来判断 part 类型，渲染对应组件：

![插图 14](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/14.png)

![插图 15](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/15.png)

这样就能实现任何 Agent 的流式 UI 界面

我们这种：

![插图 16](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/16.png)

![插图 17](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/17.png)

豆包这种：

![插图 18](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/11.png)

都一样

测一下：

> [视频 5 · 在微信原文观看][source]

这样我们就实现了 codex、cursor 那些 Agent 的流式用不同组件展示思考过程、网络搜索工具、知识库检索等过程的效果：

![插图 19](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/19.png)

![插图 20](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/63/20.png)

> 这节前端代码在 https://gitcode.com/guang-agent/knowledge-hub-frontend 的 v14 分支

> 这节后端代码在 https://gitcode.com/guang-agent/knowledge-hub-backend 的 v14 分支

## 总结

这节我们实现了 SSE 的流式消息返回

用了 Vercel AI SDK 的 UI Message Stream Protocol 的协议

Agent 部分是 LangChain，然后 stream 用适配器包转成这个 ui 协议格式

并且自定义输出了一些流式事件

前端用 @ai-sdk/react 的 useChat 解析 messages

之后根据 part 类型渲染不同组件就可以了

这样就实现了 codex 同款的流式 UI 展示的效果。

[source]: https://mp.weixin.qq.com/s?__biz=MzYzNzI2MTI2Nw%3D%3D&mid=2247487770&idx=1&sn=f2bccc7c7086cb84da4e3fce642e66b9
