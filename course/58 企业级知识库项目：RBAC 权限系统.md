# 58. 企业级知识库项目：RBAC 权限系统

神光的幸福生活 · [微信原文][source]

这节我们完善下 RBAC 权限模型

RBAC 全称 Role‑Based Access Control，基于角色的访问控制，是业界最通用的功能权限设计模型。

引入「角色」这一层中间载体，把零散的权限打包归集到角色身上，再将角色分配给对应的系统用户，以此实现批量、可复用的权限分配。

![插图 1](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/58/01.png)

但有时候需要临时给某人分配一个权限，单独创建一个角色又没必要

所以我们在标准 RBAC 基础上，扩展支持用户直接赋权能力，作为角色权限的补充方案。

但主体还是用角色分配权限。

![插图 2](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/58/02.png)

用户表、角色表、权限表 之间都是多对多关系：

![插图 3](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/58/03.png)

我们先把表建一下：

> [视频 1 · 在微信原文观看][source]

![插图 4](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/58/04.png)

权限我们是树形的，通过 parentId 来管理父级

当然，这个只是用来分类，没啥具体的业务含义

![插图 5](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/58/05.png)

我们支持三种权限：菜单级、按钮级、接口级

接口权限就是后端通过装饰器标识，然后 Guard 里鉴权：

![插图 6](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/58/06.png)

菜单、按钮级，就是页面上判断下有权限才显示：

![插图 7](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/58/07.png)

不管前后端代码，都是通过权限码来做判断权限的，那些 menu\_url、api\_url 只是用来显示是什么权限：

![插图 8](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/58/08.png)

三种权限的区别：

![插图 9](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/58/09.png)

然后我们加一下权限相关的 CRUD 接口：

> [视频 2 · 在微信原文观看][source]

这里涉及到一个新的 Guard：

![插图 10](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/58/10.png)

现在是 3 个全局 Guard：

JwtAuthGuard → RolesGuard → PermissionsGuard

全局注册，按顺序流水线执行，每一关不通过直接拦截返回对应 HTTP 错误，全部放行才进入 Controller 执行业务逻辑。

**JwtAuthGuard（登录校验，第一关）**

使用 `@Public()` 装饰器标记接口可跳过 token 校验直接放行；没有标记则强制校验 JWT：

token 缺失、过期、解析失败，直接抛出 **401 Unauthorized 未登录**。

校验通过后把解析出的用户对象挂载到 `request.user`，交给下一个 Guard。

**RolesGuard（角色校验，第二关）**

使用 `@Roles('admin','user')` 装饰器声明接口允许的角色；**接口未加 @Roles 装饰器，直接跳过本层校验**；

存在角色声明时，校验`request.user`内用户角色，用户角色不在允许列表，抛出 **403 Forbidden 角色不足**；角色匹配通过才流转到权限校验。

**PermissionsGuard（权限码校验，第三关）**

使用 `@RequirePermission('user:add','user:edit')` 声明接口需要的权限点；**接口未加该装饰器直接跳过校验**；

-   如果当前用户是超级 Admin，直接放行，不做权限码比对；
    
-   普通用户，则校验用户权限集合是否包含接口全部所需权限；权限不满足抛出 **403 Forbidden 权限不足**。
    

前面 Guard 报错，后面 Guard 不会执行；

三层全部校验通过，才进入控制器处理业务

| Guard | 失败场景 | Http状态码 |
| --- | --- | --- |
| JwtAuthGuard | token无效/缺失/过期 | 401 Unauthorized |
| RolesGuard | 用户角色不匹配 | 403 Forbidden |
| PermissionsGuard | 普通用户缺少权限码 | 403 Forbidden |

我们补充下这个 PermisionsGuard：

> [视频 3 · 在微信原文观看][source]

这样，鉴权流程就完整了。

RBAC 的权限系统完成后，我们再加一下团队的管理：

这个不涉及权限，就是企业的组织架构、部门、成员这些。

![插图 11](https://raw.githubusercontent.com/xumingyu2018/knowledge-hub-backend/7d0cb000f8b54e77b7459fc4aa16edd2ab507a31/course/images/58/11.jpg)

> [视频 4 · 在微信原文观看][source]

最后，我们来测一下：

> [视频 5 · 在微信原文观看][source]

权限创建、给角色分配权限、给用户分配权限、团队的管理都没啥问题。

> 这节代码在 https://gitcode.com/guang-agent/knowledge-hub-backend 的 v9 分支

## 总结

这节我们实现了 RBAC 权限控制。

用户、角色、权限三级，可以给用户分配角色。还做了扩展，也可以直接给用户分配权限。

权限我们支持三种：菜单级、按钮级、接口级。

-   接口级权限：后端通过`@RequirePermission()`装饰器标记，由`PermissionsGuard`完成接口鉴权拦截；
    
-   菜单、按钮级权限：后端返回用户权限集合，前端根据权限码控制页面元素、菜单的显隐。
    

鉴权链路有三层全局 Guard 流水线：`JwtAuthGuard → RolesGuard → PermissionsGuard`，串行短路执行。

1.  `JwtAuthGuard`负责登录身份校验，`@Public()`实现接口免登录；
    
2.  `RolesGuard`做角色维度过滤，可限定接口允许访问的角色集合；
    
3.  `PermissionsGuard`校验功能权限，内置超级 Admin 直接放行逻辑，普通用户比对权限码集合，完成接口访问控制。
    

身份→角色→权限逐层校验，任意一层校验失败直接拦截请求，全部通过才进入 Controller 执行业务。

在 RBAC 权限体系完成之后，我们又实现了独立的**团队组织架构模块**，完成部门、成员管理，用来支撑多团队、企业内部人员管理场景。

这样，完整的 RBAC 用户权限体系就完成了。

[source]: https://mp.weixin.qq.com/s?__biz=MzYzNzI2MTI2Nw%3D%3D&mid=2247487500&idx=1&sn=6a59d920967217bb35ddac4cd3599323
