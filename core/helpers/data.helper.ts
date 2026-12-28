import Mock from 'mockjs';

const ID_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
const ID_CHECK_CHARS = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];

function calcIdCheckChar(body17: string): string {
  let sum = 0;
  for (let i = 0; i < 17; i += 1) {
    sum += Number(body17[i]) * ID_WEIGHTS[i];
  }
  return ID_CHECK_CHARS[sum % 11];
}

/**
 * 生成本轮测试唯一标识，确保用例可独立复跑且不与历史数据冲突
 */
export function createRunId(prefix = 'e2e'): string {
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('');
  const rand = Mock.Random.string('lower', 4);
  return `${prefix}_${stamp}_${rand}`;
}

/**
 * 基于 mockjs 生成符合 GB 11643-1999 校验码规则的虚拟测试身份证号
 * 若指定 areaCode / birthYear / gender，则按需覆写对应位并重算校验码
 */
export function generateTestIdCard(options?: {
  areaCode?: string;
  birthYear?: number;
  gender?: 'male' | 'female';
}): string {
  const baseId = Mock.Random.id();
  if (!options?.areaCode && !options?.birthYear && !options?.gender) {
    return baseId;
  }

  const areaCode = options.areaCode ?? baseId.slice(0, 6);
  const year = options.birthYear ? String(options.birthYear) : baseId.slice(6, 10);
  const monthDay = baseId.slice(10, 14);
  let seq = Number(baseId.slice(14, 17));
  if (options.gender === 'male' && seq % 2 === 0) seq = seq === 998 ? 999 : seq + 1;
  if (options.gender === 'female' && seq % 2 === 1) seq = seq === 999 ? 998 : seq + 1;

  const body = `${areaCode}${year}${monthDay}${String(seq).padStart(3, '0')}`;
  return `${body}${calcIdCheckChar(body)}`;
}

/**
 * 基于 mockjs 生成虚拟测试手机号（号段仅用于测试数据构造）
 */
export function generateTestPhone(): string {
  return String(Mock.mock(/^1[3-9]\d{9}$/));
}

/**
 * 生成带唯一后缀的测试姓名，方便按本轮标识精确检索与回收
 */
export function generateTestResidentName(runId: string): string {
  const shortTag = runId.slice(-4).toUpperCase();
  return `测试${Mock.Random.cfirst()}${shortTag}`;
}
