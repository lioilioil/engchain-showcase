/* ══════════════════════════════════════════════════════════
   解锁定价体系（单条解锁主链路）—— 系统侧配置单一数据源
   维度：detailLevel(详细/简要) × cat(品类) × subCate(类型) × sub(品名)
   标价单位：人民币元；积分仅为支付方式之一，固定 1 积分 = ¥1（1:1）。
   规则逐条独立定价；子级未命中时按 品名 > 类型 > 品类 > 层级 > 兜底 回落。
   本文件由 docs/unlock-pricing-config.json 生成，勿手改规则，改价回配置源。
   ══════════════════════════════════════════════════════════ */
window.UnlockPricing = (function () {
  var CONFIG = {
  "currency": "CNY",
  "currencyNote": "标价单位人民币元；积分仅为支付方式之一，固定 1 积分 = ¥1",
  "creditRate": 1,
  "fallback": {
    "price": 19,
    "original": null,
    "unlockLimit": 50
  },
  "freeOptional": true,
  "freeNote": "price=0 即免费（免费作为定价可选项）",
  "originalRule": "划线价 ≤ 原价（系统销售定价，会员/入驻折扣系数乘此价，空则回退原价作基数）；original=null 以原价为基数、前端不展示划线；不随原价联动",
  "unlockLimitRule": "发布方可在发布页按条设置解锁人次上限（-1=不限制），未设置时回落本系统规则；达到人次上限整条下架；已解锁账号在有效期内保留查看权，过期后隐藏联系方式；是否需要解锁由平台规则统一控制，不由发布方单独选择",
  "rules": [
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "C30商品混凝土"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "C25商品混凝土"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "C40商品混凝土"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "C35商品混凝土"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "预制构件"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "预拌砂浆"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "混凝土外加剂"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "C30商品混凝土"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "C25商品混凝土"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "C40商品混凝土"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "C35商品混凝土"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "预制构件"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "预拌砂浆"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "混凝土及制品",
        "sub": "混凝土外加剂"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "钢筋HRB400"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "钢筋HRB500"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "盘螺HRB400"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "H型钢"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "钢板"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "镀锌钢管"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "钢绞线"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "钢筋HRB400"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "钢筋HRB500"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "盘螺HRB400"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "H型钢"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "钢板"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "镀锌钢管"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "钢材",
        "sub": "钢绞线"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "水泥及掺合料",
        "sub": "水泥P.O42.5"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "水泥及掺合料",
        "sub": "水泥P.O52.5"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "水泥及掺合料",
        "sub": "粉煤灰"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "水泥及掺合料",
        "sub": "矿粉"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "水泥及掺合料",
        "sub": "膨胀剂"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "水泥及掺合料",
        "sub": "水泥P.O42.5"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "水泥及掺合料",
        "sub": "水泥P.O52.5"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "水泥及掺合料",
        "sub": "粉煤灰"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "水泥及掺合料",
        "sub": "矿粉"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "水泥及掺合料",
        "sub": "膨胀剂"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "砂石骨料",
        "sub": "机制砂"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "砂石骨料",
        "sub": "河砂"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "砂石骨料",
        "sub": "碎石"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "砂石骨料",
        "sub": "级配碎石"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "砂石骨料",
        "sub": "石粉"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "砂石骨料",
        "sub": "机制砂"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "砂石骨料",
        "sub": "河砂"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "砂石骨料",
        "sub": "碎石"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "砂石骨料",
        "sub": "级配碎石"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "砂石骨料",
        "sub": "石粉"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "砌体及板材",
        "sub": "加气块"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "砌体及板材",
        "sub": "标准砖"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "砌体及板材",
        "sub": "多孔砖"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "砌体及板材",
        "sub": "石膏板"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "砌体及板材",
        "sub": "水泥板"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "砌体及板材",
        "sub": "ALC条板"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "砌体及板材",
        "sub": "加气块"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "砌体及板材",
        "sub": "标准砖"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "砌体及板材",
        "sub": "多孔砖"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "砌体及板材",
        "sub": "石膏板"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "砌体及板材",
        "sub": "水泥板"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "砌体及板材",
        "sub": "ALC条板"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "防水保温",
        "sub": "防水卷材"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "防水保温",
        "sub": "防水涂料"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "防水保温",
        "sub": "保温板EPS"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "防水保温",
        "sub": "保温板XPS"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "防水保温",
        "sub": "岩棉板"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "防水保温",
        "sub": "防水卷材"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "防水保温",
        "sub": "防水涂料"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "防水保温",
        "sub": "保温板EPS"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "防水保温",
        "sub": "保温板XPS"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "防水保温",
        "sub": "岩棉板"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "装饰装修",
        "sub": "瓷砖"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "装饰装修",
        "sub": "乳胶漆"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "装饰装修",
        "sub": "木地板"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "装饰装修",
        "sub": "门窗"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "装饰装修",
        "sub": "卫浴五金"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "装饰装修",
        "sub": "吊顶材料"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "装饰装修",
        "sub": "瓷砖"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "装饰装修",
        "sub": "乳胶漆"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "装饰装修",
        "sub": "木地板"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "装饰装修",
        "sub": "门窗"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "装饰装修",
        "sub": "卫浴五金"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "装饰装修",
        "sub": "吊顶材料"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "管材管件",
        "sub": "PPR管"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "管材管件",
        "sub": "PVC管"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "管材管件",
        "sub": "PE管"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "管材管件",
        "sub": "波纹管"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "管材管件",
        "sub": "铸铁管"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "管材管件",
        "sub": "管件"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "管材管件",
        "sub": "PPR管"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "管材管件",
        "sub": "PVC管"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "管材管件",
        "sub": "PE管"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "管材管件",
        "sub": "波纹管"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "管材管件",
        "sub": "铸铁管"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "管材管件",
        "sub": "管件"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "电气材料",
        "sub": "电线电缆"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "电气材料",
        "sub": "桥架"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "电气材料",
        "sub": "开关插座"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "电气材料",
        "sub": "配电箱"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "电气材料",
        "sub": "灯具"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "电气材料",
        "sub": "电线电缆"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "电气材料",
        "sub": "桥架"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "电气材料",
        "sub": "开关插座"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "电气材料",
        "sub": "配电箱"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "电气材料",
        "sub": "灯具"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "周转材料",
        "sub": "木模板"
      },
      "price": 12,
      "original": 6,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "周转材料",
        "sub": "铝模板"
      },
      "price": 12,
      "original": 6,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "周转材料",
        "sub": "方木"
      },
      "price": 12,
      "original": 6,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "周转材料",
        "sub": "安全网"
      },
      "price": 12,
      "original": 6,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "周转材料",
        "sub": "扣件"
      },
      "price": 12,
      "original": 6,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "周转材料",
        "sub": "木模板"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "周转材料",
        "sub": "铝模板"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "周转材料",
        "sub": "方木"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "周转材料",
        "sub": "安全网"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "周转材料",
        "sub": "扣件"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "材料",
        "subCate": "其他",
        "sub": ""
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "material-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "材料",
        "subCate": "其他",
        "sub": ""
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "material-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "塔吊QTZ63"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "塔吊QTZ80"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "塔吊QTZ125"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "汽车吊25T"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "履带吊"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "施工电梯SC200"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "盘扣架体"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "挖掘机PC60"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "塔吊QTZ63"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "塔吊QTZ80"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "塔吊QTZ125"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "汽车吊25T"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "履带吊"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "施工电梯SC200"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "盘扣架体"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "起重机械",
        "sub": "挖掘机PC60"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "土方机械",
        "sub": "挖掘机PC200"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "土方机械",
        "sub": "装载机"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "土方机械",
        "sub": "推土机"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "土方机械",
        "sub": "压路机"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "土方机械",
        "sub": "平地机"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "土方机械",
        "sub": "挖掘机PC200"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "土方机械",
        "sub": "装载机"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "土方机械",
        "sub": "推土机"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "土方机械",
        "sub": "压路机"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "土方机械",
        "sub": "平地机"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "混凝土机械",
        "sub": "泵车"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "混凝土机械",
        "sub": "搅拌车"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "混凝土机械",
        "sub": "搅拌站"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "混凝土机械",
        "sub": "布料机"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "混凝土机械",
        "sub": "振动棒"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "混凝土机械",
        "sub": "泵车"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "混凝土机械",
        "sub": "搅拌车"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "混凝土机械",
        "sub": "搅拌站"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "混凝土机械",
        "sub": "布料机"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "混凝土机械",
        "sub": "振动棒"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "桩工机械",
        "sub": "旋挖钻机"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "桩工机械",
        "sub": "打桩机"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "桩工机械",
        "sub": "静压桩机"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "桩工机械",
        "sub": "钻孔机"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "桩工机械",
        "sub": "旋挖钻机"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "桩工机械",
        "sub": "打桩机"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "桩工机械",
        "sub": "静压桩机"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "桩工机械",
        "sub": "钻孔机"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "脚手架及模板",
        "sub": "盘扣脚手架"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "脚手架及模板",
        "sub": "扣件脚手架"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "脚手架及模板",
        "sub": "爬架"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "脚手架及模板",
        "sub": "铝模板"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "脚手架及模板",
        "sub": "钢模板"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "脚手架及模板",
        "sub": "盘扣脚手架"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "脚手架及模板",
        "sub": "扣件脚手架"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "脚手架及模板",
        "sub": "爬架"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "脚手架及模板",
        "sub": "铝模板"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "脚手架及模板",
        "sub": "钢模板"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "钢筋机械",
        "sub": "弯曲机"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "钢筋机械",
        "sub": "切断机"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "钢筋机械",
        "sub": "套丝机"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "钢筋机械",
        "sub": "调直机"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "钢筋机械",
        "sub": "弯曲机"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "钢筋机械",
        "sub": "切断机"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "钢筋机械",
        "sub": "套丝机"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "钢筋机械",
        "sub": "调直机"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "运输物流设备",
        "sub": "自卸车"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "运输物流设备",
        "sub": "平板车"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "运输物流设备",
        "sub": "拖车"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "运输物流设备",
        "sub": "半挂车"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "运输物流设备",
        "sub": "叉车"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "运输物流设备",
        "sub": "自卸车"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "运输物流设备",
        "sub": "平板车"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "运输物流设备",
        "sub": "拖车"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "运输物流设备",
        "sub": "半挂车"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "运输物流设备",
        "sub": "叉车"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "发电动力",
        "sub": "发电机"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "发电动力",
        "sub": "空压机"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "发电动力",
        "sub": "变压器"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "发电动力",
        "sub": "配电柜"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "发电动力",
        "sub": "发电机"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "发电动力",
        "sub": "空压机"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "发电动力",
        "sub": "变压器"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "发电动力",
        "sub": "配电柜"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "小型机具",
        "sub": "切割机"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "小型机具",
        "sub": "电焊机"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "小型机具",
        "sub": "水泵"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "小型机具",
        "sub": "测量仪器"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "小型机具",
        "sub": "切割机"
      },
      "price": 12,
      "original": 6,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "小型机具",
        "sub": "电焊机"
      },
      "price": 12,
      "original": 6,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "小型机具",
        "sub": "水泵"
      },
      "price": 12,
      "original": 6,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "小型机具",
        "sub": "测量仪器"
      },
      "price": 12,
      "original": 6,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "设备",
        "subCate": "其他",
        "sub": ""
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "设备",
        "subCate": "其他",
        "sub": ""
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "equipment-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "主体结构工种",
        "sub": "钢筋工班组"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "主体结构工种",
        "sub": "混凝土工班组"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "主体结构工种",
        "sub": "木工班组"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "主体结构工种",
        "sub": "架子工班组"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "主体结构工种",
        "sub": "砌筑工班组"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "主体结构工种",
        "sub": "钢筋工班组"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "主体结构工种",
        "sub": "混凝土工班组"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "主体结构工种",
        "sub": "木工班组"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "主体结构工种",
        "sub": "架子工班组"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "主体结构工种",
        "sub": "砌筑工班组"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "装饰装修工种",
        "sub": "抹灰工班组"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "装饰装修工种",
        "sub": "贴砖工班组"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "装饰装修工种",
        "sub": "油漆工班组"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "装饰装修工种",
        "sub": "吊顶工班组"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "装饰装修工种",
        "sub": "水电安装班组"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "装饰装修工种",
        "sub": "抹灰工班组"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "装饰装修工种",
        "sub": "贴砖工班组"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "装饰装修工种",
        "sub": "油漆工班组"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "装饰装修工种",
        "sub": "吊顶工班组"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "装饰装修工种",
        "sub": "水电安装班组"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "专业工程班组",
        "sub": "防水施工班组"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "专业工程班组",
        "sub": "保温施工班组"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "专业工程班组",
        "sub": "地基基础班组"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "专业工程班组",
        "sub": "钢结构安装班组"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "专业工程班组",
        "sub": "防水施工班组"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "专业工程班组",
        "sub": "保温施工班组"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "专业工程班组",
        "sub": "地基基础班组"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "专业工程班组",
        "sub": "钢结构安装班组"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "综合班组",
        "sub": "劳务总包"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "综合班组",
        "sub": "清包班组"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "综合班组",
        "sub": "包工包料"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "综合班组",
        "sub": "点工"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "综合班组",
        "sub": "零工"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "综合班组",
        "sub": "幕墙安装班组"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "综合班组",
        "sub": "劳务总包"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "综合班组",
        "sub": "清包班组"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "综合班组",
        "sub": "包工包料"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "综合班组",
        "sub": "点工"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "综合班组",
        "sub": "零工"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "综合班组",
        "sub": "幕墙安装班组"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "特种作业",
        "sub": "塔吊司机"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "特种作业",
        "sub": "信号工"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "特种作业",
        "sub": "电工"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "特种作业",
        "sub": "焊工"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "特种作业",
        "sub": "登高作业"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "特种作业",
        "sub": "起重工"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "特种作业",
        "sub": "塔吊司机"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "特种作业",
        "sub": "信号工"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "特种作业",
        "sub": "电工"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "特种作业",
        "sub": "焊工"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "特种作业",
        "sub": "登高作业"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "特种作业",
        "sub": "起重工"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "市政及道路",
        "sub": "道路施工班组"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "市政及道路",
        "sub": "管道工班组"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "市政及道路",
        "sub": "园林绿化班组"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "市政及道路",
        "sub": "道路施工班组"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "市政及道路",
        "sub": "管道工班组"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "市政及道路",
        "sub": "园林绿化班组"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "劳务",
        "subCate": "其他",
        "sub": ""
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "劳务",
        "subCate": "其他",
        "sub": ""
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "labor-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "砂石运输",
        "sub": "砂石运输车队"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "砂石运输",
        "sub": "碎石运输"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "砂石运输",
        "sub": "机制砂运输"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "砂石运输",
        "sub": "河砂运输"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "砂石运输",
        "sub": "砂石运输车队"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "砂石运输",
        "sub": "碎石运输"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "砂石运输",
        "sub": "机制砂运输"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "砂石运输",
        "sub": "河砂运输"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "混凝土运输",
        "sub": "混凝土罐车运输"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "混凝土运输",
        "sub": "商混运输"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "混凝土运输",
        "sub": "12方罐车"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "混凝土运输",
        "sub": "短驳运输"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "混凝土运输",
        "sub": "混凝土罐车运输"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "混凝土运输",
        "sub": "商混运输"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "混凝土运输",
        "sub": "12方罐车"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "混凝土运输",
        "sub": "短驳运输"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "渣土运输",
        "sub": "渣土运输车队"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "渣土运输",
        "sub": "土方外运"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "渣土运输",
        "sub": "建筑垃圾清运"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "渣土运输",
        "sub": "渣土消纳运输"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "渣土运输",
        "sub": "渣土运输车队"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "渣土运输",
        "sub": "土方外运"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "渣土运输",
        "sub": "建筑垃圾清运"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "渣土运输",
        "sub": "渣土消纳运输"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "土方运输",
        "sub": "土方运输"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "土方运输",
        "sub": "场内倒运"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "土方运输",
        "sub": "土方外弃"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "土方运输",
        "sub": "回填倒运"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "土方运输",
        "sub": "土方运输"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "土方运输",
        "sub": "场内倒运"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "土方运输",
        "sub": "土方外弃"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "土方运输",
        "sub": "回填倒运"
      },
      "price": 15,
      "original": 8,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "建材运输",
        "sub": "建材配送"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "建材运输",
        "sub": "钢材运输"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "建材运输",
        "sub": "管材运输"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "建材运输",
        "sub": "砌块运输"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "建材运输",
        "sub": "建材配送"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "建材运输",
        "sub": "钢材运输"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "建材运输",
        "sub": "管材运输"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "建材运输",
        "sub": "砌块运输"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "大件设备运输",
        "sub": "大件运输"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "大件设备运输",
        "sub": "设备运输"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "大件设备运输",
        "sub": "吊装运输"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "大件设备运输",
        "sub": "超限运输"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "大件设备运输",
        "sub": "大件运输"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "大件设备运输",
        "sub": "设备运输"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "大件设备运输",
        "sub": "吊装运输"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "大件设备运输",
        "sub": "超限运输"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "综合货运",
        "sub": "整车包干"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "综合货运",
        "sub": "台班计价"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "运输",
        "subCate": "综合货运",
        "sub": "月度承包"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "综合货运",
        "sub": "整车包干"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "综合货运",
        "sub": "台班计价"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "运输",
        "subCate": "综合货运",
        "sub": "月度承包"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "transport-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "房建总承包加盟合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "市政总承包加盟合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "公路总承包加盟合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "水利水电总承包加盟合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "电力总承包加盟合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "机电总承包加盟合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "通信工程总承包加盟合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "石油化工总承包加盟合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "房建总承包加盟合作"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "市政总承包加盟合作"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "公路总承包加盟合作"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "水利水电总承包加盟合作"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "电力总承包加盟合作"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "机电总承包加盟合作"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "通信工程总承包加盟合作"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "施工总承包",
        "sub": "石油化工总承包加盟合作"
      },
      "price": 35,
      "original": 18,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "装修装饰专业承包合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "消防设施专业承包合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "钢结构专业承包合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "建筑幕墙专业承包合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "电子与智能化专业承包合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "地基基础专业承包合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "防水防腐保温专业承包合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "环保工程专业承包合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "公路路基路面专业承包合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "装修装饰专业承包合作"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "消防设施专业承包合作"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "钢结构专业承包合作"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "建筑幕墙专业承包合作"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "电子与智能化专业承包合作"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "地基基础专业承包合作"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "防水防腐保温专业承包合作"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "环保工程专业承包合作"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "专业承包",
        "sub": "公路路基路面专业承包合作"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "设计监理",
        "sub": "建筑设计合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "设计监理",
        "sub": "市政设计合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "设计监理",
        "sub": "监理资质加盟"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "设计监理",
        "sub": "造价咨询合作"
      },
      "price": 10,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "设计监理",
        "sub": "建筑设计合作"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "设计监理",
        "sub": "市政设计合作"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "设计监理",
        "sub": "监理资质加盟"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "设计监理",
        "sub": "造价咨询合作"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "劳务分包",
        "sub": "施工劳务备案合作"
      },
      "price": 9,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "劳务分包",
        "sub": "模板脚手架专业作业合作"
      },
      "price": 9,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "劳务分包",
        "sub": "施工劳务备案合作"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "劳务分包",
        "sub": "模板脚手架专业作业合作"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "项目合作",
        "sub": "项目合作咨询"
      },
      "price": 9,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "项目合作",
        "sub": "联合体投标合作"
      },
      "price": 9,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "项目合作",
        "sub": "单项目合作"
      },
      "price": 9,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "项目合作",
        "sub": "项目合作咨询"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "项目合作",
        "sub": "联合体投标合作"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "项目合作",
        "sub": "单项目合作"
      },
      "price": 25,
      "original": 12,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "资质招商",
        "subCate": "其他合作",
        "sub": ""
      },
      "price": 9,
      "original": 1,
      "unlockLimit": -1,
      "typeKeys": [
        "franchise-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "资质招商",
        "subCate": "其他合作",
        "sub": ""
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "franchise-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "房建总承包公司转让"
      },
      "price": 99,
      "original": 59,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "市政总承包公司转让"
      },
      "price": 99,
      "original": 59,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "公路总承包公司转让"
      },
      "price": 99,
      "original": 59,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "水利水电总承包公司转让"
      },
      "price": 99,
      "original": 59,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "电力总承包公司转让"
      },
      "price": 99,
      "original": 59,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "机电总承包公司转让"
      },
      "price": 99,
      "original": 59,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "通信工程总承包公司转让"
      },
      "price": 99,
      "original": 59,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "石油化工总承包公司转让"
      },
      "price": 99,
      "original": 59,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "其他总承包公司转让"
      },
      "price": 99,
      "original": 59,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "房建总承包公司转让"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "市政总承包公司转让"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "公路总承包公司转让"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "水利水电总承包公司转让"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "电力总承包公司转让"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "机电总承包公司转让"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "通信工程总承包公司转让"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "石油化工总承包公司转让"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "施工总承包公司",
        "sub": "其他总承包公司转让"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "装修装饰公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "消防设施公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "钢结构公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "建筑幕墙公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "电子与智能化公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "地基基础公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "防水防腐保温公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "环保工程公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "公路路基路面公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "其他专业承包公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "装修装饰公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "消防设施公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "钢结构公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "建筑幕墙公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "电子与智能化公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "地基基础公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "防水防腐保温公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "环保工程公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "公路路基路面公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "专业承包公司",
        "sub": "其他专业承包公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "施工劳务公司",
        "sub": "劳务备案公司转让"
      },
      "price": 69,
      "original": 39,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "施工劳务公司",
        "sub": "带安许劳务公司转让"
      },
      "price": 69,
      "original": 39,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "施工劳务公司",
        "sub": "模板脚手架劳务转让"
      },
      "price": 69,
      "original": 39,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "施工劳务公司",
        "sub": "劳务备案公司转让"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "施工劳务公司",
        "sub": "带安许劳务公司转让"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "施工劳务公司",
        "sub": "模板脚手架劳务转让"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "工程设计公司",
        "sub": "建筑设计公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "工程设计公司",
        "sub": "市政设计公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "工程设计公司",
        "sub": "公路设计公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "工程设计公司",
        "sub": "水利设计公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "工程设计公司",
        "sub": "电力设计公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "工程设计公司",
        "sub": "建筑设计公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "工程设计公司",
        "sub": "市政设计公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "工程设计公司",
        "sub": "公路设计公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "工程设计公司",
        "sub": "水利设计公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "工程设计公司",
        "sub": "电力设计公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "工程监理公司",
        "sub": "房建监理公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "工程监理公司",
        "sub": "市政监理公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "工程监理公司",
        "sub": "公路监理公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "工程监理公司",
        "sub": "水利监理公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "工程监理公司",
        "sub": "房建监理公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "工程监理公司",
        "sub": "市政监理公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "工程监理公司",
        "sub": "公路监理公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "工程监理公司",
        "sub": "水利监理公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "造价咨询公司",
        "sub": "造价咨询公司转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "造价咨询公司",
        "sub": "甲级造价咨询转让"
      },
      "price": 89,
      "original": 49,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "造价咨询公司",
        "sub": "造价咨询公司转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "造价咨询公司",
        "sub": "甲级造价咨询转让"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "工程勘察公司",
        "sub": "岩土工程勘察公司转让"
      },
      "price": 79,
      "original": 39,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "工程勘察公司",
        "sub": "工程测量公司转让"
      },
      "price": 79,
      "original": 39,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "工程勘察公司",
        "sub": "岩土工程勘察公司转让"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "工程勘察公司",
        "sub": "工程测量公司转让"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "资质分立剥离",
        "sub": "资质分立"
      },
      "price": 99,
      "original": 59,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "资质分立剥离",
        "sub": "资质剥离"
      },
      "price": 99,
      "original": 59,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "资质分立剥离",
        "sub": "资质增项转让"
      },
      "price": 99,
      "original": 59,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "资质分立剥离",
        "sub": "安全生产许可证单独转让"
      },
      "price": 99,
      "original": 59,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "资质分立剥离",
        "sub": "资质分立"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "资质分立剥离",
        "sub": "资质剥离"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "资质分立剥离",
        "sub": "资质增项转让"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "资质分立剥离",
        "sub": "安全生产许可证单独转让"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "建企买卖",
        "subCate": "其他转让",
        "sub": ""
      },
      "price": 69,
      "original": 39,
      "unlockLimit": 20,
      "typeKeys": [
        "trade-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "建企买卖",
        "subCate": "其他转让",
        "sub": ""
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 30,
      "typeKeys": [
        "trade-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "项目经理"
      },
      "price": 59,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "技术负责人"
      },
      "price": 59,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "总工"
      },
      "price": 59,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "生产经理"
      },
      "price": 59,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "A 准入类执业资格",
        "sub": "一级注册建造师"
      },
      "price": 59,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "A 准入类执业资格",
        "sub": "二级注册建造师"
      },
      "price": 59,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "A 准入类执业资格",
        "sub": "注册监理工程师"
      },
      "price": 59,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "A 准入类执业资格",
        "sub": "一级造价工程师"
      },
      "price": 59,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "施工员"
      },
      "price": 39,
      "original": 15,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "质量员"
      },
      "price": 39,
      "original": 15,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "安全员"
      },
      "price": 39,
      "original": 15,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "资料员"
      },
      "price": 39,
      "original": 15,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "测量员"
      },
      "price": 39,
      "original": 15,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "材料员"
      },
      "price": 39,
      "original": 15,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "结构工程师"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "电气工程师"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "暖通工程师"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "设计师"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "普工"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "技工"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "司机"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "招聘",
        "subCate": "其他岗位（非证书类）",
        "sub": "文员"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": -1,
      "typeKeys": [
        "personnel-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "项目经理"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "技术负责人"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "总工"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "生产经理"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "A 准入类执业资格",
        "sub": "一级注册建造师"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "A 准入类执业资格",
        "sub": "一级注册建造师"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "A 准入类执业资格",
        "sub": "二级注册建造师"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "A 准入类执业资格",
        "sub": "注册监理工程师"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "A 准入类执业资格",
        "sub": "一级造价工程师"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "施工员"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "质量员"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "安全员"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "资料员"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "测量员"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "结构工程师"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 50,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "电气工程师"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 50,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "暖通工程师"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 50,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "设计师"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 50,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "普工"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "技工"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "司机"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "求职",
        "subCate": "其他岗位（非证书类）",
        "sub": "文员"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": -1,
      "typeKeys": [
        "talent-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "资质新办代办"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "资质升级代办"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "资质增项代办"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "资质延期代办"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "安许代办"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "资质分立代办"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "劳务备案代办"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "造价工程师猎聘"
      },
      "price": 199,
      "original": 99,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "资质新办代办"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "资质升级代办"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "资质增项代办"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "资质延期代办"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "安许代办"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "资质分立代办"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "劳务备案代办"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "资质代办",
        "sub": "造价工程师猎聘"
      },
      "price": 59,
      "original": 29,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程担保",
        "sub": "投标保函"
      },
      "price": 79,
      "original": 39,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程担保",
        "sub": "履约保函"
      },
      "price": 79,
      "original": 39,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程担保",
        "sub": "预付款保函"
      },
      "price": 79,
      "original": 39,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程担保",
        "sub": "农民工工资保函"
      },
      "price": 79,
      "original": 39,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程担保",
        "sub": "工程担保服务"
      },
      "price": 79,
      "original": 39,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程担保",
        "sub": "投标保函"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程担保",
        "sub": "履约保函"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程担保",
        "sub": "预付款保函"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程担保",
        "sub": "农民工工资保函"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程担保",
        "sub": "工程担保服务"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "造价咨询",
        "sub": "工程量清单编制"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "造价咨询",
        "sub": "工程预算编制"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "造价咨询",
        "sub": "工程结算审核"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "造价咨询",
        "sub": "竣工决算编制"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "造价咨询",
        "sub": "全过程造价咨询"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "造价咨询",
        "sub": "工程量清单编制"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "造价咨询",
        "sub": "工程预算编制"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "造价咨询",
        "sub": "工程结算审核"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "造价咨询",
        "sub": "竣工决算编制"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "造价咨询",
        "sub": "全过程造价咨询"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "劳务派遣",
        "sub": "劳务派遣服务"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "劳务派遣",
        "sub": "建筑劳务分包"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "劳务派遣",
        "sub": "劳务用工外包"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "劳务派遣",
        "sub": "钢筋工班组派遣"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "劳务派遣",
        "sub": "模板工班组派遣"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "劳务派遣",
        "sub": "劳务派遣服务"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "劳务派遣",
        "sub": "建筑劳务分包"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "劳务派遣",
        "sub": "劳务用工外包"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "劳务派遣",
        "sub": "钢筋工班组派遣"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "劳务派遣",
        "sub": "模板工班组派遣"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "企业服务",
        "sub": "工商注册代办"
      },
      "price": 39,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "企业服务",
        "sub": "代理记账"
      },
      "price": 39,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "企业服务",
        "sub": "税务筹划"
      },
      "price": 39,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "企业服务",
        "sub": "公司注销代办"
      },
      "price": 39,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "企业服务",
        "sub": "工商变更代办"
      },
      "price": 39,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "企业服务",
        "sub": "对公账户开户代办"
      },
      "price": 39,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "企业服务",
        "sub": "工商注册代办"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "企业服务",
        "sub": "代理记账"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "企业服务",
        "sub": "税务筹划"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "企业服务",
        "sub": "公司注销代办"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "企业服务",
        "sub": "工商变更代办"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "企业服务",
        "sub": "对公账户开户代办"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "招投标",
        "sub": "标书编制"
      },
      "price": 79,
      "original": 39,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "招投标",
        "sub": "投标咨询"
      },
      "price": 79,
      "original": 39,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "招投标",
        "sub": "招标代理服务"
      },
      "price": 79,
      "original": 39,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "招投标",
        "sub": "电子标代办"
      },
      "price": 79,
      "original": 39,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "招投标",
        "sub": "资格预审申报"
      },
      "price": 79,
      "original": 39,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "招投标",
        "sub": "标书编制"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "招投标",
        "sub": "投标咨询"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "招投标",
        "sub": "招标代理服务"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "招投标",
        "sub": "电子标代办"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "招投标",
        "sub": "资格预审申报"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "人才证照",
        "sub": "一级注册建造师猎聘"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "人才证照",
        "sub": "注册安全工程师猎聘"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "人才证照",
        "sub": "安全员ABC证培训"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "人才证照",
        "sub": "二级注册建造师继续教育"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "人才证照",
        "sub": "职称评审协助"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "人才证照",
        "sub": "一级注册建造师猎聘"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "人才证照",
        "sub": "注册安全工程师猎聘"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "人才证照",
        "sub": "安全员ABC证培训"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "人才证照",
        "sub": "二级注册建造师继续教育"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "人才证照",
        "sub": "职称评审协助"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程检测",
        "sub": "主体结构检测"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程检测",
        "sub": "桩基检测"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程检测",
        "sub": "见证取样送检"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程检测",
        "sub": "建筑材料试验"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程检测",
        "sub": "消防设施检测"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程检测",
        "sub": "主体结构检测"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程检测",
        "sub": "桩基检测"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程检测",
        "sub": "见证取样送检"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程检测",
        "sub": "建筑材料试验"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程检测",
        "sub": "消防设施检测"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程保险",
        "sub": "建工意外险"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程保险",
        "sub": "建筑工程一切险"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程保险",
        "sub": "雇主责任险"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程保险",
        "sub": "安全生产责任险"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "工程保险",
        "sub": "建工团意险"
      },
      "price": 49,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程保险",
        "sub": "建工意外险"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程保险",
        "sub": "建筑工程一切险"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程保险",
        "sub": "雇主责任险"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程保险",
        "sub": "安全生产责任险"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "工程保险",
        "sub": "建工团意险"
      },
      "price": 19,
      "original": 9,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "监理咨询",
        "sub": "工程施工监理"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "监理咨询",
        "sub": "全过程工程咨询"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "监理咨询",
        "sub": "项目管理代建"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "监理咨询",
        "sub": "旁站监理服务"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "监理咨询",
        "sub": "工程代建"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "监理咨询",
        "sub": "工程施工监理"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "监理咨询",
        "sub": "全过程工程咨询"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "监理咨询",
        "sub": "项目管理代建"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "监理咨询",
        "sub": "旁站监理服务"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "监理咨询",
        "sub": "工程代建"
      },
      "price": 39,
      "original": 19,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "评估审计",
        "sub": "资产评估"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "评估审计",
        "sub": "财务审计"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "评估审计",
        "sub": "验资报告"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "评估审计",
        "sub": "工程结算审计"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "评估审计",
        "sub": "企业价值评估"
      },
      "price": 159,
      "original": 79,
      "unlockLimit": 30,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "评估审计",
        "sub": "资产评估"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "评估审计",
        "sub": "财务审计"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "评估审计",
        "sub": "验资报告"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "评估审计",
        "sub": "工程结算审计"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "评估审计",
        "sub": "企业价值评估"
      },
      "price": 49,
      "original": 25,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "认证信用",
        "sub": "ISO9001质量体系认证"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "认证信用",
        "sub": "ISO14001环境体系认证"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "认证信用",
        "sub": "AAA信用评级"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "认证信用",
        "sub": "高新技术企业认定"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "detail",
        "cat": "服务商",
        "subCate": "认证信用",
        "sub": "三体系认证"
      },
      "price": 99,
      "original": 49,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-supply"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "认证信用",
        "sub": "ISO9001质量体系认证"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "认证信用",
        "sub": "ISO14001环境体系认证"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "认证信用",
        "sub": "AAA信用评级"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "认证信用",
        "sub": "高新技术企业认定"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    },
    {
      "match": {
        "detailLevel": "brief",
        "cat": "服务商",
        "subCate": "认证信用",
        "sub": "三体系认证"
      },
      "price": 29,
      "original": 15,
      "unlockLimit": 50,
      "typeKeys": [
        "agency-demand"
      ]
    }
  ],
  "extras": {
    "enterpriseCertFee": {
      "price": 498,
      "original": null,
      "note": "企业认证费，无划线价"
    },
    "entryFee": {
      "price": 2998,
      "original": 6998,
      "scope": [
        "建筑企业",
        "中介/服务商企业"
      ],
      "note": "企业入驻费统一档：原价挂牌 ¥6998，划线实收 ¥2998；一次性按次，无年度订阅"
    }
  }
};

  var BIZ2CAT = {
    material: '材料', equipment: '设备', labor: '劳务', transport: '运输',
    franchise: '资质招商', trade: '建企买卖', personnel: '招聘', talent: '求职', agency: '服务商'
  };
  /* 旧大类名 → 规则表标准品类（演示种子历史字段归一；不改变定价） */
  var CAT_ALIAS = {
    '加盟': '资质招商', '资质': '资质招商', '买卖': '建企买卖',
    '人才': '求职', '资质招商': '资质招商', '建企买卖': '建企买卖'
  };
  function norm(s) { return String(s == null ? '' : s).trim(); }
  function recLevel(rec) {
    return norm(rec.detailLevel) || (rec.bizKey === 'talent' ? 'brief' : 'detail');
  }
  function recCat(rec) {
    /* bizKey 为权威业务线；旧大类名仅在缺 bizKey 时经别名归一，避免「资质」等歧义词跨线错配 */
    var byBiz = BIZ2CAT[rec.bizKey];
    if (byBiz) return byBiz;
    var c = norm(rec.cat);
    return CAT_ALIAS[c] || c || '';
  }
  function recSubCate(rec) { return norm(rec.subCate); }
  function recSub(rec) { return norm(rec.subNorm || rec.sub || rec.subRaw); }

  var WEIGHT = { detailLevel: 1, cat: 2, subCate: 3, sub: 4 };
  function score(rule, rec, drop) {
    drop = drop || {};
    var m = rule.match || {};
    var pairs = [
      ['detailLevel', recLevel(rec)], ['cat', recCat(rec)],
      ['subCate', recSubCate(rec)], ['sub', recSub(rec)]
    ];
    var s = 0;
    for (var i = 0; i < pairs.length; i++) {
      var k = pairs[i][0], rv = pairs[i][1], mv = norm(m[k]);
      if (drop[k]) continue;              /* 回落层级：该字段不参与比对 */
      if (mv === '') continue;            /* 通配 */
      if (mv !== rv) return -1;           /* 不匹配 */
      s += WEIGHT[k];
    }
    return s;
  }

  /* 层级回落：品名 > 子类 > 品类 > 兜底。同一子类内规则同价，放宽到子类取价不失真。 */
  var ROUNDS = [
    { sub: false, subCate: false },  /* 精确：层级 × 品类 × 子类 × 品名 */
    { sub: true,  subCate: false },  /* 子类级：忽略品名 */
    { sub: true,  subCate: true  }   /* 品类级：忽略品名与子类 */
  ];

  /* 返回系统规则命中结果：{ price, original, unlockLimit, match }；未命中回兜底 */
  function resolve(rec) {
    var fb = CONFIG.fallback || { price: 19, original: null, unlockLimit: 50 };
    for (var r = 0; r < ROUNDS.length; r++) {
      var best = null, bestScore = -1;
      (CONFIG.rules || []).forEach(function (rule) {
        var sc = score(rule, rec, ROUNDS[r]);
        if (sc > bestScore) { bestScore = sc; best = rule; }
      });
      if (best) return { price: best.price, original: best.original, unlockLimit: best.unlockLimit, match: best.match || null };
    }
    return { price: fb.price, original: fb.original, unlockLimit: fb.unlockLimit, match: null };
  }

  return {
    CONFIG: CONFIG,
    resolve: resolve,
    extras: CONFIG.extras || {},
    fallback: CONFIG.fallback
  };
})();
