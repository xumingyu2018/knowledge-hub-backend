# 54. 企业级知识库项目：文档抽取 Neo4j知识图谱的实体

神光的幸福生活 · [微信原文][source]

文档发布后，我们要把解析后的文档分别存入向量数据库、全文检索数据库、图数据库（Neo4j）。

前面两条链路都完成了，这节来实现最后一条文档处理链路（pipeline）：

![插图 1](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/54/01.png)

大家可以考虑下，要抽取哪些实体呢？

先看一下之前分享用到的 Neo4j 知识图谱的项目简历：

![插图 2](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/54/02.png)

![插图 3](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/54/03.png)

医疗、工业等特定专业领域，用知识图谱来存知识就很合适

因为实体、关系比较固定。

我们企业知识库领域，也可以固定一些实体、关系来抽取

比如实体可以抽 人、角色、术语、概念、地点、时间、制度等

关系可以抽包含、归属、依赖、使用、负责、导致等

总之，实体、关系怎么抽要根据业务领域来，这个可以根据你做的知识库的业务场景调整。

但是，一定要带上文档、chunk 的实体，做溯源、引用、可解释、回溯原文，不然图谱抽错了你都不知道出自哪段。

也就是这样的结构：

![插图 4](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/54/04.png)

文档相关的内容、元数据，放到文档实体 KnowledgeDocument

分块的 chunk 放到文本块实体 DocumentChunk

从 chunk 用大模型抽取出来的实体是知识实体 KnowledgeEntity

具体的实体、关系就是企业场景的一些（简单看下就行，可以调整）：

## KnowledgeEntity.type

| type | 含义 |
| --- | --- |
| PERSON | 人、角色 |
| ORGANIZATION | 组织、部门 |
| CONCEPT | 术语、概念 |
| DOCUMENT | 文档、规范 |
| PROCESS | 流程 |
| PRODUCT | 产品、系统 |
| LOCATION | 地点 |
| TIME | 时间 |
| POLICY | 政策、制度 |
| RESOURCE | 工具、设备 |

---

这些是从 chunk 里抽出的实体类型

## 关系

| 边类型 | 方向 | 含义 |
| --- | --- | --- |
| HAS\_CHUNK | Document → Chunk | 文档包含这块 |
| MENTIONS | Chunk → Entity | 这块提到该实体 |
| RELATED\_TO | Entity → Entity | 两实体有语义关系 |

HAS\_CHUNK 是文档、chunk 的关系

MENTIONS 是 chunk、知识实体的关系

然后具体的知识实体之间的关系是这些：

`RELATED_TO.relation`：

| relation | 含义 |
| --- | --- |
| HAS\_PART | 组成、包含 |
| BELONGS\_TO | 归属 |
| RELATED\_TO | 泛关联（兜底） |
| DEFINES | 定义 |
| REQUIRES | 前置、依赖 |
| USES | 使用 |
| RESPONSIBLE\_FOR | 负责 |
| PARTICIPATES\_IN | 参与 |
| LOCATED\_IN | 位于 |
| OCCURS\_AT | 发生于 |
| CAUSES | 导致 |
| CONFLICTS\_WITH | 冲突、例外 |

当然，这些是根据企业场景来固定的一些实体、关系，用于抽取知识。

你可以根据你的业务场景来调整。

就比如这样：

![插图 5](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/54/05.png)

总之，文档、chunk、知识实体这三级结构是比较确定的

但具体的知识实体、关系怎么抽要根据业务领域来

![插图 6](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/54/06.png)

大概理清了思路，接下来我们看下代码都要改哪些：

首先我们要 docker-compose.yml 要加一下 Neo4j

~~~
# Neo4j — KG 知识图谱
neo4j:
  image: neo4j:latest
  container_name: knowledge_hub_neo4j
  ports:
    - "7474:7474"   # Web 管理界面
    - "7687:7687"   # Bolt 协议（代码连接）
  environment:
    - NEO4J_AUTH=neo4j/12345678  # 账号：neo4j  密码：12345678
    - NEO4J_PLUGINS=["apoc"]     # 安装必备插件
    - NEO4J_dbms_security_procedures_unrestricted=apoc.*
  volumes:
    - ${DOCKER_VOLUME_DIRECTORY:-.}/volumes/neo4j/data:/data
    - ${DOCKER_VOLUME_DIRECTORY:-.}/volumes/neo4j/logs:/logs
  restart: unless-stopped
~~~

跑一下：

> [视频 1 · 在微信原文观看][source]

然后来写一下文档到 Neo4j 的整个链路：

我们要加一个新的消息队列、交换机来传递消息：

![插图 7](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/54/07.jpg)

这个和之前两条链路一样。

> [视频 2 · 在微信原文观看][source]

三条链路，三个消息队列和交换机。

然后消费者的注册，到根据不同消息做不同处理。

这些逻辑和之前一样。

接下来看一下图谱相关构建、删除的逻辑：

先看下删除：

> [视频 3 · 在微信原文观看][source]

先根据 docId 删除文档节点和它关联的 chunk 节点

之后再删掉没有 chunk 节点指向的知识实体节点

这样就完成了 docId 相关的图谱节点的删除。

![插图 8](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/54/08.png)

之后构建也是按照这个结构来：

> [视频 4 · 在微信原文观看][source]

先创建文档节点，然后创建 chunk 节点，之后再两个节点之间加上 HAS\_CHUNK 的关系

之后用大模型抽取知识实体，用 sructured output 约束返回的 json 格式

然后遍历创建所有的知识实体节点，给这些节点和 chunk 节点加上 METIONS 的关系

之后再给知识实体节点之间加上 RELATED\_TO 的关系

这样就完成了和 docId 对应文档关联的图谱节点的创建、删除逻辑。

我们来测一下：

> [视频 5 · 在微信原文观看][source]

完成！

我们成功从文档：

![插图 9](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/54/09.png)

抽离出了对应的知识实体：

![插图 10](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/54/10.png)

三级实体节点、之间的关系都没问题

这样，文档发布后的三条链路就都完成了：

![插图 11](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/54/11.jpg)

> 这节代码在 https://gitcode.com/guang-agent/knowledge-hub-backend 的 v5 分支

## 总结

这节我们完成了文档发布后的最后一条链路：

文档 → 分块 → 抽实体关系 → Neo4j

我们分为了三级实体：文档、chunk、知识实体

这样方便知识实体溯源，以及根据文档清理相关知识实体

具体的知识实体抽取与领域有关系，比如工业、法律、医疗等领域都有特定的实体、关系

我们创建了对应的队列、交换机、消费逻辑

文档新增、删除事件，会基于这套三级实体模型联动更新知识图谱

其中知识实体用大模型抽取，基于 structured output 约束结构。

完成了文档 → 知识图谱的流程，后续就可以实现推理式检索了。

[source]: https://mp.weixin.qq.com/s?__biz=MzYzNzI2MTI2Nw%3D%3D&mid=2247487164&idx=1&sn=fb702206419490774a693480ce8d51aa
