import {
  SECTION_IDS, DEF_TITLE, SCHEMA, uid, DEFAULT_FONT_CN, DEFAULT_FONT_EN,
  type ResumeState, type ItemSectionId, type AnyItem, type Items,
} from '../types/resume'

export function blankState(): ResumeState {
  return {
    profile: {
      name: '', title: '', email: '', phone: '', location: '', website: '', avatar: '', showAvatar: false,
    },
    summary: '',
    sections: SECTION_IDS.map((id) => ({ id, title: DEF_TITLE[id], visible: true })),
    items: { work: [], projects: [], education: [], awards: [], skills: [] },
    style: { template: 'minimal', accent: '#c2512e', density: 50, fontCn: DEFAULT_FONT_CN, fontEn: DEFAULT_FONT_EN },
  }
}

function mk(sec: ItemSectionId, values: Record<string, string>): AnyItem {
  const item: Record<string, string> = { id: uid() }
  for (const field of SCHEMA[sec].fields) item[field.key] = ''
  return { ...item, ...values } as AnyItem
}

/** 示例数据全部为虚构内容，不含任何真实个人信息 */
export function sampleState(): ResumeState {
  const state = blankState()
  state.profile = {
    name: '林知夏',
    title: '高级产品设计师',
    email: 'zhixia.lin@example.com',
    phone: '138 0000 1234',
    location: '上海',
    website: 'zhixia.design',
    avatar: '',
    showAvatar: false,
  }
  state.summary = '7 年 B 端与消费级产品设计经验，擅长把复杂业务抽象为清晰、可扩展的设计系统。主导过千万级 DAU 产品的体验改版，习惯以数据验证设计，与研发、产品深度协作。'

  state.items.work = [
    mk('work', {
      company: '澄光科技', role: '高级产品设计师', period: '2021.03 – 至今', location: '上海',
      desc: '主导「澄光云」控制台全面改版，核心任务完成时间缩短 **38%**，NPS 提升 21 分\n搭建跨端设计系统（Web / iOS / Android），组件复用率达 **85%**，设计交付效率提升 2 倍\n带领 4 人设计小组，建立设计评审与用户研究机制，累计推动 12 场可用性测试',
    }),
    mk('work', {
      company: '青禾互动', role: '产品设计师', period: '2018.07 – 2021.02', location: '杭州',
      desc: '负责社区产品核心路径设计，7 日留存提升 **9.6%**\n推动数据驱动的 A/B 实验流程，累计上线 40+ 实验，其中 18 项取得正向收益\n与研发共建前端组件库，设计还原度由 70% 提升至 95%',
    }),
    mk('work', {
      company: '木屋设计工作室', role: '视觉设计师', period: '2016.07 – 2018.06', location: '杭州',
      desc: '服务 20+ 品牌的视觉识别与数字化落地，独立负责 3 个年度大客户项目\n从视觉转向交互，主导首个小程序商城从 0 到 1 的设计',
    }),
  ] as Items['work']

  state.items.projects = [
    mk('projects', {
      name: 'Lumen 设计系统', role: '负责人', period: '2022.01 – 2023.06', link: 'lumen.design',
      tech: 'Figma, Design Token, Storybook, React',
      desc: '统一 6 条产品线的视觉与交互语言，沉淀 120+ 组件与 300+ 设计规范\n建立 Token 驱动的主题与暗色模式方案，换肤成本从 2 周降至 1 天\n推动设计与研发双向同步，版本发布周期稳定在每两周一次',
    }),
    mk('projects', {
      name: '智能客服工作台', role: '主设计师', period: '2023.07 – 2024.03', link: '',
      tech: '用户研究, 信息架构, 数据看板',
      desc: '重构坐席工作流，人均日处理会话量提升 **27%**\n设计 AI 辅助回复与知识库联想，一线满意度 4.6 / 5',
    }),
  ] as Items['projects']

  state.items.education = [
    mk('education', {
      school: '浙江大学', degree: '工业设计 · 本科', period: '2012.09 – 2016.06', location: '杭州',
      desc: 'GPA 3.8 / 4.0，专业排名前 5%；国家奖学金、校级优秀毕业生',
    }),
    mk('education', {
      school: '米兰理工大学', degree: '交互设计 · 交换生', period: '2015.02 – 2015.07', location: '米兰', desc: '',
    }),
  ] as Items['education']

  state.items.awards = [
    mk('awards', { name: '红点设计奖 · 传达设计', period: '2023', issuer: 'Red Dot' }),
    mk('awards', { name: '中国设计智造大奖 金奖', period: '2022', issuer: '中国工业设计协会' }),
    mk('awards', { name: '年度最佳设计师', period: '2021', issuer: '澄光科技' }),
    mk('awards', { name: 'Adobe 创意大赛 全国一等奖', period: '2015', issuer: 'Adobe' }),
  ] as Items['awards']

  state.items.skills = [
    mk('skills', { label: '设计工具', content: 'Figma, Sketch, Framer, Principle, Photoshop, Illustrator' }),
    mk('skills', { label: '方法能力', content: '用户研究, 信息架构, 设计系统, 数据分析, A/B 实验' }),
    mk('skills', { label: '前端协作', content: 'HTML / CSS, React 基础, Design Token, Lottie' }),
    mk('skills', { label: '语言', content: '中文（母语）, English（CET-6 / 流利）' }),
  ] as Items['skills']

  return state
}
