# MinerU解析文档

假设你上传一份带流程图和表格的《员工手册.pdf》。在 v20，后端会把 PDF 发给 MinerU 解析，取回 Markdown 正文和插图，把图片转存到项目自己的对象存储，再将正文保存成一篇可编辑的草稿。用户在一个上传请求里就能拿到文档 ID 和内容预览。

这个版本还改了 AI 问答读取资料的方式。假如一条制度的例外条件写在段落末尾，只要检索命中了包含它的文本块，模型就能读到这段内容的结尾。

## 1. 从 v19 升到 v20，上传文件有哪些变化

| 关心的问题 | v19 | v20 |
| --- | --- | --- |
| 单个文件能有多大 | 50 MB | 200 MB，上传入口和 MinerU 解析器都有限制 |
| PDF、Word、Excel、PPT 谁来解析 | 按格式调用本地解析器。Excel 解析失败时还会换一个库重试 | 统一交给 MinerU，结果从压缩包中取出 |
| 可以直接上传哪些新格式 | 支持 PDF、较新的 Office 格式、TXT 和 Markdown | 增加 7 种图片和 3 种旧版 Office 格式，总共接受 16 种扩展名 |
| 图片如何保留 | 本地 PDF 解析器可把提取的图片存进 RustFS | 处理 MinerU 返回的插图，将正文里的相对路径改成可访问的图片地址 |
| 前端如何接入 | 调用已有的上传解析接口，成功后得到草稿 | 继续使用同一接口。后端在这次请求里等待 MinerU 完成，解析较大的文件可能需要更长时间 |

文件名后缀决定处理方式，大小写均可。代码中的分流规则如下。

| 文件类型 | 接受的扩展名 | 去哪里解析 |
| --- | --- | --- |
| PDF | `pdf` | MinerU |
| 图片 | `png`、`jpg`、`jpeg`、`jp2`、`webp`、`gif`、`bmp` | MinerU，提交时显式打开 OCR（从图片识别文字） |
| Office 文件 | `doc`、`docx`、`ppt`、`pptx`、`xls`、`xlsx` | MinerU |
| 纯文本和 Markdown | `txt`、`md` | 后端在本地按 UTF-8 读取 |

这也决定了哪些文件会发给外部解析服务。**只有图片扩展名会让后端传入 `is_ocr: true`。** 扫描件即使每页都是图片，只要文件名以 `.pdf` 结尾，提交时这个标志就是 `false`。后端没有逐页检查 PDF 是否为扫描件，实际能识别出多少内容取决于 MinerU 返回的结果。

