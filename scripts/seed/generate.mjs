// Realistic Vietnamese test data for the seed (spec section 6, issue #12), the same every run for a
// given random seed and business date. Pure: it returns the data, scripts/seed/seed.mjs loads it.
//
//   customers, financialAccounts  the Daily Extract rows (ADR 0008), cells as strings, as the CSVs
//                                 hold them. Rows the facade must refuse carry `rejectReason` (one of
//                                 REJECT_REASONS, not written to the file).
//   leads, cases                  facade requests ({ key, body }), each Lead with the match it should get.

const CUSTOMERS = 1000;
const GOOD_FINANCIAL_ACCOUNTS = 1400;
const LEADS = 300;
const LEADS_ON_CUSTOMER_PHONES = 20;
const AMBIGUOUS_LEADS = 5;
const CASES = 100;
const PAST_DUE_SHARE = 0.1;
export const REJECT_REASONS = { unknownCustomer: 'unknown customer', negativeBalance: 'negative balance', badDate: 'bad date' };
const BAD_ROWS = [
  ...Array(4).fill(REJECT_REASONS.unknownCustomer),
  ...Array(3).fill(REJECT_REASONS.negativeBalance),
  ...Array(3).fill(REJECT_REASONS.badDate),
];

const FAMILY_NAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý'];
const MIDDLE_NAMES = { male: ['Văn', 'Hữu', 'Đức', 'Minh', 'Quốc', 'Thanh', 'Công'], female: ['Thị', 'Ngọc', 'Thu', 'Thanh', 'Hoài', 'Kim', 'Mỹ'] };
const GIVEN_NAMES = {
  male: ['An', 'Bình', 'Cường', 'Dũng', 'Hải', 'Hiếu', 'Hùng', 'Khánh', 'Long', 'Minh', 'Nam', 'Phong', 'Quân', 'Sơn', 'Tài', 'Thắng', 'Trung', 'Tuấn', 'Việt', 'Vinh'],
  female: ['Anh', 'Châu', 'Dung', 'Giang', 'Hà', 'Hạnh', 'Hoa', 'Hương', 'Lan', 'Linh', 'Mai', 'My', 'Nga', 'Ngân', 'Nhung', 'Phương', 'Quỳnh', 'Thảo', 'Trang', 'Yến'],
};
const PROVINCES = [
  'HA_NOI', 'HUE', 'HAI_PHONG', 'DA_NANG', 'HO_CHI_MINH', 'CAN_THO', 'LAI_CHAU', 'DIEN_BIEN', 'SON_LA', 'LANG_SON', 'QUANG_NINH', 'THANH_HOA',
  'NGHE_AN', 'HA_TINH', 'CAO_BANG', 'TUYEN_QUANG', 'LAO_CAI', 'THAI_NGUYEN', 'PHU_THO', 'BAC_NINH', 'HUNG_YEN', 'NINH_BINH', 'QUANG_TRI',
  'QUANG_NGAI', 'GIA_LAI', 'KHANH_HOA', 'LAM_DONG', 'DAK_LAK', 'DONG_NAI', 'TAY_NINH', 'VINH_LONG', 'DONG_THAP', 'CA_MAU', 'AN_GIANG',
];
// Big cities hold most customers.
const PROVINCE_WEIGHTS = PROVINCES.map((p) => ({ HO_CHI_MINH: 25, HA_NOI: 20, DA_NANG: 5, HAI_PHONG: 5, CAN_THO: 4 })[p] ?? 1);
const MOBILE_PREFIXES = ['090', '091', '093', '094', '096', '097', '098', '032', '033', '035', '037', '038', '039', '070', '077', '079', '081', '083', '085', '088', '056', '058'];
export const PRODUCTS = {
  LOAN: [
    ['Vay tiêu dùng tín chấp', 20, 300],
    ['Vay mua xe', 200, 1500],
    ['Vay mua nhà', 500, 5000],
    ['Vay kinh doanh', 100, 2000],
  ],
  CARD: [
    ['Thẻ tín dụng Classic', 10, 50],
    ['Thẻ tín dụng Gold', 50, 150],
    ['Thẻ tín dụng Platinum', 150, 500],
  ],
};
export const LEAD_SOURCES = [['WEB_FORM', 50], ['HOTLINE', 20], ['REFERRAL', 15], ['PARTNER', 10], ['WALK_IN', 5]];
const LEAD_NOTES = ['Khách hỏi lãi suất', 'Gọi lại sau 17h', 'Cần tư vấn hồ sơ', 'Đã có khoản vay ở ngân hàng khác', 'Muốn giải ngân trong tháng'];
export const CASE_TYPES = [
  ['ENQUIRY', 30, ['Hỏi lãi suất khoản vay', 'Hỏi lịch trả nợ', 'Hỏi phí thường niên thẻ', 'Hỏi cách tất toán sớm']],
  ['REQUEST', 25, ['Đề nghị đổi ngày trả nợ', 'Đề nghị tăng hạn mức thẻ', 'Cập nhật số điện thoại', 'Xin sao kê khoản vay']],
  ['CARD_REQUEST', 15, ['Khách báo mất thẻ', 'Đề nghị khoá thẻ tạm thời', 'Cấp lại mã PIN']],
  ['COMPLAINT', 15, ['Phí bị trừ sai', 'Nhân viên tư vấn chưa rõ', 'Chờ giải ngân quá lâu']],
  ['DISPUTE', 10, ['Giao dịch thẻ không do khách thực hiện', 'Tranh chấp số tiền thanh toán']],
  ['HARDSHIP', 5, ['Xin giãn nợ do mất việc', 'Xin cơ cấu lại khoản vay']],
];

