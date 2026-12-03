# RBAC 权限系统

v8 已经能给用户分配“普通用户”“审核员”“管理员”等角色。到了 v9，一个角色可以拥有多项具体操作，管理员也可以把某一项权限单独给某个人。例如，后台现在能回答“这个人有哪些角色”“他通过角色获得了哪些操作能力”“哪些权限是额外给他的”。这一版还加了团队和成员管理，用来记录谁属于哪个组织。

**读这一版时，要分清三个问题。** 角色回答“你以什么身份办事”，权限码回答“系统给你列出了哪些操作”，团队回答“你在哪个组织”。一个请求最终能否通过，还要看对应接口在代码里声明了哪些条件。

| 改动范围 | v8 | v9 新增 |
| --- | --- | --- |
| 账号与授权 | 用户绑定角色，部分接口检查角色 | 角色绑定权限、用户直接绑定权限、计算个人有效权限 |
| 权限目录 | 管理接口的角色要求写在代码里 | 用数据库维护菜单、按钮、接口三类权限，支持树形展示 |
| 接口鉴权 | 检查登录状态和角色 | 在两者之后增加权限码检查，已有接口可逐个接入 |
| 团队 | 用户和角色之外，没有组织结构 | 可维护团队树、负责人和成员关系 |

本次新增 **21 个 HTTP 接口**，其中权限目录 8 个、角色和用户授权 4 个、团队及成员管理 9 个。已有的登录、个人信息和分配角色接口也有变化。

## 1. 一个人的权限从哪里来

假设小林只有普通用户角色 `ROLE_USER`。按 v9 的初始化数据，他从角色获得首页、文档中心、文档列表、创建文档、搜索、个人中心这 6 项权限。管理员如果只想额外给小林一项操作，可以直接绑定给小林，同角色的其他人不会跟着变化。

`PermissionService.getUserPermissionCodes` 用下面的规则计算权限。

| 来源 | 后台怎样处理 |
| --- | --- |
| 角色带来的权限 | 从“用户属于哪些角色”出发，查这些角色绑定了哪些权限 |
| 直接给个人的权限 | 从“用户直接绑定了哪些权限”读取，和角色权限合并、去重 |
| 管理员的内置权限 | 如果用户拥有启用的 `ROLE_ADMIN`，再追加代码中列出的 18 项操作码，涵盖文档操作和系统管理 |

对前两种来源，只有启用且未删除的权限记录会进入结果。**停用权限和停用角色在 v9 的结果有差别。** 计算角色带来的权限时，查询检查了权限本身的状态，却没有检查角色状态。因此停用某个角色后，用户返回的角色列表会移除它，但该角色绑定的权限码仍可能出现在有效权限列表里。[权限汇总逻辑](../src/user/permission.service.ts) · [用户角色与身份组装](../src/user/user.service.ts) · [管理员内置权限](../src/common/constants/permissions.ts)

**权限树里的上下级只用于组织目录。** 比如“文档中心”下面有“创建文档”和“文档审核”。给一个人绑定“文档中心”时，后台只加入这一条编码，不会顺着树把两个子项一并授予。初始化脚本也是逐条把所需权限绑给角色。[权限树和绑定实现](../src/user/permission.service.ts) · [初始化数据](../init-scripts/postgresql/init.sql)

## 2. 一次请求怎样判断能不能办

以查看权限目录的 `GET /permissions/list` 为例，请求依次经过三道检查。

1. **先认人。** 普通受保护请求由 `JwtAuthGuard` 校验访问令牌，再按用户 ID 从数据库读取当前账号、角色和权限。登录与刷新令牌的响应在 `userInfo.permissions` 中返回权限码，`GET /auth/me` 则直接返回 `permissions`。管理员调整授权后，用户下一次受保护请求就会重新计算，不需要重新登录。
2. **再看角色。** 权限目录控制器声明了 `@Roles(RoleCode.ADMIN)`。即使普通用户拿到了 `system:permission`，也会在这一层收到 403。团队管理、角色授权、用户授权等管理入口同样保留管理员角色要求。
3. **最后看操作码。** 新增的 `@RequirePermission(...)` 把接口需要的权限码标出来，`PermissionsGuard` 负责核对。标了多个码时，命中其中一个就够。没有声明权限码的接口会通过这一层。拥有 `ROLE_ADMIN` 的用户也直接通过这一层，所以管理员可以访问上述管理接口，不必先给自己逐项绑定。

数据库里已有 `document:review`，把它直接给普通用户后，他的权限列表里就能看到这个码。但 v9 的文档审核通过、驳回接口沿用 v8 的角色要求，调用人仍需是审核员或管理员。类似地，权限记录中的 `apiUrl`、`method` 可以描述接口，实际请求的校验由控制器上的装饰器决定。[守卫注册顺序](../src/auth/auth.module.ts) · [JWT 身份加载](../src/auth/jwt.strategy.ts) · [权限码守卫](../src/auth/permissions.guard.ts) · [文档审核入口](../src/document/document.controller.ts)

