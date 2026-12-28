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
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}_${stamp}_${rand}`;
}

/**
 * 生成符合 GB 11643-1999 校验码规则的虚拟测试身份证号（仅用于测试环境建档校验）
 */
export function generateTestIdCard(options?: {
  areaCode?: string;
  birthYear?: number;
  gender?: 'male' | 'female';
}): string {
  const areaCode = options?.areaCode ?? '110101';
  const year = options?.birthYear ?? 1985 + Math.floor(Math.random() * 15);
  const month = String(1 + Math.floor(Math.random() * 12)).padStart(2, '0');
  const day = String(1 + Math.floor(Math.random() * 28)).padStart(2, '0');

  let seq = 100 + Math.floor(Math.random() * 800);
  if (options?.gender === 'male' && seq % 2 === 0) seq += 1;
  if (options?.gender === 'female' && seq % 2 === 1) seq += 1;

  const body = `${areaCode}${year}${month}${day}${String(seq).padStart(3, '0')}`;
  const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  const checkChars = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];

  let sum = 0;
  for (let i = 0; i < 17; i += 1) {
    sum += Number(body[i]) * weights[i];
  }
  return `${body}${checkChars[sum % 11]}`;
}

/**
 * 生成虚拟测试手机号（号段仅用于测试数据构造）
 */
export function generateTestPhone(): string {
  const suffix = String(Math.floor(10_000_000 + Math.random() * 89_999_999));
  return `138${suffix}`;
}

/**
 * 生成带唯一后缀的测试姓名，方便按本轮标识精确检索与回收
 */
export function generateTestResidentName(runId: string): string {
  const shortTag = runId.slice(-4).toUpperCase();
  return `测试居民${shortTag}`;
}
