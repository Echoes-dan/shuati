// 各章节知识点（用于答错/答对后的知识点回顾）
const KNOWLEDGE = {
  "1": {
    title: "第1章 大数据概述",
    points: [
      "大数据特征常概括为 4V：Volume（大量）、Velocity（高速）、Variety（多样）、Value（价值密度低）。",
      "“大”是相对概念：关键看数据是否超出单机常规工具的处理能力，而不是绝对条数。",
      "大数据处理流程：数据采集 → 数据存储和管理 → 数据处理与分析 → 数据隐私和安全。",
      "常见计算模式：批处理计算、流计算、图计算、查询分析计算。"
    ]
  },
  "2": {
    title: "第2章 Spark 基础与运行架构",
    points: [
      "Spark 运行架构：Driver、Cluster Manager、Worker Node、Executor。Driver 中创建 SparkContext，负责构建 DAG 并调度。",
      "Cluster Manager 负责接收 Driver 的资源申请、为应用分配 CPU 与内存。Executor 在 Worker 上执行 Task，每个应用有专属 Executor 进程。",
      "RDD：只读、可分区、弹性分布式数据集；血缘由依赖关系记录，分区丢失可重算，因此容错代价低。",
      "窄依赖不发生 Shuffle；宽依赖（如 reduceByKey、groupByKey）需要 Shuffle。DAGScheduler 从后向前解析 DAG，遇到宽依赖就切分 Stage。",
      "Spark 相比 MapReduce 的优势：内存计算，中间结果尽量不落磁盘；但迭代时仍有序列化、磁盘 IO、数据复制等开销。",
      "BDAS 生态：Spark Core、Spark SQL、MLlib、GraphX、Spark Streaming。"
    ]
  },
  "3-4": {
    title: "第3-4章 环境搭建与开发基础",
    points: [
      "Hadoop 部署模式：单机模式、伪分布式模式、分布式模式（集群）。",
      "MySQL 是关系型数据库，存储业务系统结构化数据；Kafka 是分布式消息队列，用于实时数据流。",
      "spark-submit 用来提交业务脚本；--master 指定集群地址（Standalone 为 spark://HOST:PORT），--deploy-mode 指定 client / cluster 模式。",
      "local[*] 表示本地模式并使用本机全部 CPU 核心；Client 模式 Driver 在提交任务的客户端，适合调试。",
      "PySpark 类是 Python 库，而 pyspark 是可执行的交互式 Shell 命令，二者不是同一事物。",
      "Anaconda 提供 Python 数据分析库与虚拟环境，简化大数据 Python 开发环境配置。"
    ]
  },
  "5": {
    title: "第5章 RDD 编程",
    points: [
      "Transformation（转换）是惰性的，只记录血缘；Action（行动，如 count、collect、saveAsTextFile）才触发真正计算并生成 Job。",
      "分区数决定并行度与输出 part 文件数，一个分区对应一个 Task。",
      "mapPartitions 对每个分区调用一次函数，适合复用数据库连接等资源；flatMap 可把一行拆成多个元素。",
      "键值对 RDD：reduceByKey 在 map 端预聚合，shuffle 数据量更小；groupByKey 返回 (key, Iterable[value])；sortByKey 按 key 排序。",
      "cache() 等价于 persist(MEMORY_ONLY)；persist 是惰性的，第一次 Action 时才缓存；unpersist 可释放；MEMORY_AND_DISK 内存不足时溢写到磁盘。",
      "RDD 是只读的，不能原地修改元素，只能通过转换生成新 RDD。"
    ]
  },
  "6": {
    title: "第6章 Spark SQL",
    points: [
      "SparkSession 是 Spark 2.0 起统一入口，替代 SQLContext 与 HiveContext。",
      "RDD 元素是 Java 对象、结构不透明；DataFrame 带 Schema，相当于关系表，且不可变（immutable）。",
      "Catalyst 负责执行计划生成与优化（列裁剪、谓词下推等），Tungsten 利用 Off-Heap 内存与代码生成提升性能。",
      "默认外部数据源格式是 Parquet；CSV 列类型易推断错误，稳妥做法是显式指定 schema。",
      "创建 DataFrame：反射机制（RDD[Row] + 推断）或编程方式（StructType/StructField 显式定义）；长期使用、列顺序要求严格的表应选编程方式。",
      "常用 API：df.printSchema、withColumnRenamed、createOrReplaceTempView；sort 与 orderBy 都支持升降序。",
      "读取 MySQL 用 JDBC：url、dbtable（表名）、driver、user 等参数；写入用 mode append / overwrite。",
      "pandas：Series 是一维带标签数组，DataFrame 是表格型结构；spark.createDataFrame(pandasDF) 可转换。"
    ]
  },
  "7": {
    title: "第7章 Spark Streaming",
    points: [
      "DStream 是 Spark Streaming 的核心抽象，内部是一系列按时间顺序的 RDD，本质是微批处理。",
      "入口是 StreamingContext，第二个参数为批处理间隔（batch duration）；延迟主要取决于批大小。",
      "Receiver 在 Executor 上接收外部数据并保存为 Spark 块数据；套接字流中程序是客户端，必需参数为 hostname 与 port。",
      "无状态转换不记录历史；窗口操作：windowLength 为窗口持续时间，slideInterval 为每隔多久计算一次。",
      "updateStateByKey 跨批次维护长期状态（需 checkpoint），与窗口不同，状态不会因窗口滑动而自动丢弃。",
      "textFileStream 只读取目录中新增的文本文件，文件加入后不能修改；生产环境建议 Kafka 等可靠数据源。"
    ]
  },
  "8": {
    title: "第8章 Structured Streaming",
    points: [
      "数据抽象是 DataFrame（流式 DataFrame），入口 spark.readStream，输出 writeStream。",
      "outputMode：append（默认，只追加新行）、update（只输出更新的行）、complete（聚合时输出全量结果）。",
      "输入源：File、Kafka、Socket、Rate；Socket 源仅适合测试学习，不能保证端到端容错。",
      "编程步骤：readStream → 转换算子 → writeStream 配置输出 → start() 启动，awaitTermination 保持运行。",
      "处理模型：微批处理模型与持续处理模型（continuous）。"
    ]
  }
};

