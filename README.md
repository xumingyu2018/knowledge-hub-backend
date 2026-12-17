# Knowledge Hub 企业知识库后端

## 各版本代码总结

第一次读这个项目，可以从[第 49 课 · 项目介绍与多模态 RAG 流程](course/49%20企业级知识库项目：项目介绍、多模态%20RAG%20流程梳理.md)开始。点击下表的主题阅读[分支总结](docs/)，点击版本号查看当时的源码。对照代码行号时，请以对应分支为准。

v1、v5、v6、v7 没有单独提交总结，这四个版本可直接阅读对应课程。

| 版本源码 | 主题 | 这一版做了什么 | 课程 |
| --- | --- | --- | --- |
| [v1](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v1) | 文档存储 | PostgreSQL 保存文档信息，MongoDB 保存正文，两边用 ID 关联。 | [第 50 课](course/50%20企业级知识库项目：PostgreSQL%2BMongoDB%20的文档模块数据库设计.md) |
| [v2](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v2) | [文件解析](docs/文件解析实现说明.md) | 把 PDF、Word、Excel 和 PPT 转成 Markdown，保留表格和图片。 | [第 51 课](course/51%20企业级知识库项目：PDF／XLSX／DOCX／PPTX%20文件解析为%20md%20文档.md) |
| [v3](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v3) | [异步 RAG 流程](docs/基于消息队列的异步RAG流水线.md) | 发布文档后，RabbitMQ 把分块、向量化和写入索引的工作交给后台处理。 | [第 52 课](course/52%20企业级知识库项目：基于消息队列的异步%20RAG%20流水线.md) |
| [v4](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v4) | [全文检索](docs/全文检索链路.md) | 发布和删除文档时，同步更新 Elasticsearch 中的全文索引。 | [第 53 课](course/53%20企业级知识库项目：全文检索链路.md) |
| [v5](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v5) | 知识图谱构建 | 从文档中提取实体和关系，存进 Neo4j，并保留到原文段落的关联。 | [第 54 课](course/54%20企业级知识库项目：文档抽取%20Neo4j知识图谱的实体.md) |
| [v6](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v6) | 文档审核 | 文档通过审核并发布后才能被搜到，归档时清除索引。 | [第 55 课](course/55%20企业级知识库项目：文档审核机制、四种状态流转.md) |
| [v7](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v7) | 登录与身份认证 | 用户登录后用令牌访问接口，后台根据角色判断谁可以审核文档。 | [第 56 课](course/56%20企业级知识库项目：用户鉴权流程.md) |
| [v8](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v8) | [用户与角色管理](docs/用户模块功能完善.md) | 支持邮箱激活、找回密码、管理员重置密码和角色分配。 | [第 57 课](course/57%20企业级知识库项目：用户模块功能完善.md) |
| [v9](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v9) | [RBAC 权限系统](docs/RBAC%20权限系统.md) | 把权限分配给角色或个人，检查用户能执行哪些操作。 | [第 58 课](course/58%20企业级知识库项目：RBAC%20权限系统.md) |
| [v10](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v10) | [关键词高亮与图谱检索](docs/关键词高亮检索%2B图谱检索.md) | 在搜索结果中标出命中的词，也能查图谱里的节点和关系。 | [第 59 课](course/59%20企业级知识库项目：关键词高亮检索%20%2B%20图谱检索.md) |
| [v11](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v11) | [混合检索与引用溯源](docs/RAG混合检索、引用溯源.md) | 合并关键词和语义检索的结果，重新排序，让回答能引用原文。 | [第 60 课](course/60%20企业级知识库项目：RAG%20混合检索、引用溯源.md) |
| [v12](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v12) | [图谱页面与前后端联调](docs/前端界面、前后端联调.md) | 为前端提供图谱节点、连线和统计数据，支持按条件筛选。 | [第 61 课](course/61%20企业级知识库项目：前端界面、前后端联调.md) |
| [v13](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v13) | [AI 问答历史](docs/AI问答对话历史.md) | 保存问题、回答和引用来源，刷新页面后仍能找回历史记录。 | [第 62 课](course/62%20企业级知识库项目：AI%20问答对话历史.md) |
| [v14](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v14) | [SSE 流式问答](docs/SSE流式Ul组件渲染.md) | 把回答片段、资料来源和工具调用过程陆续发给前端展示。 | [第 63 课](course/63%20企业级知识库项目：SSE%20流式%20UI%20组件渲染.md) |
| [v15](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v15) | [文档可见性](docs/文档检索可见性控制.md) | 按作者、团队和公开范围过滤文档搜索、图谱检索与 AI 问答的结果。 | [第 64 课](course/64%20企业级知识库项目：文档检索可见性控制.md) |
| [v16](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v16) | [长短期记忆](docs/Mem0%2BRedis的长短期双层记忆.md) | Redis 保存最近几轮对话，Mem0 记录跨会话可复用的用户偏好。 | [第 65 课](course/65%20企业级知识库项目：Mem0%20%2B%20Redis%20的长短期双层记忆.md) |
| [v17](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v17) | [Agentic RAG](docs/Agentic%20RAG大模型自主检索.md) | 先判断资料能否回答问题，必要时换个说法再查，或调用联网搜索。 | [第 66 课](course/66%20企业级知识库项目：Agentic%20RAG%20大模型自主检索.md) |
| [v18](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v18) | [Graph RAG](docs/Graph%20RAG%20%28知识图谱进%20RAG%29.md) | 让问答系统同时查文档和知识图谱，结合实体之间的关系作答。 | [第 67 课](course/67%20企业级知识库项目：Graph%20RAG%20（知识图谱进%20RAG）.md) |
| [v19](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v19) | [Langfuse 追踪与评测](docs/基于LangFuse的Agent评测和tracing.md) | 追踪一次问答的检索和生成过程，用同一组问题比较回答质量。 | [第 68 课](course/68%20企业级知识库项目：基于%20LangFuse%20的%20Agent%20评测和%20tracing.md) |
| [v20](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v20) | [MinerU 文档解析](docs/MinerU解析文档.md) | 通过 MinerU 解析复杂文档，把提取的图片存入对象存储并更新正文链接。 | [第 69 课](course/69%20企业级知识库项目：MinerU%20解析文档.md) |
| [v21](https://github.com/xumingyu2018/knowledge-hub-backend/tree/v21) | [文档协作与版本管理](docs/功能完善（评论、点赞、收藏、分享、版本、通知）.md) | 支持评论、点赞、收藏和分享，能恢复历史版本并接收站内通知。 | [第 70 课](course/70%20企业级知识库项目：产品体验完善.md) |

---

<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ pnpm install
```

## Compile and run the project

```bash
# development
$ pnpm run start

# watch mode
$ pnpm run start:dev

# production mode
$ pnpm run start:prod
```

## Run tests

```bash
# unit tests
$ pnpm run test

# e2e tests
$ pnpm run test:e2e

# test coverage
$ pnpm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ pnpm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