## 3. 管理员如何维护权限目录

每条权限都有名称、唯一编码和类型。类型 `1` 表示菜单，`2` 表示按钮，`3` 表示接口。`parentId` 决定挂在哪个父节点下面，根节点用字符串 `"0"` 表示。`sort` 决定显示顺序，菜单路径、图标、接口路径和 HTTP 方法按需填写。

| 新接口 | 用途与规则 |
| --- | --- |
| `GET /permissions/tree` | 把启用且未删除的权限按父子关系组装成树，每个节点带 `children` |
| `GET /permissions/list` | 获取同一批启用权限的平铺列表，适合做选择器 |
| `GET /permissions/page` | 按名称或编码模糊搜索。包括已停用的记录，排除已删除记录。默认每页 20 条，上限 100 条 |
| `GET /permissions/:id/children` | 只取指定节点下启用的直接子项 |
| `GET /permissions/:id` | 按 ID 查未删除的权限详情，可查到停用项 |
| `POST /permissions` | 创建权限。必填 `permissionName`、`permissionCode`、`permissionType`，默认启用 |
| `PUT /permissions/:id` | 更新名称、编码、父节点、状态等字段，可以调整目录位置。父节点不能选自己 |
| `DELETE /permissions/:id` | 软删除。还有未删除子项，或者仍绑定了角色、用户时，会拒绝删除 |

五个读接口声明 `system:permission`。新增、修改、删除分别声明 `system:permission:create`、`system:permission:edit`、`system:permission:delete`。这些编码也解释了为什么权限目录可以细到某个按钮。[权限接口](../src/user/permission.controller.ts) · [参数定义](../src/user/dto/permission.dto.ts) · [查询与删除规则](../src/user/permission.service.ts)

## 4. 怎么给角色或用户授权

权限有两种标识。**保存时传 ID，鉴权时比编码。** 例如，预置的“创建文档”在绑定关系里使用字符串 ID `"4000000000000000012"`，登录信息里看到的则是 `document:create`。这些 ID 存在 PostgreSQL 的 `BIGINT` 字段里，接口用字符串传递，避免 JavaScript 大整数精度丢失。[预置权限](../init-scripts/postgresql/init.sql) · [ID 转换逻辑](../src/common/transformers/bigint.transformer.ts)

| 新接口 | 读写的内容 |
| --- | --- |
| `GET /roles/:id/permissions` | 查指定角色当前绑定的权限 ID，返回 `roleId` 和 `permissionIds` |
| `PUT /roles/:id/permissions` | 用请求中的 `permissionIds` 替换该角色的整组绑定，影响拥有这个角色的人 |
| `GET /users/:id/permissions` | 同时返回 `permissionCodes`（用户最终拥有的权限码）和 `directPermissionIds`（直接给这个人的权限 ID） |
| `PUT /users/:id/permissions` | 用请求中的 `permissionIds` 替换个人直接授权，角色带来的权限继续按角色计算 |

**例如，编辑“小林的额外权限”时，表单应回填 `directPermissionIds`。** 保存会先校验提交的权限都存在且启用，再删除旧绑定、写入新绑定。要保留两项就要把两个 ID 都提交。传 `{"permissionIds":[]}` 可以清空个人直接授权。只要某项权限同时来自角色，小林仍然拥有它。角色的授权表单也采用整组替换。当前删除和逐条写入没有放进同一事务，中途写入失败有可能只保存一部分。[角色授权接口](../src/user/role.controller.ts) · [用户授权接口](../src/user/user.controller.ts) · [绑定与校验](../src/user/permission.service.ts)

v8 已有的 `PUT /users/:id/roles` 仍接收 `roleCodes`，用于调整“这个人有哪些角色”。v9 给它补了 `@RequirePermission('system:user')`。新增的个人授权接口也使用 `system:user`，角色授权接口使用 `system:role`。[用户控制器](../src/user/user.controller.ts) · [角色控制器](../src/user/role.controller.ts)

## 5. 团队与成员能做什么

团队可以有上级、负责人和成员。初始化数据给出了“技术中心 → 后端开发组”的例子。加入后端开发组会新增一条团队成员关系，权限汇总只读取用户与角色的授权关系，因此成员身份本身不会增加文档或后台管理权限。[团队服务](../src/team/team.service.ts) · [权限计算](../src/user/permission.service.ts)

| 新接口 | 实际用途 |
| --- | --- |
| `POST /teams` | 创建团队。必填团队名称，可指定团队编码、说明、负责人、上级、排序和状态 |
| `PUT /teams/:id` | 编辑团队资料或调整上级，不能把自己选为父团队 |
| `DELETE /teams/:id` | 有未删除子团队时拒绝删除。可删除时会把团队标记为已删除，并清理该团队的成员关系 |
| `GET /teams/page` | 按团队名或编码模糊搜索，可筛选状态。默认每页 20 条，上限 100 条 |
| `GET /teams/tree` | 服务层可返回启用团队的完整树，查询参数 `rootOnly=true` 时只取顶层。此路由的实际访问限制见下文 |
| `GET /teams/:id` | 获取团队资料，附带成员关系数量 `memberCount` |
| `POST /teams/:id/members` | 批量加成员，请求体直接传用户 ID 的 JSON 数组。校验用户存在且未删除，已加入的成员会跳过 |
| `DELETE /teams/:id/members` | 同样接收用户 ID 数组，批量移除该团队的对应成员关系 |
| `GET /teams/:id/members` | 返回成员的用户 ID、用户名、显示名及团队内身份，排除已删除用户 |