// 简答题参考答案与讨论题方向（来自题库文末参考答案）
const REFERENCE = {
  115: "（1）数据规模：8.7 亿条订单日志远超单机内存与磁盘处理空间，读取即遇存储与带宽瓶颈。\n（2）计算能力：单机 CPU 核心有限，全量聚合耗时长，且单节点故障会导致任务整体失败。\n（3）RDD 并行实现：日志按分区切分并分布式存放；map 生成（商品ID，销售额）键值对，各分区本地预聚合，shuffle 按商品ID汇聚，reduceByKey 全局汇总，最后由 top(3) 这一 Action 触发并归并结果。\n（4）容错：RDD 只读且记录血缘，分区丢失时只重算该分区，无需重跑全量。",
  116: "（1）失去的收获：一键脚本屏蔽了配置项之间的依赖关系，难以理解各参数作用与生效顺序；缺少报错排查经历，遇到端口占用、版本冲突、权限不足时缺乏定位能力；也无法建立对集群启停顺序、进程角色分工的整体认识。\n（2）深耕方向：实时计算与流处理（Flink、Kafka、Structured Streaming）；湖仓一体与数据湖（Iceberg、Hudi、Delta Lake）；数据治理与指标体系；云原生与存算分离；大数据 + 机器学习；国产化大数据生态与信创适配。",
  117: "讨论方向：大数据的“大”是相对处理能力而言的概念。14 亿人口数据若超出单机常规工具的处理能力、且需要高性能分析，就可视为大数据；关键看数据规模、速度、多样性与处理需求，而不是绝对条数。",
  118: "讨论方向：Spark 与 Hadoop 是互补关系。Spark 擅长内存计算、迭代分析与多场景统一计算；Hadoop 提供 HDFS 存储与 YARN 资源管理。Spark 通常运行在 Hadoop 生态之上，而不是简单取代。",
  119: "讨论方向：错误。RDD 是只读的弹性分布式数据集，不支持原地修改元素，只能通过 map 等转换操作生成新的 RDD。",
  120: "讨论方向：正确。临时视图是会话级别的，生命周期与 SparkSession 绑定，会话结束即失效；跨会话需使用全局视图或持久化表。"
};
