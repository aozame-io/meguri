/** The kinds of services in the order of the list, with their names. Those that most drawings need come first. */
type Names = readonly [en: string, ja: string, zh: string];

export const GROUPS: Readonly<Record<string, Names>> = {
  Compute: ['Compute', 'コンピューティング', '计算'],
  Containers: ['Containers', 'コンテナ', '容器'],
  Storage: ['Storage', 'ストレージ', '存储'],
  Database: ['Database', 'データベース', '数据库'],
  NetworkingContentDelivery: [
    'Networking and content delivery',
    'ネットワークとコンテンツ配信',
    '联网和内容分发',
  ],
  ApplicationIntegration: ['Application integration', 'アプリケーション統合', '应用程序集成'],
  SecurityIdentityCompliance: [
    'Security, identity and compliance',
    'セキュリティ、ID、コンプライアンス',
    '安全性、身份与合规性',
  ],
  ManagementGovernance: ['Management and governance', 'マネジメントとガバナンス', '管理与监管'],
  General: ['People, devices and things', '人、端末、もの', '人员、设备与物品'],
  DeveloperTools: ['Developer tools', 'デベロッパーツール', '开发人员工具'],
  Analytics: ['Analytics', '分析', '分析'],
  ArtificialIntelligence: ['Artificial intelligence', '人工知能（AI）', '人工智能（AI）'],
  Serverless: ['Serverless', 'サーバーレス', '无服务器'],
  FrontEndWebMobile: [
    'Front-end web and mobile',
    'フロントエンドのウェブとモバイル',
    '前端 Web 和移动应用',
  ],
  InternetOfThings: ['Internet of Things', 'IoT', '物联网'],
  MigrationModernization: [
    'Migration and modernization',
    '移行とモダナイゼーション',
    '迁移与现代化',
  ],
  MediaServices: ['Media services', 'メディアサービス', '媒体服务'],
  BusinessApplications: ['Business applications', 'ビジネスアプリケーション', '业务应用程序'],
  CloudFinancialManagement: ['Cloud financial management', 'クラウド財務管理', '云财务管理'],
  CustomerEnablement: ['Customer enablement', 'カスタマーイネーブルメント', '客户支持'],
  CustomerExperience: ['Customer experience', 'カスタマーエクスペリエンス', '客户体验'],
  EndUserComputing: ['End user computing', 'エンドユーザーコンピューティング', '终端用户计算'],
  Games: ['Games', 'ゲーム', '游戏'],
  Blockchain: ['Blockchain', 'ブロックチェーン', '区块链'],
  MulticloudandHybrid: ['Multicloud and hybrid', 'マルチクラウドとハイブリッド', '多云与混合云'],
  QuantumTechnologies: ['Quantum technologies', '量子テクノロジー', '量子技术'],
  Satellite: ['Satellite', '人工衛星', '卫星'],
};
