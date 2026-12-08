# COS2-P0 独立时装配置

状态：开发测试配置；18个配置商品，**0件完成的服装资产**。没有用户参考图、导出网格、512合图、真实Cocos构建报告或V1～V4验收。不得将本目录计入正式备货、服装制作或性能通过。

## 真源与生成

唯一可编辑真源为本目录的 `catalog.json`，包含 `directory` 与 `assetManifests`。`directory` 对齐后端 `packages/contracts/cosmetics.ts` 的 `CosmeticsDirectory`（不含生成的configHash），字段校验与后端 `src/cosmetics/validation.ts` 对齐。契约仍由后端唯一维护，本工具不产生协议副本。

```powershell
node scripts/compile-cosmetics.mjs
node scripts/compile-cosmetics.mjs --check
node --test scripts/test-cosmetics.mjs
```

`generated/` 禁止手改，包含：

| 文件 | 用途 |
| --- | --- |
| cosmetics.bundle.json | 严格CosmeticsDirectory，根层无资源工具扩展字段 |
| generated-cosmetics.ts | COSMETICS_CONFIG_HASH、目录与关系索引的纯TS消费产物 |
| cosmetics.relations.json | setMembers/memberSets，供领域层事务归并使用 |
| cosmetics.asset-manifests.json | 商品资源manifest与体型/变体适配待办 |
| cosmetics.budget-report.json | 固定硬指标、待采集证据与明确unverified状态 |

配置hash为源directory和assetManifests规范序列化后的完整SHA-256。对象key排序，数组顺序保留。所有产物绑定同一hash；不改变原游戏CONFIG_HASH。套装关系索引不是额外奖励，永久解锁、归并事务和幂等行为由领域层实现。

## 配置语义

商品严格拒绝未知字段，尤其不接受stock、quantity、locked等旧库存字段。ID为1～100位、以ASCII字母或数字开头、后续仅允许字母数字及 `_.:-`；名称最多100字符。枚举、全部六角色、original/plush、来源渠道、碎片门槛、获取窗口（Unix毫秒）和能力版本与冻结契约一致。

心愿资格 `wishEligible` 是常规路线声明，不代表当前可选。实际选择还必须检查status=available、有效获取窗口、未解锁/未集齐、资源能力和账号上下文。声明资格须包含MATCH_RANK/AD/REDEEM_CODE/HELP；HELP能力正式开关仍关闭，渠道声明不启动奖励。

测试目录覆盖一二、布布、通用三种scope；4套分件套装、通用mint/coral两配色共享geometryId且独立itemId，以及连体服和轻量眼镜。所有商品draft且testFixture=true，功能开关cosmetics/bossPickup/rewardedHelp均false。模板适配只表示待办，不意味着现有模型已支持。套装不可空、重复、嵌套、占位冲突或重复成员集合，成员必须覆盖父级角色与变体。

`--production` 要求生产目录；生产目录拒绝任何testFixture。P0没有真实资源发布验收器，因此任何available商品均被明确拒绝，不能通过填manifest预算或把测试标志去掉上架。后续正式发布需实现并接入实际构建/视觉门禁。

## 资源manifest与预算schema

P0 manifest字段：assetManifestId、geometryId、可选chromaId、budgetStatus=unverified、visualStatus=pending、testFixture、referenceHashes、sourceFiles、exportVersion、adaptations、assets、completionNotes。适配记录为bodyType(yier/bubu)、variant(original/plush)、status=pending、rootAssetId(null表示尚未导出)。测试manifest的assets/sourceFiles/referenceHashes均空；没有虚构文件、图hash或测量值。

P1真实资源记录应由导出器提供assetId、相对文件路径、内容SHA-256、依赖边及根资源；实测报告由构建扫描器读取实际文件、引擎依赖图、网格与材质/pass生成，不能由catalog预算字段生成通过。当前工具只校验配置和适配声明，**不执行资产扫描**。

预算报告固定要求每个当前体型完整穿搭、全部合法混搭：1～2个材质、1张512×512合图、≤2500三角面、首次冷缓存完整去重依赖闭包≤200000字节。两体型分别报告，不以缓存后Chroma增量替代首次闭包。闭包包含网格、贴图、材质参数、逐款manifest和新增依赖，运行时合图前下载的各源贴图也必须计入。

报告必需证据：buildHash、bodyType、variant、outfitItemIds、dependencyEdges、每文件path/sha256/bytes、coldClosureBytes、cachedIncrementBytes、actualTriangles、actualMaterialsAndPasses、atlasDimensions、decodedBytesAndMipmaps、slotUpperBoundsAndWorstSamples、scannerVersion。采用槽位静态上界证明覆盖所有合法组合，再用实际最坏样本复核。512 RGBA基础级解码内存1048576字节，mipmap另计；200000字节不是显存预算。

V1因缺参考图待验；V2～V4、动作实例隔离、材质系列、运行时合图/LRU与设备表现均待P1及后续阶段。公共source-surface及RenderResourceLifetime规则保持适用。

## 显式跨仓同步

```powershell
node scripts/sync-cosmetics.mjs --backend C:/absolute/backend-checkout --cocos C:/absolute/cocos-checkout --dry-run
node scripts/sync-cosmetics.mjs --backend C:/absolute/backend-checkout --cocos C:/absolute/cocos-checkout --write
node scripts/sync-cosmetics.mjs --backend C:/absolute/backend-checkout --cocos C:/absolute/cocos-checkout --check
```

必须显式提供两个绝对checkout路径及唯一模式，没有默认原仓目标。dry-run只给计划；check重编译到内存并逐字节比较全部目标文件，缺失或陈旧直接失败，两者均不写源目录或目标。write才覆盖本工具列出的文件。工具先验证目标形状与全部输出路径，拒绝已有junction/symlink祖先或输出文件；不删除其他文件，不修改既有CSV、compile-tables、sync-to-cocos链。

后端五份产物落packages/game-config；Cocos纯TS落assets/scripts/shared/game-config，四份JSON落assets/cosmetics-config，不进入resources。此目录在P0尚未配置成可加载Bundle，P1由前端设置稳定meta/Bundle和实际加载入口；工具不假称已能加载服装。跨仓实际同步与契约副本由主Agent统一集成，本资源Agent没有写其他工作区。

现有T01～T08链保持原有职责：CSV产生game-tables.bundle/generated-tables，回写items.json两类权重及board.json的HOME_END/FLIGHT_FROM/FLIGHT_STEP。其余JSON字段继续由原维护链管理；本阶段不执行CSV/JSON统一真源迁移。

同步会在三个目标目录维护窄范围 `.gitattributes`：仅保护该目录实际包含的 `cosmetics.*.json` / `generated-cosmetics.ts` 为 `text eol=lf`。已有无关属性原样保留；已有相同规则复用，缺失规则追加受管块，重复或冲突规则明确拒绝。重复write幂等，check/dry-run仍不写文件。专项包含真实 `core.autocrlf=true` Git索引重新检出、属性文件CRLF往返、已有规则保留及冲突拒绝。