团队的 `leaderId` 和成员表的 `memberRole` 分开保存。创建或变更负责人只更新团队资料，批量加人则把团队内身份写为 `member`。设置了负责人，并不会自动创建一条 `leader` 成员记录。[团队字段](../src/team/entities/team.entity.ts) · [成员字段](../src/team/entities/team-member.entity.ts) · [团队写入逻辑](../src/team/team.service.ts)

**团队树的示例与实际守卫有出入。** 其余 8 个团队接口都要求管理员角色，并声明 `system:team`。树接口标了 `@Public()`，示例将它写成可匿名访问，但这个标记只让 JWT 守卫跳过身份加载。团队控制器上的管理员角色要求依然生效，后续角色守卫拿不到用户，会返回 403。按这条调用链，即使带上令牌，JWT 守卫也会在加载用户前跳过。已用 v9 的控制器元数据和守卫代码在内存中核对匿名分支。[团队控制器](../src/team/team.controller.ts) · [JWT 守卫](../src/auth/jwt-auth.guard.ts) · [角色守卫](../src/auth/roles.guard.ts) · [仓库请求示例](../curl-rbac.md)

## 6. 数据库新增了什么，v8 升级时要准备什么

| 新表 | 存什么 |
| --- | --- |
| `kh_permission` | 权限目录。每行一个权限，含唯一编码、类型、父节点、排序和状态 |
| `kh_role_permission` | 角色与权限的对应关系。同一角色和权限的组合唯一 |
| `kh_user_permission` | 直接给用户的权限。同一用户和权限的组合唯一 |
| `kh_team` | 团队资料、负责人和父节点，按父节点建索引 |
| `kh_team_member` | 团队与用户的关系及团队内身份。同一团队和用户的组合唯一 |

**一套新库会得到什么。** 初始化脚本写入 17 个权限节点，包括 5 个顶层菜单、5 个文档操作、4 个系统管理子菜单和 3 个权限维护按钮。审核员角色预置“文档列表”和“文档审核”，普通用户角色预置 6 项，两者共 8 条角色授权。另外还会创建 2 个示例团队和 3 条成员关系。管理员额外拥有的 18 项操作码由程序常量提供，与这 17 个目录节点是两份用途不同的数据。[建表和初始授权](../init-scripts/postgresql/init.sql) · [权限类型与管理员常量](../src/common/constants/permissions.ts)

**已有 v8 数据库升级时，需要补上新增表和初始数据。** 应用在 `AppModule` 注册了五个新实体，但 TypeORM 设置为 `synchronize: false`。Docker 的初始化 SQL 面向新建数据目录，已有数据卷重启后不会自动补表。用户登录时就会查询权限关联表，因此应该在切换 v9 服务前应用初始化脚本中新增的权限、团队两段 SQL，并核对预置角色 ID 与现有数据库相符。[实体注册与数据库配置](../src/app.module.ts) · [初始化脚本](../init-scripts/postgresql/init.sql) · [数据库容器配置](../docker-compose.yml)

## 7. 对照源码与分支范围

- **从授权到生效。** 用户或角色控制器接收权限 ID，`PermissionService` 保存关系，`UserService` 组装登录用户，最后 `PermissionsGuard` 核对接口要求。用户模块新增并导出权限服务，团队接口则由单独的 `TeamModule` 接入应用。[用户模块](../src/user/user.module.ts) · [用户服务](../src/user/user.service.ts) · [权限声明](../src/auth/decorators/require-permission.decorator.ts) · [团队模块](../src/team/team.module.ts)
- **手动核对接口**可参考新增的 curl 示例，里面包含读取当前用户权限、查看权限树、给角色或用户授权和管理团队。原有用户管理文档增加了指向该示例的入口。`.env.example` 的改动仅涉及 SMTP 说明文字。[RBAC 请求示例](../curl-rbac.md) · [用户管理请求示例](../curl-users.md)
- **比较口径。** 本地 v8 分支头为 `3d5d4c6`，v9 分支头为 `64dedb2`，共同祖先为 `7c36ac8`。v8 在分叉后只补了一篇用户模块笔记。以共同祖先为起点，v9 改了 27 个文件（16 个新增、11 个修改），新增 1,436 行、删除 13 行。其中 `src/` 涉及 23 个文件。直接对比两个分支头会多出那篇只存在于 v8 的笔记，所以 Git 显示 28 个文件。本文按源码和初始化 SQL 梳理，另做了守卫级核验，未连接数据库做端到端联调。
