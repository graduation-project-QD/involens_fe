// Demo-only values for the spending UI; replace with approved API data later.
export const spendingStatistics = {
  year: 2026,
  pendingCount: 9,
  months: [
    { month: 1, total: 64500000, count: 44 },
    { month: 2, total: 58500000, count: 41 },
    { month: 3, total: 71500000, count: 49 },
    { month: 4, total: 69500000, count: 48 },
    { month: 5, total: 83500000, count: 57 },
    { month: 6, total: 90600000, count: 63 },
    { month: 7, total: 86628746, count: 60 },
    { month: 8, total: 95500000, count: 66 },
    { month: 9, total: 102500000, count: 70 },
    { month: 10, total: 97500000, count: 67 },
    { month: 11, total: 108500000, count: 75 },
    { month: 12, total: 53399479, count: 37 },
  ],
  // Supplier breakdown is available only for the reference month in this demo.
  suppliersByMonth: {
    7: [
      { name: 'Công ty TNHH Điện máy Hòa Phát', total: 20000000 },
      { name: 'Siêu thị Co.opmart', total: 17100000 },
      { name: 'Công ty CP Văn phòng phẩm Hồng Hà', total: 12800000 },
      { name: 'Viettel Telecom', total: 11300000 },
      { name: 'Công ty CP Vận tải Gemadept', total: 10300000 },
      { name: 'Khác', total: 15128746 },
    ],
  },
}