旧版 PDF 和 Office 解析器的源码仍在仓库里。v20 的上传入口通过 `FileParserService` 选择上表中的两条路径，MinerU 失败会把错误返回给调用方，不会自动切回旧版解析器。[格式分流](../src/document/parser/file-parser.service.ts) · [本地文本读取](../src/document/parser/parsers/plain-text.parser.ts) · [MinerU 请求构造](../src/document/parser/mineru.parser.ts#L81)

## 2. 一份 PDF 怎样变成知识库草稿

### 第一步，接收文件并检查权限

入口仍是 `POST /documents/upload/parse`，需要登录并通过 `document:create` 权限检查。请求使用 `multipart/form-data`，文件字段叫 `file`。还可以附带分类 `categoryId`、团队 `teamId`、标签 `tags`、备注 `remark` 和是否公开 `isPublic`。系统从登录信息确定作者。

后端会处理上传时可能出现的中文文件名乱码，检查文件内容与扩展名。空文件、不支持的格式会在联系 MinerU 之前被拒绝。下面的示例使用仓库自带的单页扫描件，假设已经设置了后端地址 `BASE` 和登录令牌 `TOKEN`。

```bash
curl -sS -X POST "$BASE/documents/upload/parse" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@./test-files/scanned-1page.pdf" \
  -F "tags=扫描件,解析测试"
```

[上传入口与大小限制](../src/document/document.controller.ts#L45) · [表单字段](../src/document/dto/upload-parse.dto.ts) · [上传示例](../curl.md)

### 第二步，申请临时地址，上传原文件

新增的 `MineruParser` 由文档模块注册。它先向 MinerU 的 `POST /api/v4/file-urls/batch` 发送文件名、随机生成的文件标识和解析选项。MinerU 返回一个批次号 `batch_id`，以及临时上传地址 `file_urls`。当前每次只提交一个文件，因此取第一个地址。

接着，后端用 `PUT` 把原始文件字节发到这个地址。申请地址和查询进度时使用 MinerU 令牌，上传文件时直接使用签名链接，代码刻意省去了 `Content-Type` 请求头。上传完成后，MinerU 开始处理文件。[文档模块](../src/document/document.module.ts) · [申请地址与上传](../src/document/parser/mineru.parser.ts#L81)

### 第三步，等结果，下载压缩包

后台用批次号调用 `GET /api/v4/extract-results/batch/{batchId}`。第一次立即查询，任务仍在进行时默认每隔 3 秒再查一次。状态变化时，日志会记录批次号、状态和 MinerU 提供的页数进度。

| 查询结果 | 后端接下来做什么 |
| --- | --- |
| 正在排队、处理中，或暂时没有结果 | 等待后再查 |
| 查询进度时遇到临时网络异常 | 记录警告，在轮询时间内继续尝试 |
| MinerU 明确返回接口错误，或任务状态为 `failed` | 结束请求，返回具体失败原因 |
| 任务状态为 `done` | 读取 `full_zip_url`，下载结果 ZIP。缺少下载地址、下载失败或压缩包为空都会报错 |

**前端要等这套流程跑完才能收到草稿。** 批次号由后端内部使用。默认 10 分钟是上传成功后等待解析结果的轮询时限，申请地址、上传文件、下载结果和保存图片还会占用时间。查询和申请地址的单次请求超时为 30 秒，文件上传和 ZIP 下载各为 120 秒。[轮询与状态处理](../src/document/parser/mineru.parser.ts#L121) · [下载逻辑](../src/document/parser/mineru.parser.ts#L187) · [接口响应校验](../src/document/parser/mineru.parser.ts#L247)

### 第四步，把插图变成离开压缩包也能打开的地址

MinerU 返回的 ZIP 里可能有 `full.md` 和一个 `images/` 目录。正文中的 `![](images/flow.png)` 指向压缩包内部。将这行文字直接放进知识库，浏览器就缺少对应的图片文件。

v20 用 JSZip 打开结果包，在根目录或子目录中找到 `full.md`。随后按正文所在目录计算图片相对路径，只上传正文引用到、且格式受支持的图片。图片上传到 RustFS 的 `document-images/` 目录后，后端用返回的 URL 替换 `images/flow.png` 或 `./images/flow.png`，同样适用于 HTML 图片标签。最后统一换行、压缩连续空行、去掉首尾空白。

| RustFS 状态 | 最终结果 |
| --- | --- |
| 已启用，上传成功 | 正文引用转存后的图片。原文件另存到 `documents/`，它的地址随 `fileUrl` 返回 |
| 已关闭，解析结果没有需要转存的图片 | 可以继续建草稿，跳过原文件存储，`fileUrl` 为 `null` |
| 已关闭，解析结果有需要转存的图片 | 解析中止，提示无法替换图片地址 |
| 已启用，但保存原文件失败 | 返回原文件上传失败，本次请求尚未创建草稿 |

图片先于原文件和草稿保存。如果后续操作失败，当前上传流程没有清理先前已传到 RustFS 的对象。[解压与图片筛选](../src/document/parser/mineru.parser.ts#L204) · [路径替换](../src/document/parser/mineru.parser.ts#L323) · [RustFS 地址生成](../src/storage/rustfs.service.ts)

### 第五步，保存草稿，返回文档 ID

解析完成后，后端用去掉扩展名的文件名作标题。例如，`员工手册.pdf` 的草稿标题是“员工手册”。既有的建文档流程先把 Markdown 正文写到 MongoDB，再把标题、作者、分类、状态和正文 ID 写到 PostgreSQL。如果第二步失败，会删除刚写入的 MongoDB 正文。

| 返回字段 | 调用方可以怎样使用 |
| --- | --- |
| `documentId`、`title`、`status` | 打开新建文档。状态为 `0`，表示草稿 |
| `fileUrl`、`fileSize`、`fileExtension` | 查看原文件地址、字节数和扩展名 |
| `contentLength`、`contentPreview` | 查看解析后的正文长度和前 200 个字符，快速判断是否提取到内容 |

上传响应里的预览只展示开头。要检查末尾条款、表格和插图，可以用返回的 ID 请求 `GET /documents/:id` 查看完整正文。草稿还要经过项目原有的发布流程，才会进入检索索引。[上传与返回值](../src/document/document.service.ts#L497) · [草稿入库](../src/document/document.service.ts#L75) · [文档详情](../src/document/document.controller.ts#L169)

## 3. AI 问答为什么也改了三处

假设检索命中一个 1000 字的文本块，前面讲报销标准，第 900 字才说明“试用期员工也适用”。v19 在拼接回答资料时会截掉第 800 字之后的内容。即使检索找对了段落，回答模型仍可能看不到这句补充说明。

| 处理环节 | v19 | v20 |
| --- | --- | --- |
| 普通聊天组装参考资料 | 每个命中块最多取前 800 个字符 | 保留每个命中块的完整正文，带上文档标题和小标题 |
| 流式聊天把检索结果交给模型 | 同样按 800 个字符截断 | 模型拿到完整命中块，前端引用卡片仍使用较短的摘录 |
| 评估资料是否切题、决定怎样换个问法再搜 | 把空白压成一行，每块只看前 180 个字符 | 保留块内换行和完整内容，只去掉首尾空白。判断是否切题时最多看前 5 块，改写查询时最多参考前 3 块 |

这里的“完整”指**被检索选中的文本块**。知识库仍会把长文切成多块，模型能读到多少内容，还取决于检索选中了哪几块。保留后半段的条件、表格和例外说明，也会让长文本块占用更多模型输入长度。[普通聊天](../src/ai/ai-chat.service.ts#L377) · [流式聊天与引用](../src/ai/ai-stream.service.ts#L820) · [相关性评估与改写](../src/ai/chat-query-rewrite.service.ts#L375)

## 4. 配置与排查

v20 在 `.env.example` 加入了 8 个带注释的 MinerU 配置项。运行时从环境变量读取。解析 PDF、图片和 Office 文件需要填写令牌，TXT 和 Markdown 可以直接在本地读取。

| 配置项 | 默认值 | 控制什么 |
| --- | --- | --- |
| `MINERU_API_TOKEN` | 无 | 申请上传地址和查询结果使用的令牌，留空会报错 |
| `MINERU_API_BASE` | `https://mineru.net` | MinerU 接口根地址 |
| `MINERU_MODEL_VERSION` | `vlm` | 提交任务时指定的模型版本 |
| `MINERU_LANGUAGE` | `ch` | 提交任务时指定的文档语言 |
| `MINERU_ENABLE_FORMULA` | `true` | 是否启用公式解析 |
| `MINERU_ENABLE_TABLE` | `true` | 是否启用表格解析 |
| `MINERU_POLL_INTERVAL_MS` | `3000` | 两次轮询之间等待的毫秒数 |
| `MINERU_POLL_TIMEOUT_MS` | `600000` | 上传完成后等待解析结果的毫秒数 |

如果请求一直没有返回，可以按日志里的批次号定位当前步骤。若已经出现“结果已下载”，接下来要看 ZIP 中有没有 `full.md`、正文是否为空、引用的插图能否上传。若草稿已经创建但图片打不开，可以核对正文里的图片 URL，以及 RustFS 的 `RUSTFS_PUBLIC_URL` 是否能从浏览器访问。[环境配置示例](../.env.example) · [解析器配置读取](../src/document/parser/mineru.parser.ts) · [对象存储配置](../src/storage/rustfs.service.ts)

## 5. 比较范围与示例文件

v20 的原始代码提交为 `b4dc6b2`，与 v19 的共同起点为 `66bce3f`。从这个起点到 v20，Git 统计为 **13 个文件，其中 4 个新增、9 个修改**。8 个源码文件新增 396 行、删除 94 行。其余是环境示例、上传说明和 3 份 PDF 样本。v19 后续提交 `0b630d2` 单独补了 Langfuse 笔记、注释及锁文件内容，这些分支差异未计入 v20 新功能。

仓库新增了三份可用于联调的文件。可以先用单页扫描件检查正文提取，再用较长的手册核对末尾段落和图片。上文的手册情境和问答条款是说明流程的例子，实际解析内容以运行结果为准。[单页扫描件](../test-files/scanned-1page.pdf) · [示例 PDF](../test-files/example.pdf) · [员工手册](../test-files/员工手册.pdf)
