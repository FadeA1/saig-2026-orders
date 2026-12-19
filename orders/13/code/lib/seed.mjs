// #13 互助单担保结算（沙盒）· 虚拟数据与初始状态
// 只用虚拟积分（单位按手册称「元」，仅演示记账）；不接任何真实支付渠道。
import { randomUUID } from 'node:crypto';

export const MAX_PER_ORDER = 50; // 单笔上限默认 50（手册红线），全项目只在这一处定义

export const PAYEES = [
  { id: 'p_lin', name: '林一诺', building: '松风1栋' },
  { id: 'p_zhou', name: '周子昂', building: '松风1栋' },
  { id: 'p_chen', name: '陈知微', building: '松风2栋' },
  { id: 'p_su', name: '苏念安', building: '松风2栋' },
];

export const START_BALANCE = 200; // 「我」的钱包初始虚拟积分

export function seed() {
  const accounts = {
    me: { id: 'me', name: '我的钱包（徐小满）', balance: START_BALANCE, initial: START_BALANCE },
    escrow: { id: 'escrow', name: '担保托管（沙盒）', balance: 0, initial: 0 },
  };
  for (const p of PAYEES) accounts[p.id] = { id: p.id, name: p.name + '的钱包', balance: 0, initial: 0 };
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    accounts,
    payees: PAYEES,
    limits: { perOrder: MAX_PER_ORDER, perDay: 100 },
    orders: [],
    ledger: [],
    disputes: [],
    settings: { acceptTimeoutSec: 60 }, // 超过这个秒数没人接单，自动退回
  };
}

export function newId(prefix) {
  return prefix + '_' + randomUUID().slice(0, 8);
}