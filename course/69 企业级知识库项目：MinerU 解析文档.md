# 69. 企业级知识库项目：MinerU 解析文档

神光的幸福生活 · [微信原文][source]

前面更过一节知识库简历专场

绝大部分都是直接用 MinerU 做的文档解析：

![插图 1](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/01.png)

![插图 2](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/02.png)

![插图 3](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/03.jpg)

![插图 4](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/04.png)

![插图 5](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/05.png)

![插图 6](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/06.png)

基本都是 MinerU 解析文档，提取图片

然后 vLM（视觉大模型）提取图片描述，上传 Minio，替换图片地址

我们之前自己实现的解析，确实没必要，直接用 MinerU 就行，这个现在免费

<https://mineru.net/apiManage/limit>

![插图 7](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/07.png)

我们先创建个测试项目：

~~~bash
mkdir mineru-test
cd mineru-test
npm init -y
~~~

![插图 8](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/08.png)

从这里下载下测试文件：

<https://cdn-mineru.openxlab.org.cn/demo/example.pdf>

![插图 9](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/09.png)

用 mineru 解析下（代码从仓库复制吧）：

> [视频 1 · 在微信原文观看][source]

访问 /parse/file 接口，拿到 taskId 和 uploadUrl

用 uploadUrl 上传文件内容

通过 taskId 访问 /parse/{taskId} 拿到任务状态

上传解析完后，会放到 oss 里，有 30 天的过期时间

这 30 天内下载下来就行

![插图 10](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/10.png)

公式、表格的解析都没问题。

那我们自己实现的那个解析呢？

试一下：

> [视频 2 · 在微信原文观看][source]

我们虽然也能解析出表格，但是格式不是那种 html 的：

![插图 11](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/11.png)

自己要做一个比较完善的解析还是挺麻烦的，不如直接用 mineru

而且 pdf 其实扫描件非常多，这种必须得做 OCR 提取文字

比如这个文件：

<https://loremfile.dev/pdf/scanned-1page.pdf>

![插图 12](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/12.png)

我们下载下来用我们的解析试一下：

> [视频 3 · 在微信原文观看][source]

我们的解析识别出来是图片：

![插图 13](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/13.png)

说明这是一个扫描件。

需要做 OCR 识别才可以提取文字

实际上这种情况挺多的，所以 OCR 还是必备的

用 mineru 的解析试一下：

> [视频 4 · 在微信原文观看][source]

它可以解析出扫描件里的文字：

![插图 14](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/14.png)

现在还有个问题：

![插图 15](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/15.png)

图片被忽略了，而我们自研的解析器会把图片解析出来，上传 OSS。

而且之前看的简历也都是提取图片，上传 OSS，用 vLLM（视觉大模型）来生成图片描述：

![插图 16](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/16.jpg)

![插图 17](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/17.jpg)

![插图 18](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/18.jpg)

这得换另一个 API：

![插图 19](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/19.png)

前面用的是不需要登录的 Agent 轻量解析 API

如果要提取图片之类的，需要用精准解析 API

这个要用 token 访问

在这里生成 token：

<https://mineru.net/apiManage/token>

![插图 20](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/20.png)

然后试一下：

> [视频 5 · 在微信原文观看][source]

返回的是一个 zip 包：

![插图 21](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/21.png)

解析出了所有图片，并且在 md 文件里引用：

![插图 22](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/22.png)

这样我们就不用自己解析图片了，拿到这个 zip 包里的图片上传，然后替换 md 里的 url 就可以了

Mineru 支持这些文件格式：

![插图 23](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/23.png)

我们之前很多文件类型的解析都可以直接换这个

在后端代码里用一下：

> [视频 6 · 在微信原文观看][source]

还是之前的流程，先用 /file-urls/batch 拿到 uploadUrl 和 batchId

用 uploadUrl 上传文件

用 batchId 轮询上传状态

之后会拿到 zip 的 oss url

下载 zip，解析出 md 和 images，把 images 上传到 oss，之后替换 md 里的链接就好了

这就是换成 mineru 后的文档解析流程

![插图 24](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/24.png)

对了，之前有个 bug 这里也改一下：

> [视频 7 · 在微信原文观看][source]

然后前端也改一下代码：

> [视频 8 · 在微信原文观看][source]

然后测一下：

> [视频 9 · 在微信原文观看][source]

ocr、图片、公式、表格的解析都没问题：

![插图 25](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/25.png)

![插图 26](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/26.png)

![插图 27](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/27.png)

![插图 28](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/28.png)

![插图 29](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/69/29.png)

这样，我们的 MinerU 接入就完成了。

> 这节测试代码在 https://gitcode.com/guang-agent/ai-agent-course-code

> 这节后端代码在 https://gitcode.com/guang-agent/knowledge-hub-backend 的 v20 分支

> 这节前端代码在 https://gitcode.com/guang-agent/knowledge-hub-frontend 的 v20 分支

## 总结

这节我们把文档解析换成了 mineru

主要是可以做 OCR 识别，公式、表格的解析，还可以提取图片

把解析出的图片上传 OSS，替换 md 里的 url 就可以了

你还可以调用视觉大模型生成图片描述，一并替换 md 里的 url 描述

我们自己做的很多解析都不够完善，可以直接用这种成熟的方案，Agent 简历里 MinerU + OSS 这种方案是非常多的。

[source]: https://mp.weixin.qq.com/s?__biz=MzYzNzI2MTI2Nw%3D%3D&mid=2247488154&idx=1&sn=79262f00c8b25a123dbc7840e7929d04