/** mulberry32: a small, fast PRNG; the same seed gives the same sequence on every machine. */
export function createRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min, max) => min + Math.floor(next() * (max - min + 1));
  const pick = (list) => list[int(0, list.length - 1)];
  const weighted = (list, weights) => {
    let roll = next() * weights.reduce((sum, w) => sum + w, 0);
    for (let i = 0; i < list.length; i++) if ((roll -= weights[i]) < 0) return list[i];
    return list.at(-1);
  };
  const digits = (n) => Array.from({ length: n }, () => int(0, 9)).join('');
  const shuffled = (list) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = int(0, i);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  // An entry of a list of [value, weight, …] entries, chosen by weight.
  const weightedEntry = (entries) => weighted(entries, entries.map(([, weight]) => weight));
  return { next, int, pick, weighted, weightedEntry, digits, shuffled, chance: (probability) => next() < probability };
}

const addDays = (isoDate, days) => {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const ascii = (text) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

const million = (n) => String(n * 1_000_000);

export function generateSeed({ seed, businessDate }) {
  const rng = createRng(seed);
  const businessYear = Number(businessDate.slice(0, 4));
  // A date in that year; day 28 at most, so every month has it.
  const randomDayIn = (year) => `${year}-${String(rng.int(1, 12)).padStart(2, '0')}-${String(rng.int(1, 28)).padStart(2, '0')}`;

  // Identities never repeat, across customers and new Leads alike.
  const phones = new Set();
  const nationalIds = new Set();
  const uniquePhone = () => {
    for (;;) {
      const phone = rng.pick(MOBILE_PREFIXES) + rng.digits(7);
      if (!phones.has(phone)) return phones.add(phone), phone;
    }
  };
  // A CCCD: 3-digit province code, century-and-sex digit, 2-digit birth year, 6 digits.
  const uniqueNationalId = (birthYear, female) => {
    for (;;) {
      const id = `0${String(rng.int(1, 96)).padStart(2, '0')}${(birthYear >= 2000 ? 2 : 0) + (female ? 1 : 0)}${String(birthYear).slice(2)}${rng.digits(6)}`;
      if (!nationalIds.has(id)) return nationalIds.add(id), id;
    }
  };
  const person = () => {
    const sex = rng.chance(0.5) ? 'female' : 'male';
    const fullName = `${rng.pick(FAMILY_NAMES)} ${rng.pick(MIDDLE_NAMES[sex])} ${rng.pick(GIVEN_NAMES[sex])}`;
    const birthYear = rng.int(1958, 2004);
    const email = `${ascii(fullName).split(' ').reverse().join('.')}${rng.int(1, 999)}@example.com`;
    return { fullName, sex, birthYear, email };
  };

  const customers = Array.from({ length: CUSTOMERS }, (_, i) => {
    const someone = person();
    return {
      customer_id: `CIF-${String(100001 + i)}`,
      full_name: someone.fullName,
      phone: uniquePhone(),
      national_id: rng.chance(0.9) ? uniqueNationalId(someone.birthYear, someone.sex === 'female') : '',
      email: rng.chance(0.6) ? someone.email : '',
      date_of_birth: rng.chance(0.85) ? randomDayIn(someone.birthYear) : '',
      province: rng.weighted(PROVINCES, PROVINCE_WEIGHTS),
    };
  });

  // Every customer holds one account; 400 hold a second.
  const owners = [...customers, ...rng.shuffled(customers).slice(0, GOOD_FINANCIAL_ACCOUNTS - CUSTOMERS)];
  const pastDue = new Set(rng.shuffled(owners.map((_, i) => i)).slice(0, Math.round(GOOD_FINANCIAL_ACCOUNTS * PAST_DUE_SHARE)));
  const financialAccounts = owners.map((owner, i) => {
    const productType = rng.chance(0.6) ? 'LOAN' : 'CARD';
    const [productName, minMillions, maxMillions] = rng.pick(PRODUCTS[productType]);
    const limit = rng.int(minMillions, maxMillions);
    const late = pastDue.has(i);
    const status = late ? 'ACTIVE' : rng.weighted(['ACTIVE', 'CLOSED', 'WRITTEN_OFF'], [90, 8, 2]);
    const open = status === 'ACTIVE';
    const balance = status === 'CLOSED' ? 0 : Math.round(limit * (productType === 'LOAN' ? rng.int(10, 100) : rng.int(0, 90)) / 100);
    const paid = open ? Math.max(1, Math.round(limit * rng.int(1, 5) / 100)) : 0;
    return {
      account_no: `${productType === 'LOAN' ? 'LN' : 'CC'}-${String(500001 + i)}`,
      customer_id: owner.customer_id,
      product_type: productType,
      product_name: productName,
      status,
      limit_or_principal: million(limit),
      outstanding_balance: million(balance),
      next_due_date: open ? addDays(businessDate, late ? -rng.int(1, 120) : rng.int(1, 30)) : '',
      days_past_due: late ? String(rng.int(1, 120)) : '0',
      last_payment_date: open ? addDays(businessDate, -rng.int(late ? 31 : 1, late ? 150 : 30)) : '',
      last_payment_amount: open ? million(paid) : '',
      opened_date: randomDayIn(rng.int(2019, businessYear - 1)),
    };
  });
  // Past due Financial Accounts carry the same days on the due date as in days_past_due.
  for (const [i, account] of financialAccounts.entries()) if (pastDue.has(i)) account.next_due_date = addDays(businessDate, -Number(account.days_past_due));

  // What makes each kind of bad row bad: a copy of a good row with one thing broken.
  const breakRow = {
    [REJECT_REASONS.unknownCustomer]: (row, i) => ({ ...row, customer_id: `CIF-${String(990001 + i)}` }),
    [REJECT_REASONS.negativeBalance]: (row) => ({ ...row, outstanding_balance: `-${million(rng.int(1, 50))}` }),
    [REJECT_REASONS.badDate]: (row) => ({ ...row, status: 'ACTIVE', next_due_date: `${businessYear}-02-30` }),
  };
  const badFinancialAccounts = BAD_ROWS.map((rejectReason, i) =>
    breakRow[rejectReason]({ ...financialAccounts[rng.int(0, financialAccounts.length - 1)], account_no: `LN-${String(900001 + i)}`, rejectReason }, i),
  );

  // Leads: 20 on a customer's phone, 5 ambiguous (one customer's phone, another's national ID),
  // the rest new people. Customers used here are not used again, so each stays unambiguous.
  const [onPhone, ambiguousPhone, ambiguousId] = (() => {
    const pool = rng.shuffled(customers.filter((c) => c.national_id));
    const idsFrom = LEADS_ON_CUSTOMER_PHONES + AMBIGUOUS_LEADS;
    return [pool.slice(0, LEADS_ON_CUSTOMER_PHONES), pool.slice(LEADS_ON_CUSTOMER_PHONES, idsFrom), pool.slice(idsFrom, idsFrom + AMBIGUOUS_LEADS)];
  })();
  const leadBody = (someone, overrides) => {
    const productType = rng.chance(0.55) ? 'LOAN' : 'CARD';
    const [productName, minMillions, maxMillions] = rng.pick(PRODUCTS[productType]);
    return {
      fullName: someone.fullName,
      productType,
      source: rng.weightedEntry(LEAD_SOURCES)[0],
      ...(rng.chance(0.7) ? { productName } : {}),
      ...(rng.chance(0.8) ? { amount: rng.int(minMillions, maxMillions) * 1_000_000 } : {}),
      ...(rng.chance(0.5) ? { email: someone.email } : {}),
      ...(rng.chance(0.3) ? { note: rng.pick(LEAD_NOTES) } : {}),
      ...overrides,
    };
  };
  const leads = [
    ...onPhone.map((c) => ({ expectedMatch: 'existing', body: leadBody({ fullName: c.full_name, email: c.email || undefined }, { phone: c.phone }) })),
    ...ambiguousPhone.map((c, i) => ({
      expectedMatch: 'ambiguous',
      body: leadBody({ fullName: c.full_name }, { phone: c.phone, nationalId: ambiguousId[i].national_id }),
    })),
    ...Array.from({ length: LEADS - LEADS_ON_CUSTOMER_PHONES - AMBIGUOUS_LEADS }, () => {
      const someone = person();
      return {
        expectedMatch: 'new',
        body: leadBody(someone, { phone: uniquePhone(), ...(rng.chance(0.4) ? { nationalId: uniqueNationalId(someone.birthYear, someone.sex === 'female') } : {}) }),
      };
    }),
  ].map((lead, i) => {
    // Optional fields left undefined are dropped, as JSON would drop them.
    const body = Object.fromEntries(Object.entries(lead.body).filter(([, v]) => v !== undefined));
    return { key: `seed-lead-${String(i + 1).padStart(4, '0')}`, expectedMatch: lead.expectedMatch, body };
  });
  const shuffledLeads = rng.shuffled(leads);

  // Cases on customers the Leads left alone, half named by customer ID, half by phone.
  const taken = new Set([...onPhone, ...ambiguousPhone, ...ambiguousId].map((c) => c.customer_id));
  const financialAccountsOf = new Map();
  for (const account of financialAccounts) financialAccountsOf.set(account.customer_id, [...(financialAccountsOf.get(account.customer_id) ?? []), account]);
  const cases = rng
    .shuffled(customers.filter((c) => !taken.has(c.customer_id)))
    .slice(0, CASES)
    .map((c, i) => {
      const [type, , subjects] = rng.weightedEntry(CASE_TYPES);
      const account = rng.chance(0.5) ? rng.pick(financialAccountsOf.get(c.customer_id)) : undefined;
      return {
        key: `seed-case-${String(i + 1).padStart(4, '0')}`,
        body: {
          person: rng.chance(0.5) ? { externalId: c.customer_id } : { phone: c.phone },
          type,
          subject: rng.pick(subjects),
          ...(rng.chance(0.6) ? { description: `Khách liên hệ qua ${rng.pick(['hotline', 'chi nhánh', 'ứng dụng', 'email'])}.` } : {}),
          ...(account ? { accountNo: account.account_no } : {}),
        },
      };
    });

  // Bad rows sit among the good ones, as they would in a real file.
  const allFinancialAccounts = [...financialAccounts];
  for (const bad of badFinancialAccounts) allFinancialAccounts.splice(rng.int(0, allFinancialAccounts.length), 0, bad);

  return { businessDate, customers, financialAccounts: allFinancialAccounts, leads: shuffledLeads, cases };
}
