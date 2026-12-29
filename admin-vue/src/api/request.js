/**
 * 统一请求层
 * 当前为 Mock 模式：直接调用本地 mock 模块
 * 后续接真实后端时，只需将此文件改为 axios 实例，页面代码无需改动
 */

import * as users from './mock/users'
import * as wecom from './mock/wecom'
import { handleResponseError } from '@/utils/request.js'

/**
 * 模拟网络延迟（让加载状态有意义）
 */
function delay(data, ms = 30) {
  return new Promise(resolve => {
    setTimeout(() => resolve(JSON.parse(JSON.stringify(data))), ms)
  })
}

/**
 * Mock 请求封装
 * 统一返回 Promise，模拟真实接口行为；异常走统一拦截层 handleResponseError
 */
function mockRequest(fn) {
  return async (...args) => {
    try {
      const result = fn(...args)
      if (result && typeof result.then === 'function') {
        return await result
      }
      return delay(result)
    } catch (err) {
      handleResponseError(err)
      throw err
    }
  }
}

// ========== 用户 API（企微通讯录 / 客户档案复用） ==========
export const userApi = {
  list: mockRequest(users.list),
  byId: mockRequest(users.byId),
  byMobile: mockRequest(users.byMobile),
  create: mockRequest(users.create),
  update: mockRequest(users.update),
  save: mockRequest(users.save),
  stats: mockRequest(users.stats),
  statusOf: users.statusOf,
  tagOf: users.tagOf
}

// ========== 私域承接（企微工作台）API ==========
export const wecomApi = {
  listLeads: mockRequest(wecom.listLeads),
  leadExtra: wecom.leadExtra,
  listMaterials: mockRequest(wecom.listMaterials),
  listChannels: mockRequest(wecom.listChannels),
  listCards: mockRequest(wecom.listCards),
  listConversations: mockRequest(wecom.listConversations),
  listReceptionQueue: mockRequest(wecom.listReceptionQueue),
  listGroups: mockRequest(wecom.listGroups),
  listMoments: mockRequest(wecom.listMoments)
}

// ========== 默认导出聚合 API ==========
export default {
  user: userApi,
  wecom: wecomApi
}
